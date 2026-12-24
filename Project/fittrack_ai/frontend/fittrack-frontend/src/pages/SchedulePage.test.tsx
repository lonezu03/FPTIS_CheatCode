import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { deleteSchedule, getCalendar } from "@/api/schedule.api";
import { ConfirmProvider } from "@/components/common/ConfirmDialog";
import SchedulePage from "./SchedulePage";

vi.mock("@/api/schedule.api", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/api/schedule.api")>(),
  getCalendar: vi.fn(),
  getSchedule: vi.fn().mockResolvedValue([]),
  deleteSchedule: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/api/important-date.api", () => ({
  getImportantDateOccurrences: vi.fn().mockResolvedValue([{ id: "d1", title: "Giỗ ông", kind: "MEMORIAL", date: "2026-01-31", years: null }]),
}));

const mount = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <ConfirmProvider><MemoryRouter><SchedulePage /></MemoryRouter></ConfirmProvider>
  </QueryClientProvider>,
);

describe("SchedulePage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 0, 31, 10) });
    vi.mocked(getCalendar).mockResolvedValue([{
      occurrenceId: "EVENT:1:x", sourceType: "EVENT", sourceId: "1", title: "Học đàn", description: null, category: "STUDY",
      startAt: "2026-01-31T19:00:00", endAt: null, status: "ACTIVE", recurring: true,
    }]);
  });
  afterEach(() => { cleanup(); vi.useRealTimers(); });

  it("hỏi lại trước khi xóa cả chuỗi lặp", async () => {
    mount();
    fireEvent.click(await screen.findByRole("button", { name: "Ngày" }));
    fireEvent.click(await screen.findByRole("button", { name: "Xóa sự kiện" }));
    expect(deleteSchedule).not.toHaveBeenCalled();
    const dialog = within(await screen.findByRole("alertdialog"));
    expect(dialog.getByText(/mọi lần lặp lại/)).toBeInTheDocument();
    fireEvent.click(dialog.getByRole("button", { name: "Xóa" }));
    await waitFor(() => expect(vi.mocked(deleteSchedule).mock.calls[0]?.[0]).toBe("1"));
  });

  it("hiện ngày âm và ngày cần nhớ trong ngày đang xem", async () => {
    mount();
    fireEvent.click(await screen.findByRole("button", { name: "Ngày" }));
    expect(await screen.findByText("13/12 âm lịch")).toBeInTheDocument();
    expect(await screen.findByText("Giỗ ông")).toBeInTheDocument();
  });

  it("danh sách cũng hiện ngày lễ và ngày cần nhớ, kể cả khi chưa có sự kiện", async () => {
    vi.mocked(getCalendar).mockResolvedValue([]);
    mount();
    fireEvent.click(await screen.findByRole("button", { name: "Danh sách" }));
    expect(await screen.findByText("Giỗ ông")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /31\/01\/2026/ })).toBeInTheDocument();
  });

  it("chỉ mở form khi thêm sự kiện và đóng khi hủy", async () => {
    mount();
    expect(screen.queryByLabelText("Tên sự kiện")).toBeNull();
    fireEvent.click(await screen.findByRole("button", { name: /Sự kiện mới cho ngày/ }));
    expect(await screen.findByLabelText("Tên sự kiện")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Hủy" }));
    expect(screen.queryByLabelText("Tên sự kiện")).toBeNull();
  });

  it("từ ngày 31 bấm kỳ sau sang đúng tháng 2, không nhảy cóc sang tháng 3", async () => {
    mount();
    fireEvent.click(await screen.findByRole("button", { name: "Tháng" }));
    fireEvent.click(screen.getByRole("button", { name: "Kỳ sau" }));
    await waitFor(() => expect(getCalendar).toHaveBeenLastCalledWith("2026-02-01T00:00:00", "2026-03-01T00:00:00"));
  });
});
