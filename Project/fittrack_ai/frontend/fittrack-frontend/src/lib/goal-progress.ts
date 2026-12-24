import type { SavingsGoal } from "@/api/savings.api";
import type { TrackingEntry } from "@/api/personaltracking.api";

export type GoalState = "done" | "overdue" | "soon" | "empty" | "active";

/** Share of the way from baseline to target, 0–100. Works for goals that go down (weight loss) too. */
export function progressPercent(baseline: number, target: number, current: number): number {
  const distance = target - baseline;
  if (!distance) return 0;
  return Math.max(0, Math.min(100, ((current - baseline) / distance) * 100));
}

export type GoalSummary = {
  id: string;
  title: string;
  /** null: nothing recorded yet, which is not the same as 0%. */
  percent: number | null;
  detail: string;
  targetDate: string | null;
  state: GoalState;
};

const number = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 3 });
const SOON_DAYS = 14;

function goalState(percent: number | null, targetDate: string | null, today: string): GoalState {
  if (percent !== null && percent >= 100) return "done";
  if (targetDate) {
    if (targetDate < today) return "overdue";
    if (Date.parse(targetDate) - Date.parse(today) <= SOON_DAYS * 86_400_000) return "soon";
  }
  return percent === null ? "empty" : "active";
}

export function summarizeTracking(goal: TrackingEntry, today: string): GoalSummary {
  const baseline = goal.baseline ?? 0;
  const target = goal.target ?? 0;
  const latest = goal.latestValue ?? null;
  const percent = latest === null ? null : progressPercent(baseline, target, latest);
  const unit = goal.unit ?? "";
  return {
    id: goal.id,
    title: goal.title,
    percent,
    detail:
      latest === null
        ? `Từ ${number.format(baseline)} đến ${number.format(target)} ${unit}`
        : `Hiện tại ${number.format(latest)} ${unit} · từ ${number.format(baseline)} đến ${number.format(target)} ${unit}`,
    targetDate: goal.targetDate ?? null,
    state: goalState(percent, goal.targetDate ?? null, today),
  };
}

export function summarizeSavings(goal: SavingsGoal, today: string): GoalSummary {
  const percent = progressPercent(0, goal.target, goal.progress);
  return {
    id: goal.id,
    title: goal.title,
    percent,
    detail: `${number.format(goal.progress)} / ${number.format(goal.target)} ${goal.currencyCode}`,
    targetDate: goal.targetDate ?? null,
    state: goalState(percent, goal.targetDate ?? null, today),
  };
}

const order: GoalState[] = ["overdue", "soon", "active", "empty", "done"];

/** What needs attention first; within a group, the nearest target date. */
export const sortGoals = (goals: GoalSummary[]) =>
  [...goals].sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state) || (a.targetDate ?? "9999").localeCompare(b.targetDate ?? "9999"));
