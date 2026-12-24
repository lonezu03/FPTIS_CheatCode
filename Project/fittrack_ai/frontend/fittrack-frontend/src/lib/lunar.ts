/**
 * Vietnamese lunar calendar for UTC+7, after the published algorithm of Hồ Ngọc Đức.
 * The server has the same algorithm in LunarCalendar.java; change both together.
 */
export type LunarDate = { day: number; month: number; year: number; leap: boolean };

const TIME_ZONE = 7;
const MONTH = 29.530588853;
const DR = Math.PI / 180;

function julianDay(day: number, month: number, year: number) {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return day + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) - 32045;
}

function fromJulianDay(jd: number) {
  const a = jd + 32044;
  const b = Math.floor((4 * a + 3) / 146097);
  const c = a - Math.floor((b * 146097) / 4);
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m = Math.floor((5 * e + 2) / 153);
  return new Date(b * 100 + d - 4800 + Math.floor(m / 10), m + 2 - 12 * Math.floor(m / 10), e - Math.floor((153 * m + 2) / 5) + 1);
}

function newMoonDay(k: number) {
  const t = k / 1236.85;
  const t2 = t * t;
  const t3 = t2 * t;
  const jd1 = 2415020.75933 + 29.53058868 * k + 0.0001178 * t2 - 0.000000155 * t3 + 0.00033 * Math.sin((166.56 + 132.87 * t - 0.009173 * t2) * DR);
  const m = 359.2242 + 29.10535608 * k - 0.0000333 * t2 - 0.00000347 * t3;
  const mpr = 306.0253 + 385.81691806 * k + 0.0107306 * t2 + 0.00001236 * t3;
  const f = 21.2964 + 390.67050646 * k - 0.0016528 * t2 - 0.00000239 * t3;
  const c1 = (0.1734 - 0.000393 * t) * Math.sin(m * DR) + 0.0021 * Math.sin(2 * DR * m) - 0.4068 * Math.sin(mpr * DR) + 0.0161 * Math.sin(DR * 2 * mpr)
    - 0.0004 * Math.sin(DR * 3 * mpr) + 0.0104 * Math.sin(DR * 2 * f) - 0.0051 * Math.sin(DR * (m + mpr)) - 0.0074 * Math.sin(DR * (m - mpr))
    + 0.0004 * Math.sin(DR * (2 * f + m)) - 0.0004 * Math.sin(DR * (2 * f - m)) - 0.0006 * Math.sin(DR * (2 * f + mpr))
    + 0.001 * Math.sin(DR * (2 * f - mpr)) + 0.0005 * Math.sin(DR * (2 * mpr + m));
  const deltaT = t < -11 ? 0.001 + 0.000839 * t + 0.0002261 * t2 - 0.00000845 * t3 - 0.000000081 * t * t3 : -0.000278 + 0.000265 * t + 0.000262 * t2;
  return Math.floor(jd1 + c1 - deltaT + 0.5 + TIME_ZONE / 24);
}

function sunSector(dayNumber: number) {
  const t = (dayNumber - 2451545.5 - TIME_ZONE / 24) / 36525;
  const t2 = t * t;
  const m = 357.5291 + 35999.0503 * t - 0.0001559 * t2 - 0.00000048 * t * t2;
  const l0 = 280.46645 + 36000.76983 * t + 0.0003032 * t2;
  const dl = (1.9146 - 0.004817 * t - 0.000014 * t2) * Math.sin(DR * m) + (0.019993 - 0.000101 * t) * Math.sin(DR * 2 * m) + 0.00029 * Math.sin(DR * 3 * m);
  let l = (l0 + dl) * DR;
  l -= Math.PI * 2 * Math.floor(l / (Math.PI * 2));
  return Math.floor((l / Math.PI) * 6);
}

function month11(year: number) {
  const k = Math.floor((julianDay(31, 12, year) - 2415021) / MONTH);
  const newMoon = newMoonDay(k);
  return sunSector(newMoon) >= 9 ? newMoonDay(k - 1) : newMoon;
}

function leapMonthOffset(a11: number) {
  const k = Math.floor((a11 - 2415021.076998695) / MONTH + 0.5);
  let index = 1;
  let arc = sunSector(newMoonDay(k + index));
  let last: number;
  do {
    last = arc;
    index += 1;
    arc = sunSector(newMoonDay(k + index));
  } while (arc !== last && index < 14);
  return index - 1;
}

export function toLunar(date: Date): LunarDate {
  const year = date.getFullYear();
  const dayNumber = julianDay(date.getDate(), date.getMonth() + 1, year);
  let k = Math.floor((dayNumber - 2415021.076998695) / MONTH) + 1;
  let monthStart = newMoonDay(k);
  while (monthStart > dayNumber) monthStart = newMoonDay(--k);
  let a11 = month11(year);
  let b11 = a11;
  let lunarYear: number;
  if (a11 >= monthStart) {
    lunarYear = year;
    a11 = month11(year - 1);
  } else {
    lunarYear = year + 1;
    b11 = month11(year + 1);
  }
  const diff = Math.floor((monthStart - a11) / 29);
  let month = diff + 11;
  let leap = false;
  if (b11 - a11 > 365) {
    const offset = leapMonthOffset(a11);
    if (diff >= offset) {
      month = diff + 10;
      leap = diff === offset;
    }
  }
  if (month > 12) month -= 12;
  if (month >= 11 && diff < 4) lunarYear -= 1;
  return { day: dayNumber - monthStart + 1, month, year: lunarYear, leap };
}

/** The regular (not the leap) month; day 30 of a 29-day month becomes day 29. */
export function toSolar(day: number, month: number, year: number): Date {
  const [a11, b11] = month < 11 ? [month11(year - 1), month11(year)] : [month11(year), month11(year + 1)];
  const k = Math.floor(0.5 + (a11 - 2415021.076998695) / MONTH);
  let offset = month - 11;
  if (offset < 0) offset += 12;
  if (b11 - a11 > 365 && offset >= leapMonthOffset(a11)) offset += 1;
  const start = newMoonDay(k + offset);
  return fromJulianDay(start + Math.min(day, newMoonDay(k + offset + 1) - start) - 1);
}

const CAN = ["Giáp", "Ất", "Bính", "Đinh", "Mậu", "Kỷ", "Canh", "Tân", "Nhâm", "Quý"];
const CHI = ["Tý", "Sửu", "Dần", "Mão", "Thìn", "Tỵ", "Ngọ", "Mùi", "Thân", "Dậu", "Tuất", "Hợi"];
export const lunarYearName = (year: number) => `${CAN[(year + 6) % 10]} ${CHI[(year + 8) % 12]}`;

/** "15/8", with "nhuận" for a leap month. */
export const lunarText = ({ day, month, leap }: LunarDate) => `${day}/${month}${leap ? " nhuận" : ""}`;

/** What a calendar cell shows: the day, plus the month on the first day. */
export const lunarCell = (date: Date) => {
  const lunar = toLunar(date);
  return lunar.day === 1 ? lunarText(lunar) : String(lunar.day);
};
