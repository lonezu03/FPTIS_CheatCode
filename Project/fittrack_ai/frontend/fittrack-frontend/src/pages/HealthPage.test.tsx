import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ConfirmProvider } from "@/components/common/ConfirmDialog";
import { deleteHealthReminder, getHealthReminders, getHealthSummary, updateHealthReminder } from "@/api/health.api";
import HealthPage from "./HealthPage";

vi.mock("@/api/health.api");
const reminder = { id: "r1", type: "WATER", title: "Uống nước", message: null, reminderTime: "10:00:00", daysOfWeek: ["FRIDAY", "MONDAY"], enabled: true, createdAt: "2026-12-01T00:00:00" };

afterEach(cleanup);

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getHealthSummary).mockResolvedValue({ nutrients: [], insights: [], scoreBreakdown: { nutrition: 0, activity: 0, tracking: 0 }, overallScore: 50 } as never);
  vi.mocked(getHealthReminders).mockResolvedValue([reminder]);
  vi.mocked(updateHealthReminder).mockResolvedValue({ ...reminder, enabled: false });
  vi.mocked(deleteHealthReminder).mockResolvedValue();
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><ConfirmProvider><HealthPage /></ConfirmProvider></QueryClientProvider>);
});

it("pauses a reminder and asks before deleting it", async () => {
  expect(await screen.findByText(/10:00 · T2, T6/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Tạm dừng Uống nước" }));
  await waitFor(() => expect(updateHealthReminder).toHaveBeenCalledWith(expect.objectContaining({ id: "r1", enabled: false })));
  fireEvent.click(screen.getByRole("button", { name: "Xóa nhắc nhở Uống nước" }));
  expect(await screen.findByRole("alertdialog")).toBeInTheDocument();
  expect(deleteHealthReminder).not.toHaveBeenCalled();
});

it("keeps the reminder being written while another period loads", async () => {
  fireEvent.change(await screen.findByLabelText(/Tiêu đề thông báo/), { target: { value: "Uống thuốc" } });
  vi.mocked(getHealthSummary).mockReturnValue(new Promise(() => {}));
  fireEvent.change(screen.getByLabelText("Khoảng thời gian"), { target: { value: "7" } });
  expect(screen.getByLabelText(/Tiêu đề thông báo/)).toHaveValue("Uống thuốc");
});
