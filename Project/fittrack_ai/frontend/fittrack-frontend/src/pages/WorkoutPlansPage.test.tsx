import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { getExercises } from "@/api/workout.api";
import { createWorkoutPlan, getWorkoutPlansPage, getWorkoutPlanTemplates } from "@/api/workout-plan.api";
import { ConfirmProvider } from "@/components/common/ConfirmDialog";
import WorkoutPlansPage from "./WorkoutPlansPage";

vi.mock("@/components/workouts/TrainingPrograms", () => ({ default: () => null }));
vi.mock("@/api/workout.api", async (importOriginal) => ({ ...await importOriginal<typeof import("@/api/workout.api")>(), getExercises: vi.fn() }));
vi.mock("@/api/workout-plan.api", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/api/workout-plan.api")>(),
  getWorkoutPlansPage: vi.fn(),
  getWorkoutPlanTemplates: vi.fn(),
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

it("opens an editable template on demand and only creates the personal copy after save", async () => {
  Element.prototype.scrollIntoView = vi.fn();
  vi.clearAllMocks();
  vi.mocked(getExercises).mockResolvedValue([{ id: "e1", name: "Bird Dog", muscleGroup: "Core", equipment: "Bodyweight" }] as never);
  vi.mocked(getWorkoutPlansPage).mockResolvedValue({ content: [], totalElements: 0, totalPages: 0 } as never);
  vi.mocked(getWorkoutPlanTemplates).mockResolvedValue([{
    name: "Tập ở nhà", description: "Hai buổi mỗi tuần",
    days: [{ name: "Buổi A", dayOrder: 1, exercises: [{
      exerciseId: "e1", exerciseOrder: 1, exerciseName: "Bird Dog", muscleGroup: "Core", equipment: "Bodyweight",
      description: "Duỗi tay chân đối bên", imageUrl: "/api/media/catalog/v1/bird-dog.jpg",
      targetSets: 2, targetReps: 6, targetWeight: 0, targetRir: 2, restSeconds: 45, coachingNote: "Mỗi bên",
    }] }],
  }]);
  render(<QueryClientProvider client={new QueryClient()}><ConfirmProvider><MemoryRouter><WorkoutPlansPage /></MemoryRouter></ConfirmProvider></QueryClientProvider>);
  const open = await screen.findByRole("button", { name: "Giáo án mẫu" });
  expect(getWorkoutPlanTemplates).not.toHaveBeenCalled();
  fireEvent.click(open);
  fireEvent.click(await screen.findByText("Xem 1 buổi tập"));
  expect(screen.getByText("Bird Dog")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Dùng mẫu Tập ở nhà" }));
  const name = document.getElementById("plan-name") as HTMLInputElement;
  expect(name.value).toBe("Tập ở nhà");
  expect(createWorkoutPlan).not.toHaveBeenCalled();
  fireEvent.change(name, { target: { value: "Lịch cá nhân" } });
  fireEvent.click(screen.getByRole("button", { name: "Tạo giáo án" }));
  await waitFor(() => expect(createWorkoutPlan).toHaveBeenCalledTimes(1));
  const payload = vi.mocked(createWorkoutPlan).mock.calls[0][0];
  expect(payload.name).toBe("Lịch cá nhân");
  expect(payload.version).toBeUndefined();
  expect(payload.days[0].exercises[0]).toMatchObject({
    exerciseId: "e1", targetSets: 2, targetReps: 6, restSeconds: 45, coachingNote: "Mỗi bên",
  });
  await waitFor(() => expect(document.getElementById("plan-name")).toBeNull());
});
