import { toLunar } from "./lunar";

type Holiday = { day: number; month: number; name: string };

const solar: Holiday[] = [
  { day: 1, month: 1, name: "Tết Dương lịch" },
  { day: 14, month: 2, name: "Lễ Tình nhân" },
  { day: 8, month: 3, name: "Quốc tế Phụ nữ" },
  { day: 30, month: 4, name: "Ngày Thống nhất đất nước" },
  { day: 1, month: 5, name: "Quốc tế Lao động" },
  { day: 1, month: 6, name: "Quốc tế Thiếu nhi" },
  { day: 2, month: 9, name: "Quốc khánh" },
  { day: 20, month: 10, name: "Phụ nữ Việt Nam" },
  { day: 20, month: 11, name: "Nhà giáo Việt Nam" },
  { day: 24, month: 11, name: "Ngày Văn hóa Việt Nam" },
  { day: 25, month: 12, name: "Giáng sinh" },
];

const lunar: Holiday[] = [
  { day: 1, month: 1, name: "Tết Nguyên đán" },
  { day: 15, month: 1, name: "Rằm tháng Giêng" },
  { day: 10, month: 3, name: "Giỗ Tổ Hùng Vương" },
  { day: 15, month: 4, name: "Lễ Phật đản" },
  { day: 5, month: 5, name: "Tết Đoan ngọ" },
  { day: 15, month: 7, name: "Lễ Vu lan" },
  { day: 15, month: 8, name: "Tết Trung thu" },
  { day: 23, month: 12, name: "Ông Công ông Táo" },
];

const nextDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);

export function holidaysOn(date: Date): string[] {
  const names = solar.filter((item) => item.day === date.getDate() && item.month === date.getMonth() + 1).map((item) => item.name);
  const today = toLunar(date);
  if (!today.leap) names.push(...lunar.filter((item) => item.day === today.day && item.month === today.month).map((item) => item.name));
  if (today.month === 12 && today.day >= 29) {
    const tomorrow = toLunar(nextDay(date));
    if (tomorrow.day === 1 && tomorrow.month === 1) names.push("Giao thừa");
  }
  return names;
}

export function upcomingHolidays(from: Date, limit: number, days = 400) {
  const found: Array<{ date: Date; name: string; daysLeft: number }> = [];
  let date = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  for (let index = 0; index < days && found.length < limit; index += 1) {
    const names = holidaysOn(date);
    if (names.length) found.push({ date, name: names.join(", "), daysLeft: index });
    date = nextDay(date);
  }
  return found;
}
