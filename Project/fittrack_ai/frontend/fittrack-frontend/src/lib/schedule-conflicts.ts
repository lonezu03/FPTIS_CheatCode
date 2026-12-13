import type { CalendarEntry } from '@/api/schedule.api';

export function findScheduleConflicts(
  entries: CalendarEntry[],
  startAt: string,
  endAt: string | null,
  editingId: string | null,
): CalendarEntry[] {
  const start = new Date(startAt).getTime();
  const end = new Date(endAt || startAt).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return [];

  return entries.filter((item) => {
    if (item.sourceType === 'EVENT' && (item.sourceId === editingId || item.status === 'DISABLED')) return false;
    if (item.sourceType === 'TODO' && item.status !== 'OPEN' && item.status !== 'IN_PROGRESS') return false;
    if (item.sourceType === 'WORKOUT' && item.status !== 'PLANNED') return false;

    const itemStart = new Date(item.startAt).getTime();
    const itemEnd = new Date(item.endAt || item.startAt).getTime();
    return Number.isFinite(itemStart) && Number.isFinite(itemEnd) && itemStart < end && itemEnd > start;
  });
}

export function scheduleConflictLabel(entry: CalendarEntry): string {
  const source = entry.sourceType === 'TODO' ? 'Việc cần làm' : entry.sourceType === 'WORKOUT' ? 'Buổi tập' : 'Sự kiện';
  return source + ': ' + entry.title;
}
