import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { getExercises } from "@/api/workout.api";
import { createWorkoutPlan, getWorkoutPlansPage } from "@/api/workout-plan.api";
import { ConfirmProvider } from "@/components/common/ConfirmDialog";
import WorkoutPlansPage from "./WorkoutPlansPage";

vi.mock("@/components/workouts/TrainingPrograms", () => ({ default: () => null }));
vi.mock("@/api/workout.api", async (importOriginal) => ({ ...await importOriginal<typeof import("@/api/workout.api")>(), getExercises: vi.fn() }));
vi.mock("@/api/workout-plan.api", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/api/workout-plan.api")>(),
  getWorkoutPlansPage: vi.fn(),
  createWorkoutPlan: vi.fn().mockResolvedValue({}),
}));

afterEach(cleanup);

it("keeps the editor closed until asked, starts empty and requires a name", async () => {
  Element.prototype.scrollIntoView = vi.fn();
  vi.mocked(getExercises).mockResolvedValue([{ id: "e1", name: "Squat", muscleGroup: "Đùi", equipment: "Tạ đòn" }] as never);
  vi.mocked(getWorkoutPlansPage).mockResolvedValue({ content: [], totalElements: 0, totalPages: 0 } as never);
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><ConfirmProvider><MemoryRouter><WorkoutPlansPage /></MemoryRouter></ConfirmProvider></QueryClientProvider>);

  expect(await screen.findByText("Chưa có giáo án")).toBeInTheDocument();
  expect(document.getElementById("plan-name")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Tạo giáo án" }));
  const name = document.getElementById("plan-name") as HTMLInputElement;
  expect(name.value).toBe("");
  const save = () => fireEvent.click(screen.getByRole("button", { name: "Tạo giáo án" }));
  save();
  expect(createWorkoutPlan).not.toHaveBeenCalled();

  fireEvent.change(name, { target: { value: "Toàn thân" } });
  fireEvent.change(document.getElementById("plan-reps-0-0")!, { target: { value: "5" } });
  save();
  await waitFor(() => expect(createWorkoutPlan).toHaveBeenCalled());
  const payload = vi.mocked(createWorkoutPlan).mock.calls[0][0];
  expect(payload.name).toBe("Toàn thân");
  expect(payload.days[0].exercises[0]).toMatchObject({ exerciseId: "e1", targetReps: 5, minReps: 5, maxReps: 5 });
  await waitFor(() => expect(document.getElementById("plan-name")).toBeNull());
});
