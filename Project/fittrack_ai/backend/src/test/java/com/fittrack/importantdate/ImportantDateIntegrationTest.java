package com.fittrack.importantdate;

import com.fittrack.FittrackBackendApplication;
import com.fittrack.common.exception.ResourceNotFoundException;
import com.fittrack.importantdate.ImportantDate.*;
import com.fittrack.importantdate.ImportantDateDtos.*;
import com.fittrack.lunch.repository.LunchNotificationRepository;
import com.fittrack.user.entity.User;
import com.fittrack.user.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(classes = FittrackBackendApplication.class)
@ActiveProfiles("test")
class ImportantDateIntegrationTest {
    @Autowired ImportantDateService service;
    @Autowired ImportantDateReminders reminders;
    @Autowired ImportantDateRepository repository;
    @Autowired UserRepository users;
    @Autowired LunchNotificationRepository notifications;

    private User user() {
        return users.save(User.builder().email("dates-" + UUID.randomUUID() + "@example.com")
                .password("encoded").fullName("Ngày").role("USER").scheduleEnabled(true).build());
    }

    private static ImportantDateRequest request(String title, Kind kind, CalendarType calendar, Repeat repeat,
                                                int day, Integer month, Integer year, List<Integer> remind) {
        return new ImportantDateRequest(title, kind, calendar, repeat, day, month, year, remind, null);
    }

    private static ImportantDate date(CalendarType calendar, Repeat repeat, int day, Integer month, Integer year) {
        return ImportantDate.builder().title("x").kind(Kind.OTHER).calendar(calendar).repeatRule(repeat)
                .dayOfMonth(day).monthOfYear(month).yearValue(year).remindDays("").build();
    }

    @Test
    void findsTheNextOccurrenceInBothCalendars() {
        var birthday = date(CalendarType.SOLAR, Repeat.YEARLY, 29, 2, 2000);
        assertEquals(LocalDate.of(2027, 2, 28), ImportantDateOccurrences.next(birthday, LocalDate.of(2026, 3, 1)));
        assertEquals(LocalDate.of(2028, 2, 29), ImportantDateOccurrences.next(birthday, LocalDate.of(2027, 3, 1)));
        assertEquals(27, ImportantDateOccurrences.years(birthday, LocalDate.of(2027, 2, 28)));

        var memorial = date(CalendarType.LUNAR, Repeat.YEARLY, 10, 3, 2020);
        assertEquals(LocalDate.of(2026, 4, 26), ImportantDateOccurrences.next(memorial, LocalDate.of(2026, 1, 5)));
        assertEquals(LocalDate.of(2026, 4, 26), ImportantDateOccurrences.next(memorial, LocalDate.of(2026, 4, 26)));
        assertEquals(6, ImportantDateOccurrences.years(memorial, LocalDate.of(2026, 4, 26)));
        // 23/12 âm of the old lunar year falls in the new solar year.
        var kitchenGods = date(CalendarType.LUNAR, Repeat.YEARLY, 23, 12, null);
        assertEquals(LocalDate.of(2026, 2, 10), ImportantDateOccurrences.next(kitchenGods, LocalDate.of(2026, 1, 5)));

        var fullMoon = date(CalendarType.LUNAR, Repeat.MONTHLY, 15, null, null);
        var days = ImportantDateOccurrences.between(fullMoon, LocalDate.of(2025, 6, 1), LocalDate.of(2025, 9, 30));
        assertEquals(4, days.size(), "the leap sixth month has its own full moon");
        days.forEach(day -> assertEquals(15, LunarCalendar.toLunar(day).day()));

        var monthEnd = date(CalendarType.SOLAR, Repeat.MONTHLY, 31, null, null);
        assertEquals(LocalDate.of(2026, 2, 28), ImportantDateOccurrences.next(monthEnd, LocalDate.of(2026, 2, 1)));
    }

    @Test
    void keepsEachUsersDatesPrivateAndValidatesThem() {
        User owner = user();
        User other = user();
        var saved = service.create(owner, request(" Sinh nhật mẹ ", Kind.BIRTHDAY, CalendarType.LUNAR, Repeat.YEARLY, 5, 5, 1970, List.of(1, 7, 1)));
        assertEquals("Sinh nhật mẹ", saved.title());
        assertEquals(List.of(7, 1), saved.remindDays());
        assertTrue(service.list(other).isEmpty());
        assertThrows(ResourceNotFoundException.class, () -> service.delete(other, saved.id()));
        assertThrows(ResourceNotFoundException.class, () -> service.update(other, saved.id(),
                request("x", Kind.OTHER, CalendarType.SOLAR, Repeat.YEARLY, 1, 1, null, List.of())));

        assertThrows(IllegalArgumentException.class, () -> service.create(owner, request("x", Kind.OTHER, CalendarType.SOLAR, Repeat.YEARLY, 31, 4, null, null)));
        assertThrows(IllegalArgumentException.class, () -> service.create(owner, request("x", Kind.OTHER, CalendarType.LUNAR, Repeat.YEARLY, 31, 4, null, null)));
        assertThrows(IllegalArgumentException.class, () -> service.create(owner, request("x", Kind.DOCUMENT, CalendarType.SOLAR, Repeat.NONE, 1, 4, null, null)));
        assertThrows(IllegalArgumentException.class, () -> service.occurrences(owner, LocalDate.of(2026, 1, 1), LocalDate.of(2028, 1, 1)));

        service.delete(owner, saved.id());
        assertTrue(service.list(owner).isEmpty());
    }

    @Test
    void remindsOncePerMarkAndCatchesUpAfterASleepingHost() {
        User owner = user();
        LocalDate today = LocalDate.now(ImportantDateService.ZONE);
        LocalDate expiry = today.plusDays(40);
        var saved = service.create(owner, request("Đăng kiểm xe", Kind.DOCUMENT, CalendarType.SOLAR, Repeat.NONE,
                expiry.getDayOfMonth(), expiry.getMonthValue(), expiry.getYear(), List.of(30, 7, 0)));

        reminders.dispatch(expiry.minusDays(31));
        assertEquals(0, count(saved.id(), expiry));
        reminders.dispatch(expiry.minusDays(30));
        reminders.dispatch(expiry.minusDays(29));
        assertEquals(1, count(saved.id(), expiry));
        reminders.dispatch(expiry.minusDays(6));
        assertEquals(2, count(saved.id(), expiry), "a day late still reminds");
        reminders.dispatch(expiry.minusDays(3));
        assertEquals(2, count(saved.id(), expiry));

        User stored = users.findById(owner.getId()).orElseThrow();
        stored.setScheduleEnabled(false);
        users.save(stored);
        reminders.dispatch(expiry);
        assertEquals(2, count(saved.id(), expiry), "no reminder without the schedule permission");
    }

    private long count(String id, LocalDate date) {
        return List.of(30, 7, 0).stream()
                .filter(mark -> notifications.existsByDeduplicationKey("IMPORTANT_DATE:" + id + ":" + date + ":" + mark)).count();
    }
}
