/** Dates and times as the server sees them, whatever the time zone of the device. */
const dateFormat = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" });
const timeFormat = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit" });

export const vietnamToday = () => dateFormat.format(new Date());
export const vietnamTime = () => timeFormat.format(new Date());

/** Moves a "yyyy-MM-dd" date by whole days. */
export function shiftDay(date: string, days: number) {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}
