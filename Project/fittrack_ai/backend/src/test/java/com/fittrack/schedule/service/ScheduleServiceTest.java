package com.fittrack.schedule.service;

import com.fittrack.lunch.service.LunchNotificationService;
import com.fittrack.schedule.entity.ScheduleItem;
import com.fittrack.schedule.repository.ScheduleRepository;
import com.fittrack.todo.entity.Todo;
import com.fittrack.todo.repository.TodoRepository;
import com.fittrack.user.entity.User;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;
import static org.mockito.ArgumentMatchers.eq;

@ExtendWith(MockitoExtension.class)
class ScheduleServiceTest {
    private static final ZoneId BUSINESS_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    @Mock
    private ScheduleRepository scheduleRepository;
    @Mock
    private TodoRepository todoRepository;
    @Mock
    private LunchNotificationService notificationService;
    @Mock private com.fittrack.workoutplan.service.TrainingProgramService trainingPrograms;
    @InjectMocks
    private ScheduleService service;

    @Test
    void deepLinkReadRejectsUnknownOrOtherOwnersEvent() {
        User owner = new User();
        when(scheduleRepository.findByIdAndUser("other-event", owner)).thenReturn(java.util.Optional.empty());
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> service.getOne(owner, "other-event"))
                .isInstanceOf(com.fittrack.common.exception.ResourceNotFoundException.class);
    }

    @Test
    void calendarCombinesTimedTodosAndExpandedEventsWithoutDuplicatingTodoAsSchedule() {
        User user = new User();
        user.setTodoEnabled(true);
        Todo todo = Todo.builder().id("todo-1").user(user).title("Viết báo cáo")
                .status(Todo.TodoStatus.OPEN).priority(Todo.TodoPriority.HIGH).category(Todo.TodoCategory.WORK)
                .recurrenceRule(Todo.RecurrenceRule.NONE).recurrenceInterval(1)
                .startAt(LocalDateTime.of(2026, 9, 2, 10, 0)).estimatedMinutes(60)
                .reminderEnabled(false).subtasks(List.of()).build();
        ScheduleItem event = ScheduleItem.builder().id("event-1").user(user).title("Học tiếng Nhật")
                .category(ScheduleItem.ScheduleCategory.STUDY)
                .startAt(LocalDateTime.of(2026, 9, 1, 21, 0))
                .endAt(LocalDateTime.of(2026, 9, 1, 21, 30))
                .repeatRule(ScheduleItem.RepeatRule.DAILY).repeatInterval(1)
                .reminderMinutes(10).reminderEnabled(true).enabled(true).build();
        when(todoRepository.findCalendarCandidates(eq(user), org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.any(), org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.anyBoolean(), org.mockito.ArgumentMatchers.anyList(),
                eq(Todo.TodoStatus.DONE))).thenReturn(List.of(todo));
        when(scheduleRepository.findCalendarCandidates(eq(user), org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.any(), eq(ScheduleItem.RepeatRule.NONE))).thenReturn(List.of(event));

        var result = service.getCalendar(user,
                LocalDateTime.of(2026, 9, 1, 0, 0),
                LocalDateTime.of(2026, 9, 4, 0, 0));

        assertThat(result).hasSize(5);
        assertThat(result).filteredOn(entry -> entry.sourceType().equals("TODO"))
                .hasSize(2).allSatisfy(entry -> assertThat(entry.sourceId()).isEqualTo("todo-1"));
        assertThat(result).filteredOn(entry -> entry.sourceType().equals("EVENT")).hasSize(3);
    }

    @Test
    void unfinishedTodoCarriesIntoEachDayThroughTodayWithoutChangingItsStoredDate() {
        User user = new User();
        user.setTodoEnabled(true);
        LocalDate today = LocalDate.now(BUSINESS_ZONE);
        LocalDateTime originalStart = today.minusDays(2).atTime(9, 15);
        Todo todo = Todo.builder().id("todo-overdue").user(user).title("Hoàn thành báo cáo")
                .status(Todo.TodoStatus.OPEN).priority(Todo.TodoPriority.HIGH).category(Todo.TodoCategory.WORK)
                .recurrenceRule(Todo.RecurrenceRule.NONE).recurrenceInterval(1)
                .startAt(originalStart).estimatedMinutes(45)
                .reminderEnabled(false).subtasks(List.of()).build();
        when(todoRepository.findCalendarCandidates(eq(user), org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.any(), org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.anyBoolean(), org.mockito.ArgumentMatchers.anyList(),
                eq(Todo.TodoStatus.DONE))).thenReturn(List.of(todo));

        var result = service.getCalendar(user, today.minusDays(2).atStartOfDay(), today.plusDays(1).atStartOfDay());

        assertThat(result).hasSize(3);
        assertThat(result).allSatisfy(entry -> {
            assertThat(entry.sourceType()).isEqualTo("TODO");
            assertThat(entry.status()).isEqualTo("OPEN");
            assertThat(entry.startAt().toLocalTime()).isEqualTo(originalStart.toLocalTime());
        });
        assertThat(result.getLast().startAt().toLocalDate()).isEqualTo(today);
        assertThat(todo.getStartAt()).isEqualTo(originalStart);
    }

    @Test
    void completedOverdueTodoHasFinalCrossableOccurrenceOnCompletionDayAndStopsThere() {
        User user = new User();
        user.setTodoEnabled(true);
        LocalDate today = LocalDate.now(BUSINESS_ZONE);
        Todo todo = Todo.builder().id("todo-done").user(user).title("Gửi hồ sơ")
                .status(Todo.TodoStatus.DONE).priority(Todo.TodoPriority.MEDIUM)
                .category(Todo.TodoCategory.PERSONAL).recurrenceRule(Todo.RecurrenceRule.NONE)
                .recurrenceInterval(1).dueAt(today.minusDays(2).atTime(17, 0))
                .completedAt(today.atTime(10, 30)).reminderEnabled(false).subtasks(List.of()).build();
        when(todoRepository.findCalendarCandidates(eq(user), org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.any(), org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.anyBoolean(), org.mockito.ArgumentMatchers.anyList(),
                eq(Todo.TodoStatus.DONE))).thenReturn(List.of(todo));

        var result = service.getCalendar(user, today.minusDays(2).atStartOfDay(), today.plusDays(2).atStartOfDay());

        assertThat(result).hasSize(3);
        assertThat(result).allSatisfy(entry -> assertThat(entry.status()).isEqualTo("DONE"));
        assertThat(result.getLast().startAt().toLocalDate()).isEqualTo(today);
        assertThat(result).noneMatch(entry -> entry.startAt().toLocalDate().isAfter(today));
    }

    @Test
    void monthlyEventOnThe31stComesBackAfterShorterMonths() {
        var result = expand(ScheduleItem.builder().startAt(LocalDateTime.of(2026, 1, 31, 8, 0))
                .repeatRule(ScheduleItem.RepeatRule.MONTHLY), LocalDate.of(2026, 1, 1), LocalDate.of(2026, 6, 1));
        assertThat(result).containsExactly(LocalDate.of(2026, 1, 31), LocalDate.of(2026, 2, 28),
                LocalDate.of(2026, 3, 31), LocalDate.of(2026, 4, 30), LocalDate.of(2026, 5, 31));
    }

    @Test
    void everyTwoWeeksCountsCalendarWeeksAndStopsAtTheEndTime() {
        // Wednesday 2/9: its Monday is in the week of 31/8, so the next Monday belongs to a skipped week.
        var result = expand(ScheduleItem.builder().startAt(LocalDateTime.of(2026, 9, 2, 8, 0))
                .repeatRule(ScheduleItem.RepeatRule.WEEKLY).repeatInterval(2).daysOfWeek("MONDAY,WEDNESDAY")
                .repeatEndAt(LocalDateTime.of(2026, 9, 30, 7, 0)), LocalDate.of(2026, 9, 1), LocalDate.of(2026, 11, 1));
        assertThat(result).containsExactly(LocalDate.of(2026, 9, 2), LocalDate.of(2026, 9, 14),
                LocalDate.of(2026, 9, 16), LocalDate.of(2026, 9, 28));
    }

    @Test
    void overnightEventIsStillShownWhileItIsRunningTheNextDay() {
        var once = expand(ScheduleItem.builder().startAt(LocalDateTime.of(2026, 9, 1, 22, 0))
                .endAt(LocalDateTime.of(2026, 9, 2, 6, 0))
                .repeatRule(ScheduleItem.RepeatRule.NONE), LocalDate.of(2026, 9, 2), LocalDate.of(2026, 9, 3));
        assertThat(once).containsExactly(LocalDate.of(2026, 9, 1));
        var weekly = expand(ScheduleItem.builder().startAt(LocalDateTime.of(2026, 9, 1, 22, 0))
                .endAt(LocalDateTime.of(2026, 9, 2, 6, 0)).repeatRule(ScheduleItem.RepeatRule.WEEKLY)
                .repeatInterval(1).daysOfWeek("TUESDAY"), LocalDate.of(2026, 9, 9), LocalDate.of(2026, 9, 10));
        assertThat(weekly).containsExactly(LocalDate.of(2026, 9, 8));
        var daily = expand(ScheduleItem.builder().startAt(LocalDateTime.of(2026, 9, 1, 22, 0))
                .endAt(LocalDateTime.of(2026, 9, 2, 0, 0))
                .repeatRule(ScheduleItem.RepeatRule.DAILY), LocalDate.of(2026, 9, 2), LocalDate.of(2026, 9, 3));
        assertThat(daily).as("ends exactly at midnight").containsExactly(LocalDate.of(2026, 9, 2));
    }

    @Test
    void doesNotAnnounceAnEventThatStartedHoursAgo() {
        LocalDateTime now = LocalDateTime.now(BUSINESS_ZONE);
        ScheduleItem stale = reminder("stale", now.minusHours(5));
        ScheduleItem late = reminder("late", now.minusMinutes(5));
        ScheduleItem soon = reminder("soon", now.plusMinutes(5));
        when(scheduleRepository.findReminderCandidates(org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.any(), eq(ScheduleItem.RepeatRule.NONE)))
                .thenReturn(List.of(stale, late, soon));

        service.dispatchDueRemindersNow();

        var titles = org.mockito.ArgumentCaptor.forClass(String.class);
        org.mockito.Mockito.verify(notificationService, org.mockito.Mockito.times(2)).notifyUserOnce(
                org.mockito.ArgumentMatchers.any(), eq("SCHEDULE_REMINDER"), titles.capture(),
                org.mockito.ArgumentMatchers.anyString(), eq("SCHEDULE"), org.mockito.ArgumentMatchers.anyString(),
                org.mockito.ArgumentMatchers.anyString());
        assertThat(titles.getAllValues()).containsExactly("Đã đến giờ: late", "Sắp đến lịch: soon");
    }

    private static ScheduleItem reminder(String title, LocalDateTime start) {
        return ScheduleItem.builder().id(title).user(new User()).title(title)
                .category(ScheduleItem.ScheduleCategory.PERSONAL).startAt(start)
                .repeatRule(ScheduleItem.RepeatRule.NONE).reminderMinutes(10).reminderEnabled(true).enabled(true).build();
    }

    private List<LocalDate> expand(ScheduleItem.ScheduleItemBuilder event, LocalDate from, LocalDate to) {
        User user = new User();
        user.setTodoEnabled(false);
        when(scheduleRepository.findCalendarCandidates(eq(user), org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.any(), eq(ScheduleItem.RepeatRule.NONE)))
                .thenReturn(List.of(event.id("event").user(user).title("Lịch")
                        .category(ScheduleItem.ScheduleCategory.WORK).enabled(true).build()));
        return service.getCalendar(user, from.atStartOfDay(), to.atStartOfDay()).stream()
                .map(entry -> entry.startAt().toLocalDate()).toList();
    }

    @Test
    void calendarExpandsOldDailyEventOnlyInsideRequestedWindow() {
        User user = new User();
        user.setTodoEnabled(false);
        ScheduleItem event = ScheduleItem.builder().id("old-event").user(user).title("Tập gym")
                .category(ScheduleItem.ScheduleCategory.HEALTH)
                .startAt(LocalDateTime.of(2020, 1, 1, 7, 0))
                .repeatRule(ScheduleItem.RepeatRule.DAILY).repeatInterval(2)
                .enabled(true).build();
        when(scheduleRepository.findCalendarCandidates(eq(user), org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.any(), eq(ScheduleItem.RepeatRule.NONE))).thenReturn(List.of(event));

        var result = service.getCalendar(user,
                LocalDateTime.of(2026, 10, 5, 0, 0),
                LocalDateTime.of(2026, 10, 8, 0, 0));

        assertThat(result).extracting(entry -> entry.startAt().toLocalDate())
                .containsExactly(LocalDate.of(2026, 10, 6));
    }
}
