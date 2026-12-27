import api from "./axios";

export type DashboardToday = {
  date: string;
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  targetCalories: number;
  targetProtein: number;
  targetCarbs: number;
  targetFat: number;
  caloriesProgressPercent: number;
  proteinProgressPercent: number;
  carbsProgressPercent: number;
  fatProgressPercent: number;
  mealCount: number;
  workoutCount: number;
  lunchEnabled: boolean;
  fitnessEnabled: boolean;
  healthEnabled: boolean;
  todoEnabled: boolean;
  scheduleEnabled: boolean;
  quoteEnabled: boolean;
  financeEnabled: boolean;
  journalEnabled: boolean;
  rentalEnabled?: boolean;
  latestWorkoutNote: string | null;
  remainingCalories: number;
  remainingProtein: number;
  openTodoCount: number;
  scheduleCount: number;
  agenda: { sourceId: string; sourceType: "TODO" | "EVENT"; title: string; category: string; startAt: string | null; endAt: string | null; status: string }[];
  coachInsight: string | null;
  coachActionPath: string | null;
};

export type ProgressPoint = {
  date: string;
  weight: number | null;
  waist: number | null;
  calories: number;
  protein: number;
  workoutCount: number;
};

export const getTodayDashboard = async (): Promise<DashboardToday> => {
  const response = await api.get("/dashboard/today");

  return response.data;
};

export const getProgressDashboard = async (): Promise<{ points: ProgressPoint[] }> => {
  const response = await api.get("/dashboard/progress");

  return response.data;
};
