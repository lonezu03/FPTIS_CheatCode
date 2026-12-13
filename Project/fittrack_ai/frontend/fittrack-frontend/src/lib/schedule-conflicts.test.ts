import { describe, expect, it } from 'vitest';
import type { CalendarEntry } from '@/api/schedule.api';
import { findScheduleConflicts, scheduleConflictLabel } from './schedule-conflicts';

const entry = (overrides: Partial<CalendarEntry>): CalendarEntry => ({
  occurrenceId: 'event-1', sourceType: 'EVENT', sourceId: 'event-1', title: 'Mục lịch',
  description: null, category: 'PERSONAL', startAt: '2026-12-13T10:00:00', endAt: '2026-12-13T11:00:00',
  status: 'ACTIVE', recurring: false, ...overrides,
});

describe('findScheduleConflicts', () => {
  const start = '2026-12-13T10:30:00';
  const end = '2026-12-13T11:30:00';

  it('finds overlapping active events, open todos and planned workouts', () => {
    const entries = [
      entry({ sourceType: 'EVENT', title: 'Sự kiện' }),
      entry({ sourceType: 'TODO', sourceId: 'todo-1', status: 'OPEN', title: 'Todo' }),
      entry({ sourceType: 'TODO', sourceId: 'todo-2', status: 'IN_PROGRESS', title: 'Todo đang làm' }),
      entry({ sourceType: 'WORKOUT', sourceId: 'workout-1', status: 'PLANNED', title: 'Buổi tập' }),
    ];

    expect(findScheduleConflicts(entries, start, end, null).map((item) => item.title)).toEqual([
      'Sự kiện', 'Todo', 'Todo đang làm', 'Buổi tập',
    ]);
  });

  it('ignores the event being edited, disabled events and completed plan items', () => {
    const entries = [
      entry({ sourceId: 'editing-event' }),
      entry({ sourceId: 'disabled-event', status: 'DISABLED' }),
      entry({ sourceType: 'TODO', sourceId: 'done-todo', status: 'DONE' }),
      entry({ sourceType: 'WORKOUT', sourceId: 'done-workout', status: 'DONE' }),
    ];

    expect(findScheduleConflicts(entries, start, end, 'editing-event')).toEqual([]);
  });

  it('uses Vietnamese source labels for each conflict', () => {
    expect(scheduleConflictLabel(entry({ sourceType: 'TODO', title: 'Gửi báo cáo' }))).toBe('Việc cần làm: Gửi báo cáo');
    expect(scheduleConflictLabel(entry({ sourceType: 'WORKOUT', title: 'Tập chân' }))).toBe('Buổi tập: Tập chân');
  });
});
