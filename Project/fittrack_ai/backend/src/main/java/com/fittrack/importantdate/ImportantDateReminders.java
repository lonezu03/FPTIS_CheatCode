package com.fittrack.importantdate;

import com.fittrack.lunch.service.LunchNotificationService;
import com.fittrack.user.entity.User;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;

/** Morning reminders. A mark missed because the host was asleep is still sent up to two days later. */
@Slf4j
@Component
@RequiredArgsConstructor
public class ImportantDateReminders {
    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final LocalTime SEND_TIME = LocalTime.of(7, 0);
    private static final int CATCH_UP_DAYS = 2;

    private final ImportantDateRepository repository;
    private final LunchNotificationService notifications;
    private volatile LocalDate lastRun;

    @Scheduled(cron = "0 0 7 * * *", zone = "Asia/Ho_Chi_Minh")
    public void remind() {
        dispatch(LocalDate.now(ImportantDateService.ZONE));
    }

    /** Called by the external job: once per day and process, after the normal time. */
    public int remindIfMissed() {
        LocalDateTime now = LocalDateTime.now(ImportantDateService.ZONE);
        if (now.toLocalDate().equals(lastRun) || now.toLocalTime().isBefore(SEND_TIME.plusMinutes(5))) return 0;
        return dispatch(now.toLocalDate());
    }

    int dispatch(LocalDate today) {
        int sent = 0;
        for (ImportantDate item : repository.findAllWithReminder()) {
            if (!canUse(item.getUser())) continue;
            try {
                if (remind(item, today)) sent++;
            } catch (RuntimeException exception) {
                log.warn("Important date reminder failed for {} ({})", item.getId(), exception.getClass().getSimpleName());
            }
        }
        lastRun = today;
        return sent;
    }

    private boolean remind(ImportantDate item, LocalDate today) {
        LocalDate date = ImportantDateOccurrences.next(item, today);
        long daysLeft = ChronoUnit.DAYS.between(today, date);
        if (daysLeft < 0) return false;
        for (int mark : ImportantDateService.remindDays(item).reversed()) {
            if (mark < daysLeft) continue;
            // Smallest mark that has been reached; skip it when it is stale or older than the entry itself.
            boolean fresh = mark - daysLeft <= CATCH_UP_DAYS
                    && (mark == daysLeft || !item.getUpdatedAt().toLocalDate().isAfter(date.minusDays(mark)));
            return fresh && notifications.notifyUserOnce(item.getUser(), "IMPORTANT_DATE_REMINDER",
                    title(item, daysLeft), message(item, date), "IMPORTANT_DATE", item.getId(),
                    "IMPORTANT_DATE:" + item.getId() + ":" + date + ":" + mark);
        }
        return false;
    }

    private static String title(ImportantDate item, long daysLeft) {
        String when = daysLeft == 0 ? "Hôm nay" : daysLeft == 1 ? "Ngày mai" : "Còn " + daysLeft + " ngày";
        return when + ": " + (item.getTitle().length() > 150 ? item.getTitle().substring(0, 150) + "…" : item.getTitle());
    }

    private static String message(ImportantDate item, LocalDate date) {
        StringBuilder text = new StringBuilder(item.getKind() == ImportantDate.Kind.DOCUMENT ? "Hết hạn ngày " : "Ngày ")
                .append(date.format(DAY));
        if (item.getCalendar() == ImportantDate.CalendarType.LUNAR) {
            var lunar = LunarCalendar.toLunar(date);
            text.append(" (").append(lunar.day()).append('/').append(lunar.month()).append(lunar.leap() ? " nhuận" : "").append(" âm lịch)");
        }
        Integer years = ImportantDateOccurrences.years(item, date);
        if (years != null) text.append(item.getKind() == ImportantDate.Kind.BIRTHDAY ? ", tròn " + years + " tuổi" : ", năm thứ " + years);
        text.append('.');
        if (item.getNote() != null) text.append(' ').append(item.getNote());
        return text.toString();
    }

    private static boolean canUse(User user) {
        return "ADMIN".equalsIgnoreCase(user.getRole()) || Boolean.TRUE.equals(user.getScheduleEnabled());
    }
}
