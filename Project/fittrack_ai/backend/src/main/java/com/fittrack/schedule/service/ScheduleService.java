package com.fittrack.schedule.service;

import com.fittrack.common.exception.ResourceNotFoundException;
import com.fittrack.schedule.dto.ScheduleDtos.ScheduleRequest;
import com.fittrack.schedule.dto.ScheduleDtos.ScheduleResponse;
import com.fittrack.schedule.dto.ScheduleDtos.CalendarEntryResponse;
import com.fittrack.schedule.entity.ScheduleItem;
import com.fittrack.schedule.repository.ScheduleRepository;
import com.fittrack.user.entity.User;
import com.fittrack.todo.entity.Todo;
import com.fittrack.todo.repository.TodoRepository;
import com.fittrack.lunch.service.LunchNotificationService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class ScheduleService {
    private static final ZoneId BUSINESS_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    /** A reminder that could not go out in time is still useful only shortly after the start. */
    private static final Duration LATE_REMINDER = Duration.ofHours(1);

    private static final java.time.format.DateTimeFormatter REMINDER_TIME =
            java.time.format.DateTimeFormatter.ofPattern("HH:mm");
    private static final java.time.format.DateTimeFormatter REMINDER_DAY =
            java.time.format.DateTimeFormatter.ofPattern("HH:mm 'ngày' dd/MM");

    private final ScheduleRepository repository;
    private final TodoRepository todoRepository;
    private final LunchNotificationService notificationService;
    private final com.fittrack.workoutplan.service.TrainingProgramService trainingPrograms;

    @Value("${app.scheduler.internal-enabled:true}")
    private boolean internalSchedulerEnabled;

    @Transactional(readOnly = true)
    public ScheduleResponse getOne(User user, String id) {
        return toResponse(repository.findByIdAndUser(id, user)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy lịch")));
    }

    @Transactional(readOnly = true)
    public List<ScheduleResponse> getMine(User user) {
        return repository.findByUserOrderByStartAtAsc(user).stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ScheduleResponse> getMine(User user, LocalDateTime from, LocalDateTime to) {
        if (from == null || to == null || !from.isBefore(to)
                || Duration.between(from, to).toDays() > 370) {
            throw new IllegalArgumentException("Khoảng thời gian lịch không hợp lệ hoặc vượt quá 370 ngày");
        }
        return repository.findCalendarCandidates(user, from, to, ScheduleItem.RepeatRule.NONE).stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<CalendarEntryResponse> getCalendar(User user, LocalDateTime from, LocalDateTime to) {
        if (from == null || to == null || !from.isBefore(to)) {
            throw new IllegalArgumentException("Khoảng thời gian lịch không hợp lệ");
        }
        if (Duration.between(from, to).toDays() > 370) {
            throw new IllegalArgumentException("Mỗi lần chỉ xem tối đa 370 ngày");
        }
        List<CalendarEntryResponse> result = new ArrayList<>();
        if (Boolean.TRUE.equals(user.getTodoEnabled()) || "ADMIN".equalsIgnoreCase(user.getRole())) {
            LocalDate today = LocalDate.now(BUSINESS_ZONE);
            for (Todo todo : todoRepository.findCalendarCandidates(
                    user, from, to, from.toLocalDate().atStartOfDay(),
                    !from.toLocalDate().isAfter(today),
                    List.of(Todo.TodoStatus.OPEN, Todo.TodoStatus.IN_PROGRESS), Todo.TodoStatus.DONE)) {
                addTodoOccurrences(todo, from, to, today, result);
            }
        }
        for (ScheduleItem item : repository.findCalendarCandidates(user, from, to, ScheduleItem.RepeatRule.NONE)) {
            expandEvent(item, from, to, result);
        }
        result.addAll(trainingPrograms.calendar(user, from, to));
        return result.stream().sorted(Comparator.comparing(CalendarEntryResponse::startAt)
                .thenComparing(CalendarEntryResponse::title)).toList();
    }

    private void addTodoOccurrences(Todo todo, LocalDateTime from, LocalDateTime to, LocalDate today,
                                    List<CalendarEntryResponse> target) {
        LocalDateTime anchor = todo.getStartAt() != null ? todo.getStartAt() : todo.getDueAt();
        if (anchor == null) return;

        LocalDate firstDate = anchor.toLocalDate();
        LocalDate lastDate = firstDate;
        if (todo.getStatus() == Todo.TodoStatus.OPEN || todo.getStatus() == Todo.TodoStatus.IN_PROGRESS) {
            if (today.isAfter(lastDate)) lastDate = today;
        } else if (todo.getStatus() == Todo.TodoStatus.DONE && todo.getCompletedAt() != null
                && todo.getCompletedAt().toLocalDate().isAfter(lastDate)) {
            lastDate = todo.getCompletedAt().toLocalDate();
        }

        LocalDate cursor = firstDate.isBefore(from.toLocalDate()) ? from.toLocalDate() : firstDate;
        LocalDate windowEnd = lastDate.isAfter(to.toLocalDate()) ? to.toLocalDate() : lastDate;
        LocalDateTime originalEnd = todoEnd(todo, anchor);
        Duration duration = originalEnd == null ? null : Duration.between(anchor, originalEnd);

        while (!cursor.isAfter(windowEnd)) {
            LocalDateTime occurrenceStart = LocalDateTime.of(cursor, anchor.toLocalTime());
            if (!occurrenceStart.isBefore(from) && occurrenceStart.isBefore(to)) {
                LocalDateTime occurrenceEnd = duration == null ? null : occurrenceStart.plus(duration);
                target.add(new CalendarEntryResponse(
                        "TODO:" + todo.getId() + ":" + cursor, "TODO", todo.getId(), todo.getTitle(),
                        todo.getDescription(), todo.getCategory().name(), occurrenceStart, occurrenceEnd,
                        todo.getStatus().name(), todo.getRecurrenceRule() != Todo.RecurrenceRule.NONE,
                        anchor, cursor.isAfter(firstDate)
                ));
            }
            cursor = cursor.plusDays(1);
        }
    }

    private LocalDateTime todoEnd(Todo todo, LocalDateTime start) {
        if (todo.getDueAt() != null && todo.getDueAt().isAfter(start)) return todo.getDueAt();
        return todo.getEstimatedMinutes() == null ? null : start.plusMinutes(todo.getEstimatedMinutes());
    }

    @Scheduled(cron = "20 * * * * *", zone = "Asia/Ho_Chi_Minh")
    @Transactional
    public void dispatchDueReminders() {
        if (internalSchedulerEnabled) dispatchDueRemindersNow();
    }

    @Transactional
    public int dispatchDueRemindersNow() {
        var dispatched = new java.util.concurrent.atomic.AtomicInteger();
        LocalDateTime now = LocalDateTime.now(java.time.ZoneId.of("Asia/Ho_Chi_Minh"));
        for (ScheduleItem item : repository.findReminderCandidates(
                now.minusDays(1), now.plusDays(8), ScheduleItem.RepeatRule.NONE)) {
            List<CalendarEntryResponse> occurrences = new ArrayList<>();
            expandEvent(item, now.minusDays(1), now.plusDays(8), occurrences);
            occurrences.stream()
                    .filter(entry -> !entry.startAt().minusMinutes(item.getReminderMinutes()).isAfter(now))
                    .filter(entry -> entry.startAt().isAfter(now.minus(LATE_REMINDER)))
                    .filter(entry -> item.getLastRemindedAt() == null
                            || item.getLastRemindedAt().isBefore(entry.startAt().minusMinutes(item.getReminderMinutes())))
                    .findFirst()
                    .ifPresent(entry -> {
                        boolean created = notificationService.notifyUserOnce(
                                item.getUser(), "SCHEDULE_REMINDER",
                                (entry.startAt().isBefore(now) ? "Đã đến giờ: " : "Sắp đến lịch: ") + item.getTitle(),
                                "Bắt đầu lúc " + entry.startAt().format(
                                        entry.startAt().toLocalDate().equals(now.toLocalDate()) ? REMINDER_TIME : REMINDER_DAY), "SCHEDULE", item.getId(),
                                "schedule-reminder:" + item.getId() + ":" + entry.startAt()
                        );
                        item.setLastRemindedAt(now);
                        if (created) dispatched.incrementAndGet();
                    });
        }
        return dispatched.get();
    }

    @Transactional
    public ScheduleResponse create(User user, ScheduleRequest request) {
        ScheduleItem item = new ScheduleItem();
        item.setUser(user);
        apply(item, request);
        return toResponse(repository.save(item));
    }

    @Transactional
    public ScheduleResponse update(User user, String id, ScheduleRequest request) {
        ScheduleItem item = repository.findByIdAndUser(id, user)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy lịch"));
        apply(item, request);
        return toResponse(repository.save(item));
    }

    @Transactional
    public void delete(User user, String id) {
        ScheduleItem item = repository.findByIdAndUser(id, user)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy lịch"));
        repository.delete(item);
    }

    private void apply(ScheduleItem item, ScheduleRequest request) {
        item.setTitle(request.title().trim());
        item.setDescription(request.description() == null ? null : request.description().trim());
        item.setCategory(request.category() == null ? ScheduleItem.ScheduleCategory.PERSONAL : request.category());
        item.setStartAt(request.startAt());
        item.setEndAt(request.endAt());
        item.setRepeatRule(request.repeatRule() == null ? ScheduleItem.RepeatRule.NONE : request.repeatRule());
        item.setRepeatInterval(request.repeatInterval() == null ? 1 : request.repeatInterval());
        item.setRepeatEndAt(request.repeatEndAt());
        item.setDaysOfWeek(request.daysOfWeek() == null ? null : request.daysOfWeek().trim());
        item.setReminderMinutes(request.reminderMinutes() == null ? 10 : request.reminderMinutes());
        item.setReminderEnabled(request.reminderEnabled() == null || request.reminderEnabled());
        item.setEnabled(request.enabled() == null || request.enabled());
        if (item.getEndAt() != null && !item.getEndAt().isAfter(item.getStartAt())) {
            throw new IllegalArgumentException("Thời gian kết thúc phải sau thời gian bắt đầu");
        }
        if (item.getRepeatEndAt() != null && item.getRepeatEndAt().isBefore(item.getStartAt())) {
            throw new IllegalArgumentException("Ngày kết thúc lặp phải sau ngày bắt đầu");
        }
        if (item.getRepeatRule() == ScheduleItem.RepeatRule.NONE) {
            item.setRepeatInterval(1);
            item.setRepeatEndAt(null);
            item.setDaysOfWeek(null);
        }
    }

    private ScheduleResponse toResponse(ScheduleItem item) {
        return new ScheduleResponse(
                item.getId(), item.getTitle(), item.getDescription(), item.getCategory(), item.getStartAt(),
                item.getEndAt(), item.getRepeatRule(), item.getRepeatInterval(), item.getRepeatEndAt(),
                item.getDaysOfWeek(), item.getReminderMinutes(),
                Boolean.TRUE.equals(item.getReminderEnabled()), Boolean.TRUE.equals(item.getEnabled()),
                item.getLastRemindedAt(), item.getCreatedAt()
        );
    }

    private void expandEvent(ScheduleItem item, LocalDateTime from, LocalDateTime to,
                             List<CalendarEntryResponse> target) {
        if (item.getRepeatRule() == ScheduleItem.RepeatRule.NONE) {
            addEventOccurrence(item, item.getStartAt(), from, to, target);
            return;
        }
        LocalDateTime effectiveEnd = item.getRepeatEndAt() == null || item.getRepeatEndAt().isAfter(to)
                ? to : item.getRepeatEndAt().plusNanos(1);
        // An occurrence that began before the window still counts while it is running.
        LocalDateTime scanFrom = item.getEndAt() == null
                ? from : from.minus(Duration.between(item.getStartAt(), item.getEndAt()));
        int interval = item.getRepeatInterval() == null ? 1 : item.getRepeatInterval();
        if (item.getRepeatRule() == ScheduleItem.RepeatRule.WEEKLY && !parseDays(item.getDaysOfWeek()).isEmpty()) {
            Set<DayOfWeek> days = parseDays(item.getDaysOfWeek());
            LocalDate date = item.getStartAt().toLocalDate().isBefore(scanFrom.toLocalDate())
                    ? scanFrom.toLocalDate() : item.getStartAt().toLocalDate();
            LocalDate lastDate = effectiveEnd.toLocalDate();
            // "Every 2 weeks on Mon, Wed" counts calendar weeks, not blocks of 7 days from the first event.
            LocalDate firstWeek = item.getStartAt().toLocalDate().with(DayOfWeek.MONDAY);
            while (!date.isAfter(lastDate)) {
                long weeks = ChronoUnit.WEEKS.between(firstWeek, date);
                if (weeks >= 0 && weeks % interval == 0 && days.contains(date.getDayOfWeek())) {
                    LocalDateTime occurrence = LocalDateTime.of(date, item.getStartAt().toLocalTime());
                    if (occurrence.isBefore(effectiveEnd)) addEventOccurrence(item, occurrence, from, to, target);
                }
                date = date.plusDays(1);
            }
            return;
        }
        ChronoUnit unit = switch (item.getRepeatRule()) {
            case WEEKLY -> ChronoUnit.WEEKS;
            case MONTHLY -> ChronoUnit.MONTHS;
            case YEARLY -> ChronoUnit.YEARS;
            default -> ChronoUnit.DAYS;
        };
        // Always counted from the first event, so the 31st comes back after a shorter month.
        long period = item.getStartAt().isBefore(scanFrom) ? unit.between(item.getStartAt(), scanFrom) / interval : 0;
        LocalDateTime occurrence = item.getStartAt().plus(period * interval, unit);
        while (occurrence.isBefore(effectiveEnd)) {
            addEventOccurrence(item, occurrence, from, to, target);
            occurrence = item.getStartAt().plus(++period * interval, unit);
        }
    }

    private void addEventOccurrence(ScheduleItem item, LocalDateTime occurrence, LocalDateTime from,
                                    LocalDateTime to, List<CalendarEntryResponse> target) {
        Duration duration = item.getEndAt() == null ? null : Duration.between(item.getStartAt(), item.getEndAt());
        boolean over = occurrence.isBefore(from) && (duration == null || !occurrence.plus(duration).isAfter(from));
        if (over || occurrence.isBefore(item.getStartAt()) || !occurrence.isBefore(to)) return;
        target.add(new CalendarEntryResponse(
                "EVENT:" + item.getId() + ":" + occurrence, "EVENT", item.getId(), item.getTitle(),
                item.getDescription(), item.getCategory().name(), occurrence,
                duration == null ? null : occurrence.plus(duration), item.getEnabled() ? "ACTIVE" : "DISABLED",
                item.getRepeatRule() != ScheduleItem.RepeatRule.NONE
        ));
    }

    private Set<DayOfWeek> parseDays(String value) {
        if (value == null || value.isBlank()) return Set.of();
        Set<DayOfWeek> result = new HashSet<>();
        for (String raw : value.split(",")) {
            try { result.add(DayOfWeek.valueOf(raw.trim().toUpperCase(Locale.ROOT))); }
            catch (IllegalArgumentException ignored) { /* An unknown day is simply never matched. */ }
        }
        return result;
    }
}
