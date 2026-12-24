import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import api from "@/api/axios";
import { shiftDay } from "@/lib/vietnam-time";
import TrainingComparisonPage from "./TrainingComparisonPage";

vi.mock("@/api/axios", () => ({ default: { get: vi.fn() } }));
vi.mock("@/api/workout-plan.api", () => ({ getWorkoutPlans: vi.fn().mockResolvedValue([]) }));

const squat = { exerciseId: "s", name: "Squat", sets: 9, volume: 3000, bestWeight: 80, estimated1rm: 92.5 };
const period = { from: "2026-11-01", to: "2026-11-28", planId: null, completedSessions: 8, trainingDays: 8, workingSets: 60, volume: 12000, plannedSessions: null, adherence: null, exercises: [squat] };
const row = { exerciseId: "r", name: "Row", sets: 3, volume: 500, bestWeight: null, estimated1rm: null };

afterEach(cleanup);
beforeEach(() => vi.clearAllMocks());
const lastParams = () => vi.mocked(api.get).mock.lastCall![1]!.params as Record<string, string>;
const mount = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><TrainingComparisonPage /></QueryClientProvider>);

it("compares the last four weeks at once and shows the change of each exercise", async () => {
  vi.mocked(api.get).mockResolvedValue({ data: { first: period, second: { ...period, completedSessions: 10, exercises: [{ ...squat, bestWeight: 85 }, row] }, disclaimer: "Chỉ tham khảo." } });
  mount();
  expect(await screen.findByText("+2 so với 8")).toBeInTheDocument();
  expect(screen.getByText("+5")).toBeInTheDocument();
  expect(screen.getByText("Mới tập kỳ này")).toBeInTheDocument();
  const params = lastParams();
  expect(shiftDay(params.firstTo, 1)).toBe(params.secondFrom);
  expect(shiftDay(params.secondFrom, 27)).toBe(params.secondTo);
  fireEvent.click(screen.getByRole("button", { name: "1 tuần gần nhất" }));
  await waitFor(() => expect(lastParams().secondFrom).toBe(shiftDay(params.secondTo, -6)));
});

it("does not turn an empty period into a drop", async () => {
  vi.mocked(api.get).mockResolvedValue({ data: { first: period, second: { ...period, completedSessions: 0, trainingDays: 0, workingSets: 0, volume: 0, exercises: [] }, disclaimer: "" } });
  mount();
  expect(await screen.findByText(/Kỳ này chưa có buổi tập hoàn thành/)).toBeInTheDocument();
  expect(screen.queryByText(/so với/)).toBeNull();
  expect(screen.getByText("Kỳ này không tập, số của kỳ trước")).toBeInTheDocument();
});
