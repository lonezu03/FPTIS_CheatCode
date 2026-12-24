import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ConfirmProvider } from "@/components/common/ConfirmDialog";
import { toLocalDateInput } from "@/lib/format";
import BodyTrackingPage from "./BodyTrackingPage";
import { createBodyMeasurement, getBodyMeasurementsPage, updateBodyMeasurement } from "../api/body.api";

vi.mock("../api/body.api");
vi.mock("../api/progress-photo.api", () => ({ getProgressPhotos: vi.fn().mockResolvedValue([]), createProgressPhoto: vi.fn(), deleteProgressPhoto: vi.fn() }));

const saved = { id: "m1", weight: 65.5, waist: null, chest: null, arm: null, thigh: 52, recordDate: "2026-12-01", createdAt: "2026-12-01T07:00:00" };

afterEach(cleanup);

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getBodyMeasurementsPage).mockResolvedValue({ content: [saved], page: 0, size: 20, totalElements: 1, totalPages: 1 } as never);
  vi.mocked(createBodyMeasurement).mockResolvedValue(saved);
  vi.mocked(updateBodyMeasurement).mockResolvedValue(saved);
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><ConfirmProvider><BodyTrackingPage /></ConfirmProvider></QueryClientProvider>);
});

it("saves only what was measured", async () => {
  const weight = await screen.findByLabelText(/Cân nặng/);
  expect(weight).toHaveValue("");
  fireEvent.click(screen.getByRole("button", { name: "Lưu chỉ số" }));
  expect(createBodyMeasurement).not.toHaveBeenCalled();
  fireEvent.change(weight, { target: { value: "66,2" } });
  fireEvent.click(screen.getByRole("button", { name: "Lưu chỉ số" }));
  await waitFor(() => expect(createBodyMeasurement).toHaveBeenCalled());
  expect(vi.mocked(createBodyMeasurement).mock.calls[0][0]).toEqual({ recordDate: toLocalDateInput(), weight: 66.2, waist: null, chest: null, arm: null, thigh: null });
});

it("keeps unmeasured values empty when editing", async () => {
  fireEvent.click(await screen.findByRole("button", { name: "Sửa" }));
  const dialog = within(await screen.findByRole("dialog"));
  fireEvent.change(dialog.getByLabelText(/Cân nặng/), { target: { value: "65" } });
  fireEvent.click(dialog.getByRole("button", { name: "Lưu thay đổi" }));
  await waitFor(() => expect(updateBodyMeasurement).toHaveBeenCalledWith("m1", { recordDate: "2026-12-01", weight: 65, waist: null, chest: null, arm: null, thigh: 52 }));
});
