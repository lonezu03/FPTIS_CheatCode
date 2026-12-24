import type { CalendarEntry } from "@/api/schedule.api";

type Timed = Pick<CalendarEntry, "sourceType" | "startAt" | "endAt">;

/** Every calendar value is a local "yyyy-MM-ddTHH:mm:ss" string, so text order is time order. */
const startDay = (entry: Timed) => entry.startAt.slice(0, 10);

/** True on the start day and, for events, on each later day the event is still running. */
export function occursOn(entry: Timed, day: string) {
  const start = startDay(entry);
  if (start === day) return true;
  return entry.sourceType === "EVENT" && start < day && Boolean(entry.endAt) && entry.endAt! > `${day}T00:00:00`;
}

/** Day heading in a list that begins at `from`: a running event is listed under the first visible day. */
export function listDay(entry: Timed, from: string) {
  const start = startDay(entry);
  return start < from ? from : start;
}

const clock = (value: string) => value.slice(11, 16);
const dayMonth = (value: string) => `${value.slice(8, 10)}/${value.slice(5, 7)}`;

/** "21:00 – 22:00", or with dates when the event ends on another day. */
export function spanLabel(entry: Timed) {
  if (!entry.endAt) return clock(entry.startAt);
  return startDay(entry) === entry.endAt.slice(0, 10)
    ? `${clock(entry.startAt)} – ${clock(entry.endAt)}`
    : `${clock(entry.startAt)} ${dayMonth(entry.startAt)} – ${clock(entry.endAt)} ${dayMonth(entry.endAt)}`;
}
