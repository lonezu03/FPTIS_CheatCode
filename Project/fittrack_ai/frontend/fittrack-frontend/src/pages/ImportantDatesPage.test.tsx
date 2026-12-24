import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createImportantDate, deleteImportantDate, getImportantDates, updateImportantDate, type ImportantDate } from "@/api/important-date.api";
import { ConfirmProvider } from "@/components/common/ConfirmDialog";
import ImportantDatesPage from "./ImportantDatesPage";

vi.mock("@/api/important-date.api");

const memorial: ImportantDate = {
  id: "d1", title: "Giỗ ông", kind: "MEMORIAL", calendar: "LUNAR", repeatRule: "YEARLY", day: 10, month: 3, year: 2020,
  remindDays: [7, 1], note: null, nextDate: "2026-04-26", daysLeft: 12, years: 6,
};
const passport: ImportantDate = { ...memorial, id: "d2", title: "Hộ chiếu", kind: "DOCUMENT", calendar: "SOLAR", repeatRule: "NONE", day: 1, month: 4, year: 2026, remindDays: [], nextDate: "2026-04-01", daysLeft: -13, years: null };

describe("ImportantDatesPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 3, 14, 10) });
    vi.mocked(getImportantDates).mockResolvedValue([memorial, passport]);
    vi.mocked(createImportantDate).mockResolvedValue(memorial);
    vi.mocked(updateImportantDate).mockResolvedValue(memorial);
    vi.mocked(deleteImportantDate).mockResolvedValue(undefined);
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><ConfirmProvider><MemoryRouter><ImportantDatesPage /></MemoryRouter></ConfirmProvider></QueryClientProvider>);
  });
  afterEach(() => { cleanup(); vi.useRealTimers(); });

  it("groups dates and shows both calendars", async () => {
    const soon = within(await screen.findByRole("region", { name: "30 ngày tới" }));
    expect(soon.getByText("Còn 12 ngày")).toBeInTheDocument();
    expect(soon.getByText(/26\/04\/2026 \(10\/3 âm\), giỗ năm thứ 6/)).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Đã qua" })).getByText("Đã qua 13 ngày")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Hạn giấy tờ" }));
    expect(screen.queryByText("Giỗ ông")).toBeNull();
  });

  it("adds a memorial day by the lunar calendar after showing its solar date", async () => {
    fireEvent.click(await screen.findByRole("button", { name: "Thêm ngày" }));
    const dialog = within(await screen.findByRole("dialog"));
    const save = dialog.getByRole("button", { name: "Lưu" });
    fireEvent.change(dialog.getByLabelText("Tên"), { target: { value: "Giỗ bà" } });
    fireEvent.change(dialog.getByLabelText("Loại"), { target: { value: "MEMORIAL" } });
    fireEvent.change(dialog.getByLabelText("Ngày"), { target: { value: "31" } });
    fireEvent.change(dialog.getByLabelText("Tháng"), { target: { value: "8" } });
    expect(dialog.getByRole("alert")).toHaveTextContent("Ngày từ 1 đến 30.");
    expect(save).toBeDisabled();
    fireEvent.change(dialog.getByLabelText("Ngày"), { target: { value: "15" } });
    expect(dialog.getByRole("status")).toHaveTextContent("Lần tới: Thứ Sáu, 25/09/2026.");
    fireEvent.click(save);
    await waitFor(() => expect(createImportantDate).toHaveBeenCalled());
    expect(vi.mocked(createImportantDate).mock.calls[0][0]).toEqual({
      title: "Giỗ bà", kind: "MEMORIAL", calendar: "LUNAR", repeatRule: "YEARLY", day: 15, month: 8, year: null, remindDays: [7, 1], note: null,
    });
  });

  it("keeps the saved choices when editing and asks before deleting", async () => {
    fireEvent.click(await screen.findByRole("button", { name: "Sửa Hộ chiếu" }));
    const dialog = within(await screen.findByRole("dialog"));
    fireEvent.click(dialog.getByRole("button", { name: "Trước 30 ngày" }));
    fireEvent.click(dialog.getByRole("button", { name: "Lưu" }));
    await waitFor(() => expect(updateImportantDate).toHaveBeenCalledWith("d2", expect.objectContaining({ repeatRule: "NONE", year: 2026, remindDays: [30] })));

    fireEvent.click(await screen.findByRole("button", { name: "Xóa Giỗ ông" }));
    expect(deleteImportantDate).not.toHaveBeenCalled();
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Xóa" }));
    await waitFor(() => expect(deleteImportantDate).toHaveBeenCalled());
  });
});
