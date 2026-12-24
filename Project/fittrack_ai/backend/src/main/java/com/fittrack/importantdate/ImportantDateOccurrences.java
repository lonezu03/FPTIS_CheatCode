package com.fittrack.importantdate;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;

/** Turns a stored day into real calendar days. */
final class ImportantDateOccurrences {
    private ImportantDateOccurrences() {
    }

    /** The first occurrence on or after {@code from}; a one-time date is returned even when it has passed. */
    static LocalDate next(ImportantDate item, LocalDate from) {
        return switch (item.getRepeatRule()) {
            case NONE -> yearly(item, item.getYearValue());
            case YEARLY -> {
                int year = calendarYear(item, from);
                LocalDate date = yearly(item, year);
                yield date.isBefore(from) ? yearly(item, year + 1) : date;
            }
            case MONTHLY -> monthly(item, from);
        };
    }

    /** Every occurrence in the closed range. */
    static List<LocalDate> between(ImportantDate item, LocalDate from, LocalDate to) {
        List<LocalDate> dates = new ArrayList<>();
        LocalDate date = next(item, from);
        while (!date.isBefore(from) && !date.isAfter(to)) {
            dates.add(date);
            if (item.getRepeatRule() == ImportantDate.Repeat.NONE) break;
            date = next(item, date.plusDays(1));
        }
        return dates;
    }

    static Integer years(ImportantDate item, LocalDate date) {
        if (item.getYearValue() == null || item.getRepeatRule() != ImportantDate.Repeat.YEARLY) return null;
        int years = calendarYear(item, date) - item.getYearValue();
        return years > 0 ? years : null;
    }

    private static int calendarYear(ImportantDate item, LocalDate date) {
        return item.getCalendar() == ImportantDate.CalendarType.LUNAR ? LunarCalendar.toLunar(date).year() : date.getYear();
    }

    private static LocalDate yearly(ImportantDate item, int year) {
        return item.getCalendar() == ImportantDate.CalendarType.LUNAR
                ? LunarCalendar.toSolar(item.getDayOfMonth(), item.getMonthOfYear(), year)
                : clamp(YearMonth.of(year, item.getMonthOfYear()), item.getDayOfMonth());
    }

    private static LocalDate monthly(ImportantDate item, LocalDate from) {
        if (item.getCalendar() == ImportantDate.CalendarType.SOLAR) {
            LocalDate date = clamp(YearMonth.from(from), item.getDayOfMonth());
            return date.isBefore(from) ? clamp(YearMonth.from(from).plusMonths(1), item.getDayOfMonth()) : date;
        }
        // Lunar months (leap months included) have 29 or 30 days, so the day is never far away.
        LocalDate date = from;
        while (true) {
            int day = LunarCalendar.toLunar(date).day();
            if (day == item.getDayOfMonth()) return date;
            boolean lastDay = LunarCalendar.toLunar(date.plusDays(1)).day() == 1;
            if (lastDay && day < item.getDayOfMonth()) return date;
            date = date.plusDays(1);
        }
    }

    private static LocalDate clamp(YearMonth month, int day) {
        return month.atDay(Math.min(day, month.lengthOfMonth()));
    }
}
