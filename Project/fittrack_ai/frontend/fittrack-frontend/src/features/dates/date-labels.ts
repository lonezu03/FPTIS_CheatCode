import { Bell, Cake, FileClock, Flame, Heart, type LucideIcon } from "lucide-react";
import type { ImportantDate, ImportantDateKind } from "@/api/important-date.api";
import { formatDate } from "@/lib/format";
import { lunarText, toLunar } from "@/lib/lunar";

export const KINDS: Record<ImportantDateKind, { label: string; icon: LucideIcon; tone: string }> = {
  BIRTHDAY: { label: "Sinh nhật", icon: Cake, tone: "bg-pink-100 text-pink-800" },
  ANNIVERSARY: { label: "Kỷ niệm", icon: Heart, tone: "bg-rose-100 text-rose-800" },
  MEMORIAL: { label: "Ngày giỗ", icon: Flame, tone: "bg-amber-100 text-amber-900" },
  DOCUMENT: { label: "Hạn giấy tờ", icon: FileClock, tone: "bg-blue-100 text-blue-800" },
  OTHER: { label: "Khác", icon: Bell, tone: "bg-emerald-100 text-emerald-800" },
};

export const localDate = (value: string) => new Date(`${value}T00:00:00`);

export function countdown(daysLeft: number) {
  if (daysLeft === 0) return "Hôm nay";
  if (daysLeft === 1) return "Ngày mai";
  return daysLeft > 0 ? `Còn ${daysLeft} ngày` : `Đã qua ${-daysLeft} ngày`;
}

export const remindLabel = (day: number) => (day === 0 ? "Đúng ngày" : `Trước ${day} ngày`);

/** "Mỗi năm, 10/3 âm lịch" – the rule as the user set it. */
export function ruleText(item: Pick<ImportantDate, "calendar" | "repeatRule" | "day" | "month" | "year">) {
  const calendar = item.calendar === "LUNAR" ? " âm lịch" : "";
  if (item.repeatRule === "MONTHLY") return `Ngày ${item.day}${calendar} hằng tháng`;
  if (item.repeatRule === "YEARLY") return `${item.day}/${item.month}${calendar} hằng năm`;
  return `${item.day}/${item.month}/${item.year}${calendar}, một lần`;
}

export function yearsText(kind: ImportantDateKind, years: number | null) {
  if (!years) return "";
  return kind === "BIRTHDAY" ? `tròn ${years} tuổi` : kind === "MEMORIAL" ? `giỗ năm thứ ${years}` : `năm thứ ${years}`;
}

export const solarAndLunar = (value: string) => `${formatDate(localDate(value))} (${lunarText(toLunar(localDate(value)))} âm)`;
