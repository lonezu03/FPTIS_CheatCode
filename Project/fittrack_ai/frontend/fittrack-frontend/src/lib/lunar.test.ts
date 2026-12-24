import { describe, expect, it } from "vitest";
import { holidaysOn, upcomingHolidays } from "./holidays";
import { lunarCell, lunarYearName, toLunar, toSolar } from "./lunar";

const day = (text: string) => new Date(`${text}T00:00:00`);
const key = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

describe("lunar calendar", () => {
  // The same days as LunarCalendarTest.java.
  it.each([
    ["1985-01-21", 1, 1, 1985], ["2007-02-17", 1, 1, 2007], ["2023-01-22", 1, 1, 2023], ["2024-02-10", 1, 1, 2024], ["2025-01-29", 1, 1, 2025],
    ["2026-02-17", 1, 1, 2026], ["2027-02-06", 1, 1, 2027], ["2026-04-26", 10, 3, 2026], ["2026-09-25", 15, 8, 2026],
  ])("converts %s both ways", (solar, lunarDay, month, year) => {
    expect(toLunar(day(solar))).toEqual({ day: lunarDay, month, year, leap: false });
    expect(key(toSolar(lunarDay, month, year))).toBe(solar);
  });

  it("knows leap months and year names", () => {
    expect(toLunar(day("2025-07-25"))).toEqual({ day: 1, month: 6, year: 2025, leap: true });
    expect(lunarCell(day("2025-07-25"))).toBe("1/6 nhuận");
    expect(lunarYearName(2026)).toBe("Bính Ngọ");
    expect(lunarYearName(2027)).toBe("Đinh Mùi");
  });

  it("round-trips every day of a century", () => {
    for (let date = new Date(1950, 0, 1); date.getFullYear() < 2060; date = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1)) {
      const lunar = toLunar(date);
      if (lunar.day < 1 || lunar.day > 30) throw new Error(key(date));
      if (!lunar.leap && key(toSolar(lunar.day, lunar.month, lunar.year)) !== key(date)) throw new Error(key(date));
    }
  });

  it("lists public days in both calendars", () => {
    expect(holidaysOn(day("2026-02-16"))).toEqual(["Giao thừa"]);
    expect(holidaysOn(day("2026-02-17"))).toEqual(["Tết Nguyên đán"]);
    expect(holidaysOn(day("2026-03-02"))).toEqual([]);
    expect(upcomingHolidays(day("2026-12-24"), 2).map((item) => [item.name, item.daysLeft])).toEqual([["Giáng sinh", 1], ["Tết Dương lịch", 8]]);
  });
});
