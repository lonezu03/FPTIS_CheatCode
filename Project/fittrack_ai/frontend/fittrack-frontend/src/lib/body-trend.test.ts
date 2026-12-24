import { describe, expect, it } from "vitest";
import { axisRange, metricSeries } from "./body-trend";

const points = [
  { date: "2026-12-20", weight: 64.8, waist: null },
  { date: "2026-09-01", weight: 68, waist: 82 },
  { date: "2026-12-01", weight: 65.4, waist: 79 },
];

describe("body trend", () => {
  it("sorts by date and skips days without the metric", () => {
    expect(metricSeries(points, "waist").map((item) => item.value)).toEqual([82, 79]);
    expect(metricSeries(points, "weight").map((item) => item.date)).toEqual(["2026-09-01", "2026-12-01", "2026-12-20"]);
  });
  it("limits the range from the latest measurement", () => {
    expect(metricSeries(points, "weight", 30).map((item) => item.value)).toEqual([65.4, 64.8]);
    expect(metricSeries([], "weight", 30)).toEqual([]);
  });
  it("keeps small changes visible", () => {
    expect(axisRange([64.8, 65.4])).toEqual([63, 67]);
    expect(axisRange([0.5])).toEqual([0, 2]);
  });
});
