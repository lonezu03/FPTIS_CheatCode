import type { Medicine, WeekDay } from "@/api/medicine.api";

export const WEEK_DAYS: ReadonlyArray<readonly [WeekDay, string]> = [
  ["MONDAY", "T2"], ["TUESDAY", "T3"], ["WEDNESDAY", "T4"], ["THURSDAY", "T5"], ["FRIDAY", "T6"], ["SATURDAY", "T7"], ["SUNDAY", "CN"],
];
export const LOW_STOCK_DAYS = 5;

export const quantity = (amount: number, unit: string) => `${amount.toLocaleString("vi-VN")} ${unit}`;

export function scheduleText({ times, daysOfWeek }: Pick<Medicine, "times" | "daysOfWeek">) {
  if (times.length === 0) return "Khi cần";
  const days = daysOfWeek.length === 7 ? "hằng ngày" : WEEK_DAYS.filter(([value]) => daysOfWeek.includes(value)).map(([, label]) => label).join(", ");
  return `${times.join(", ")} ${days}`;
}

export function stockText({ stock, stockDays, unit }: Pick<Medicine, "stock" | "stockDays" | "unit">) {
  if (stock == null) return "";
  if (stock === 0) return "Đã hết";
  return `Còn ${quantity(stock, unit)}${stockDays == null ? "" : stockDays === 0 ? ", chưa đủ 1 ngày" : `, đủ ${stockDays} ngày`}`;
}

export const lowStock = ({ stock, stockDays, finished }: Pick<Medicine, "stock" | "stockDays" | "finished">) =>
  !finished && (stock === 0 || (stockDays != null && stockDays <= LOW_STOCK_DAYS));
