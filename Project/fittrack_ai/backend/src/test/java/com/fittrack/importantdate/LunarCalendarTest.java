package com.fittrack.importantdate;

import com.fittrack.importantdate.LunarCalendar.LunarDate;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.*;

class LunarCalendarTest {

    /** Public Vietnamese dates; Tết 2007 and 1985 differ from the Chinese calendar. */
    @ParameterizedTest
    @CsvSource({
            "1985-01-21,1,1,1985", "2007-02-17,1,1,2007", "2023-01-22,1,1,2023", "2024-02-10,1,1,2024",
            "2025-01-29,1,1,2025", "2026-02-17,1,1,2026", "2027-02-06,1,1,2027",
            "2026-04-26,10,3,2026", "2026-09-25,15,8,2026"
    })
    void convertsKnownDaysBothWays(LocalDate solar, int day, int month, int year) {
        assertEquals(new LunarDate(day, month, year, false), LunarCalendar.toLunar(solar));
        assertEquals(solar, LunarCalendar.toSolar(day, month, year));
    }

    @Test
    void knowsLeapMonths() {
        assertEquals(new LunarDate(1, 2, 2023, true), LunarCalendar.toLunar(LocalDate.of(2023, 3, 22)));
        assertEquals(new LunarDate(1, 6, 2025, true), LunarCalendar.toLunar(LocalDate.of(2025, 7, 25)));
        assertEquals(LocalDate.of(2025, 6, 25), LunarCalendar.toSolar(1, 6, 2025));
    }

    @Test
    void everyDayOfTwoCenturiesFollowsTheOneBefore() {
        LunarDate previous = LunarCalendar.toLunar(LocalDate.of(1900, 12, 31));
        for (LocalDate date = LocalDate.of(1901, 1, 1); date.getYear() < 2100; date = date.plusDays(1)) {
            LunarDate current = LunarCalendar.toLunar(date);
            if (current.day() == 1) {
                assertTrue(previous.day() == 29 || previous.day() == 30, date.toString());
                boolean next = current.month() == previous.month() % 12 + 1 && !current.leap();
                assertTrue(next || current.leap() && current.month() == previous.month(), date.toString());
            } else {
                assertEquals(previous.day() + 1, current.day(), date.toString());
                assertEquals(previous.month(), current.month(), date.toString());
            }
            if (!current.leap()) assertEquals(date, LunarCalendar.toSolar(current.day(), current.month(), current.year()), date.toString());
            previous = current;
        }
    }
}
