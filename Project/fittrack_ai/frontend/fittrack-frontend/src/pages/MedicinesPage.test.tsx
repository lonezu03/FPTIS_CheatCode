import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createMedicine, getMedicineDoses, getMedicines, recordMedicineDose, type Medicine } from "@/api/medicine.api";
import { ConfirmProvider } from "@/components/common/ConfirmDialog";
import { shiftDay, vietnamToday } from "@/lib/vietnam-time";
import MedicinesPage from "./MedicinesPage";

vi.mock("@/api/medicine.api");

const today = vietnamToday();
const vitamin: Medicine = {
  id: "m1", name: "Vitamin D3", amount: 1, unit: "viên", times: ["08:00", "20:00"], daysOfWeek: ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"],
  startDate: "2026-01-01", endDate: null, stock: 4, stockDays: 2, note: "Sau ăn", reminderEnabled: true, finished: false, dueDoses: 20, takenDoses: 18,
};
const painkiller: Medicine = { ...vitamin, id: "m2", name: "Giảm đau", times: [], daysOfWeek: [], stock: null, stockDays: null, note: null, reminderEnabled: false, dueDoses: 0, takenDoses: 0 };
const dose = { medicineId: "m1", name: "Vitamin D3", amount: 1, unit: "viên", date: today };

afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getMedicines).mockResolvedValue([vitamin, painkiller]);
  vi.mocked(getMedicineDoses).mockResolvedValue([
    { ...dose, time: "08:00", status: "TAKEN", late: false },
    { ...dose, time: "20:00", status: null, late: true },
  ]);
  vi.mocked(recordMedicineDose).mockResolvedValue(vitamin);
  vi.mocked(createMedicine).mockResolvedValue(vitamin);
});
const mount = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><ConfirmProvider><MedicinesPage /></ConfirmProvider></QueryClientProvider>);

it("records, clears and logs doses taken when needed", async () => {
  mount();
  fireEvent.click(await screen.findByRole("button", { name: "Đã uống Vitamin D3 cữ 20:00" }));
  await waitFor(() => expect(recordMedicineDose).toHaveBeenCalledWith(expect.objectContaining({ medicineId: "m1", date: today, time: "20:00", status: "TAKEN" })));
  await waitFor(() => expect(screen.getByRole("button", { name: "Bỏ ghi Vitamin D3 cữ 08:00" })).toBeEnabled());
  fireEvent.click(screen.getByRole("button", { name: "Bỏ ghi Vitamin D3 cữ 08:00" }));
  await waitFor(() => expect(recordMedicineDose).toHaveBeenLastCalledWith(expect.objectContaining({ time: "08:00", status: null })));
  await waitFor(() => expect(screen.getByRole("button", { name: "Vừa uống Giảm đau" })).toBeEnabled());
  fireEvent.click(screen.getByRole("button", { name: "Vừa uống Giảm đau" }));
  await waitFor(() => expect(recordMedicineDose).toHaveBeenLastCalledWith({ medicineId: "m2", date: today, time: expect.stringMatching(/^\d\d:\d\d$/), status: "TAKEN" }));
});

it("shows stock and history, and only lets past or present doses be recorded", async () => {
  mount();
  const row = (await screen.findByRole("heading", { name: "Vitamin D3", level: 3 })).closest("li")!;
  expect(within(row).getByText("Sắp hết")).toBeInTheDocument();
  expect(row).toHaveTextContent("Còn 4 viên, đủ 2 ngày");
  expect(row).toHaveTextContent("Đã uống 18/20 cữ trong 30 ngày");
  vi.mocked(getMedicineDoses).mockResolvedValue([{ ...dose, date: shiftDay(today, 1), time: "08:00", status: null, late: false }]);
  fireEvent.click(screen.getByRole("button", { name: "Ngày sau" }));
  await waitFor(() => expect(getMedicineDoses).toHaveBeenLastCalledWith(shiftDay(today, 1), shiftDay(today, 1)));
  await screen.findByRole("region", { name: "Cữ 08:00" });
  expect(screen.queryByRole("button", { name: /^Đã uống/ })).toBeNull();
});

it("saves a new medicine with sorted times", async () => {
  mount();
  fireEvent.click(await screen.findByRole("button", { name: "Thêm thuốc" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.change(within(dialog).getByLabelText("Tên thuốc hoặc vitamin"), { target: { value: " Canxi " } });
  fireEvent.click(within(dialog).getByRole("button", { name: "Thêm giờ" }));
  fireEvent.change(within(dialog).getByLabelText("Giờ uống 2"), { target: { value: "06:30" } });
  fireEvent.change(within(dialog).getByLabelText(/còn lại/), { target: { value: "30" } });
  fireEvent.click(within(dialog).getByRole("button", { name: "Lưu" }));
  await waitFor(() => expect(createMedicine).toHaveBeenCalled());
  expect(vi.mocked(createMedicine).mock.calls[0][0]).toEqual(expect.objectContaining({ name: "Canxi", amount: 1, unit: "viên", times: ["06:30", "08:00"], stock: 30, endDate: null, startDate: today, reminderEnabled: true }));
});
