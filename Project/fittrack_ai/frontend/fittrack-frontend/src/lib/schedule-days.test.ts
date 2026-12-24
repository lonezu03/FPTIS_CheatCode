import { describe, expect, it } from "vitest";
import { listDay, occursOn, spanLabel } from "./schedule-days";

const night = { sourceType: "EVENT" as const, startAt: "2026-12-30T22:00:00", endAt: "2027-01-01T00:00:00" };

describe("schedule-days", () => {
  it("shows an overnight event on every day it is running, not on the day it ends at midnight", () => {
    expect(["2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01"].map((day) => occursOn(night, day))).toEqual([false, true, true, false]);
  });
  it("keeps todos and events without an end on their own day", () => {
    expect(occursOn({ ...night, sourceType: "TODO" }, "2026-12-31")).toBe(false);
    expect(occursOn({ ...night, endAt: null }, "2026-12-31")).toBe(false);
  });
  it("lists a running event under the first visible day", () => {
    expect(listDay(night, "2026-12-31")).toBe("2026-12-31");
    expect(listDay(night, "2026-12-01")).toBe("2026-12-30");
  });
  it("adds dates only when the event crosses midnight", () => {
    expect(spanLabel(night)).toBe("22:00 30/12 – 00:00 01/01");
    expect(spanLabel({ ...night, endAt: "2026-12-30T23:00:00" })).toBe("22:00 – 23:00");
    expect(spanLabel({ ...night, endAt: null })).toBe("22:00");
  });
});
