package com.fittrack.importantdate;

import java.time.LocalDate;
import java.time.temporal.JulianFields;

/**
 * Vietnamese lunar calendar for UTC+7, after the published algorithm of Hồ Ngọc Đức (new moons and
 * sun longitude, Meeus). The web client has the same algorithm in {@code lib/lunar.ts}.
 */
public final class LunarCalendar {
    private static final double TIME_ZONE = 7.0;
    private static final double MONTH_LENGTH = 29.530588853;

    private LunarCalendar() {
    }

    public record LunarDate(int day, int month, int year, boolean leap) {
    }

    public static LunarDate toLunar(LocalDate date) {
        long dayNumber = date.getLong(JulianFields.JULIAN_DAY);
        long k = (long) Math.floor((dayNumber - 2415021.076998695) / MONTH_LENGTH) + 1;
        long monthStart = newMoonDay(k);
        // The mean month is only an estimate: in rare months (May 2054) one step back is not enough.
        while (monthStart > dayNumber) monthStart = newMoonDay(--k);
        long a11 = month11(date.getYear());
        long b11 = a11;
        int lunarYear;
        if (a11 >= monthStart) {
            lunarYear = date.getYear();
            a11 = month11(date.getYear() - 1);
        } else {
            lunarYear = date.getYear() + 1;
            b11 = month11(date.getYear() + 1);
        }
        int day = (int) (dayNumber - monthStart + 1);
        int diff = (int) Math.floor((monthStart - a11) / 29.0);
        boolean leap = false;
        int month = diff + 11;
        if (b11 - a11 > 365) {
            int leapOffset = leapMonthOffset(a11);
            if (diff >= leapOffset) {
                month = diff + 10;
                leap = diff == leapOffset;
            }
        }
        if (month > 12) month -= 12;
        if (month >= 11 && diff < 4) lunarYear -= 1;
        return new LunarDate(day, month, lunarYear, leap);
    }

    /** The regular (not the leap) month. Day 30 of a 29-day month becomes day 29, as families do in practice. */
    public static LocalDate toSolar(int day, int month, int year) {
        long a11;
        long b11;
        if (month < 11) {
            a11 = month11(year - 1);
            b11 = month11(year);
        } else {
            a11 = month11(year);
            b11 = month11(year + 1);
        }
        long k = (long) Math.floor(0.5 + (a11 - 2415021.076998695) / MONTH_LENGTH);
        int offset = month - 11;
        if (offset < 0) offset += 12;
        if (b11 - a11 > 365 && offset >= leapMonthOffset(a11)) offset += 1;
        long start = newMoonDay(k + offset);
        long length = newMoonDay(k + offset + 1) - start;
        return LocalDate.MIN.with(JulianFields.JULIAN_DAY, start + Math.min(day, length) - 1);
    }

    private static long newMoonDay(long k) {
        double t = k / 1236.85;
        double t2 = t * t;
        double t3 = t2 * t;
        double dr = Math.PI / 180;
        double jd1 = 2415020.75933 + 29.53058868 * k + 0.0001178 * t2 - 0.000000155 * t3
                + 0.00033 * Math.sin((166.56 + 132.87 * t - 0.009173 * t2) * dr);
        double m = 359.2242 + 29.10535608 * k - 0.0000333 * t2 - 0.00000347 * t3;
        double mpr = 306.0253 + 385.81691806 * k + 0.0107306 * t2 + 0.00001236 * t3;
        double f = 21.2964 + 390.67050646 * k - 0.0016528 * t2 - 0.00000239 * t3;
        double c1 = (0.1734 - 0.000393 * t) * Math.sin(m * dr) + 0.0021 * Math.sin(2 * dr * m)
                - 0.4068 * Math.sin(mpr * dr) + 0.0161 * Math.sin(dr * 2 * mpr)
                - 0.0004 * Math.sin(dr * 3 * mpr)
                + 0.0104 * Math.sin(dr * 2 * f) - 0.0051 * Math.sin(dr * (m + mpr))
                - 0.0074 * Math.sin(dr * (m - mpr)) + 0.0004 * Math.sin(dr * (2 * f + m))
                - 0.0004 * Math.sin(dr * (2 * f - m)) - 0.0006 * Math.sin(dr * (2 * f + mpr))
                + 0.0010 * Math.sin(dr * (2 * f - mpr)) + 0.0005 * Math.sin(dr * (2 * mpr + m));
        double deltaT = t < -11
                ? 0.001 + 0.000839 * t + 0.0002261 * t2 - 0.00000845 * t3 - 0.000000081 * t * t3
                : -0.000278 + 0.000265 * t + 0.000262 * t2;
        return (long) Math.floor(jd1 + c1 - deltaT + 0.5 + TIME_ZONE / 24);
    }

    /** Sun longitude sector (0..11) at the start of the day; 9 is the winter solstice sector. */
    private static int sunSector(long dayNumber) {
        double t = (dayNumber - 2451545.5 - TIME_ZONE / 24) / 36525;
        double t2 = t * t;
        double dr = Math.PI / 180;
        double m = 357.52910 + 35999.05030 * t - 0.0001559 * t2 - 0.00000048 * t * t2;
        double l0 = 280.46645 + 36000.76983 * t + 0.0003032 * t2;
        double dl = (1.914600 - 0.004817 * t - 0.000014 * t2) * Math.sin(dr * m)
                + (0.019993 - 0.000101 * t) * Math.sin(dr * 2 * m) + 0.000290 * Math.sin(dr * 3 * m);
        double l = (l0 + dl) * dr;
        l -= Math.PI * 2 * Math.floor(l / (Math.PI * 2));
        return (int) Math.floor(l / Math.PI * 6);
    }

    /** First day of the lunar month that contains the winter solstice (month 11). */
    private static long month11(int year) {
        long off = LocalDate.of(year, 12, 31).getLong(JulianFields.JULIAN_DAY) - 2415021;
        long k = (long) Math.floor(off / MONTH_LENGTH);
        long newMoon = newMoonDay(k);
        return sunSector(newMoon) >= 9 ? newMoonDay(k - 1) : newMoon;
    }

    private static int leapMonthOffset(long a11) {
        long k = (long) Math.floor((a11 - 2415021.076998695) / MONTH_LENGTH + 0.5);
        int index = 1;
        int arc = sunSector(newMoonDay(k + index));
        int last;
        do {
            last = arc;
            index++;
            arc = sunSector(newMoonDay(k + index));
        } while (arc != last && index < 14);
        return index - 1;
    }
}
