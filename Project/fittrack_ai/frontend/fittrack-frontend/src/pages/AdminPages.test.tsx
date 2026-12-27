import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getAdminUsers, getAdminUserStats, getAdminUsersPage, updateAdminUser } from "@/api/admin-user.api";
import { broadcastNotification, getMailStatus } from "@/api/notification.api";
import { createNotificationPlaybook, deleteNotificationPlaybook, getNotificationPlaybooks } from "@/api/notification-playbook.api";
import { ConfirmProvider } from "@/components/common/ConfirmDialog";
import AdminNotificationPlaybooksPage from "./AdminNotificationPlaybooksPage";
import AdminNotificationsPage from "./AdminNotificationsPage";
import AdminUsersPage from "./AdminUsersPage";

vi.mock("@/api/admin-user.api", () => ({
  getAdminUsers: vi.fn(), getAdminUserStats: vi.fn(), getAdminUsersPage: vi.fn(), updateAdminUser: vi.fn().mockResolvedValue({}),
  resetAdminUserPassword: vi.fn(), deleteLockedAdminUser: vi.fn(),
}));
vi.mock("@/api/notification.api", () => ({ broadcastNotification: vi.fn(), getMailStatus: vi.fn(), sendTestEmail: vi.fn() }));
vi.mock("@/api/notification-playbook.api", () => ({
  getNotificationPlaybooks: vi.fn(), createNotificationPlaybook: vi.fn().mockResolvedValue({}), updateNotificationPlaybook: vi.fn(), deleteNotificationPlaybook: vi.fn().mockResolvedValue(undefined),
}));

const user = (id: string, fullName: string, extra = {}) => ({
  id, email: `${id}@example.com`, fullName, role: "USER", active: true, emailVerified: true, lunchEnabled: false, fitnessEnabled: true, healthEnabled: true,
  chatbotEnabled: true, todoEnabled: true, scheduleEnabled: true, quoteEnabled: true, financeEnabled: true, journalEnabled: true, createdAt: "2026-12-01T08:00:00", ...extra,
});
const show = (page: ReactNode) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <ConfirmProvider><MemoryRouter>{page}</MemoryRouter></ConfirmProvider>
  </QueryClientProvider>,
);

describe("admin pages", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Element.prototype.scrollIntoView = vi.fn();
    vi.mocked(getAdminUsers).mockResolvedValue([user("an", "An"), user("binh", "Bình"), user("khoa", "Khoa", { active: false })] as never);
    vi.mocked(getMailStatus).mockResolvedValue({ configured: false, message: "Chưa cấu hình", provider: "smtp", host: "", port: 0, maskedSender: "" } as never);
  });
  afterEach(cleanup);

  it("shows totals for every account and filters by status", async () => {
    vi.mocked(getAdminUserStats).mockResolvedValue({ total: 57, active: 53, admins: 2, unverified: 4 });
    vi.mocked(getAdminUsersPage).mockResolvedValue({ content: [user("an", "An")], page: 0, size: 20, totalElements: 57, totalPages: 3, first: true, last: false } as never);
    show(<AdminUsersPage />);
    expect(await screen.findByText("53")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Đã khóa" }));
    await waitFor(() => expect(vi.mocked(getAdminUsersPage).mock.lastCall).toEqual(["", 0, 20, "LOCKED"]));

    fireEvent.click((await screen.findAllByRole("button", { name: "Sửa" }))[0]);
    const dialog = within(screen.getByRole("dialog"));
    fireEvent.click(dialog.getByRole("button", { name: "Bật hết" }));
    expect(dialog.getByLabelText("Quản lý nhà trọ")).toBeChecked();
    fireEvent.click(dialog.getByRole("button", { name: "Mặc định" }));
    expect(dialog.getByLabelText("Quản lý nhà trọ")).not.toBeChecked();
    fireEvent.click(dialog.getByRole("button", { name: "Tắt hết" }));
    fireEvent.click(dialog.getByLabelText("Đặt cơm"));
    fireEvent.click(dialog.getByLabelText("Quản lý nhà trọ"));
    fireEvent.click(dialog.getByRole("button", { name: "Lưu thay đổi" }));
    await waitFor(() => expect(updateAdminUser).toHaveBeenCalled());
    expect(vi.mocked(updateAdminUser).mock.calls[0][1]).toMatchObject({ fullName: "An", role: "USER", active: true, lunchEnabled: true, financeEnabled: false, rentalEnabled: true });
  });

  it("asks before sending an announcement and only sends to the chosen people", async () => {
    vi.mocked(broadcastNotification).mockResolvedValue({ message: "", recipientCount: 1 });
    show(<AdminNotificationsPage />);
    fireEvent.change(screen.getByLabelText("Tiêu đề"), { target: { value: "Đổi giờ" } });
    fireEvent.change(screen.getByLabelText("Nội dung"), { target: { value: "Chốt cơm lúc 10:00" } });
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.change(await screen.findByLabelText("Tìm người nhận"), { target: { value: "bình" } });
    expect(screen.queryByText("Khoa")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Chọn kết quả" }));
    fireEvent.click(screen.getByRole("button", { name: "Gửi thông báo" }));
    const dialog = within(await screen.findByRole("alertdialog"));
    expect(broadcastNotification).not.toHaveBeenCalled();
    fireEvent.click(dialog.getByRole("button", { name: "Gửi" }));
    await waitFor(() => expect(vi.mocked(broadcastNotification).mock.calls[0]?.[0]).toMatchObject({ sendToAll: false, recipientUserIds: ["binh"] }));
  });

  it("creates a playbook with real line breaks and confirms before deleting one", async () => {
    vi.mocked(getNotificationPlaybooks).mockResolvedValue([{
      id: "p1", name: "Chúc ngủ ngon", category: "SLEEP", mode: "RANDOM", triggerTime: "21:30", daysOfWeek: "MONDAY,FRIDAY", messages: "Ngủ ngon", conditionType: "ANY",
      threshold: null, recipientMode: "ALL_ACTIVE", recipientUserIds: [], enabled: true, lastTriggeredDate: null, createdAt: "2026-12-01T08:00:00",
    }]);
    show(<AdminNotificationPlaybooksPage />);
    expect(await screen.findByText(/T2, T6 lúc 21:30/)).toBeInTheDocument();
    expect(document.getElementById("playbook-name")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Tạo kịch bản" }));
    fireEvent.change(document.getElementById("playbook-name")!, { target: { value: "Nhắc nghỉ" } });
    fireEvent.click(screen.getByRole("button", { name: "Lưu kịch bản" }));
    await waitFor(() => expect(createNotificationPlaybook).toHaveBeenCalled());
    const messages = vi.mocked(createNotificationPlaybook).mock.calls[0][0].messages;
    expect(messages.split("\n")).toHaveLength(2);
    expect(messages).not.toContain("\\n");
    await waitFor(() => expect(document.getElementById("playbook-name")).toBeNull());

    fireEvent.click(screen.getByRole("button", { name: "Xóa kịch bản Chúc ngủ ngon" }));
    expect(deleteNotificationPlaybook).not.toHaveBeenCalled();
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Xóa kịch bản" }));
    await waitFor(() => expect(deleteNotificationPlaybook).toHaveBeenCalled());
  });
});
