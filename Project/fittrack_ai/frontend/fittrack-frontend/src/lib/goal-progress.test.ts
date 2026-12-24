import { describe, expect, it } from "vitest";
import type { TrackingEntry } from "@/api/personaltracking.api";
import { progressPercent, sortGoals, summarizeSavings, summarizeTracking } from "./goal-progress";

const today = "2026-12-24";
const goal = (overrides: Partial<TrackingEntry> = {}): TrackingEntry => ({
  id: "g", kind: "BODY_GOAL", title: "Giảm cân", unit: "kg", baseline: 70, target: 65, startDate: "2026-11-01",
  weekdays: [], archived: false, version: 1, phases: [], ...overrides,
});

describe("tiến độ mục tiêu", () => {
  it("tính đúng cho mục tiêu tăng, mục tiêu giảm và giới hạn 0–100", () => {
    expect(progressPercent(0, 200, 50)).toBe(25);
    expect(progressPercent(70, 65, 67.5)).toBe(50);
    expect(progressPercent(70, 65, 72)).toBe(0);
    expect(progressPercent(70, 65, 60)).toBe(100);
    expect(progressPercent(10, 10, 10)).toBe(0);
  });

  it("chưa ghi nhận không bị xem là 0%", () => {
    expect(summarizeTracking(goal(), today)).toMatchObject({ percent: null, state: "empty" });
    expect(summarizeTracking(goal({ latestValue: 70 }), today)).toMatchObject({ percent: 0, state: "active" });
  });

  it("phân loại đạt, quá hạn và sắp đến hạn", () => {
    expect(summarizeTracking(goal({ latestValue: 65, targetDate: "2026-12-01" }), today).state).toBe("done");
    expect(summarizeTracking(goal({ latestValue: 68, targetDate: "2026-12-23" }), today).state).toBe("overdue");
    expect(summarizeTracking(goal({ latestValue: 68, targetDate: "2026-12-24" }), today).state).toBe("soon");
    expect(summarizeTracking(goal({ latestValue: 68, targetDate: "2027-01-08" }), today).state).toBe("active");
  });

  it("xếp mục cần chú ý lên trước", () => {
    const saving = summarizeSavings({ id: "s", title: "Quỹ", target: 100, progress: 100, currencyCode: "VND", archived: false, version: 1 }, today);
    const late = summarizeTracking(goal({ id: "late", latestValue: 68, targetDate: "2026-12-01" }), today);
    const empty = summarizeTracking(goal({ id: "empty" }), today);
    expect(sortGoals([saving, empty, late]).map((item) => item.id)).toEqual(["late", "empty", "s"]);
  });
});
