package com.fittrack.medicine;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.*;
import java.util.Arrays;
import java.util.List;

/** Reads the stored schedule of a medicine. */
final class MedicineSchedule {
    private MedicineSchedule() {
    }

    static List<LocalTime> times(Medicine medicine) {
        return medicine.getDoseTimes().isEmpty() ? List.of()
                : Arrays.stream(medicine.getDoseTimes().split(",")).map(LocalTime::parse).toList();
    }

    static List<DayOfWeek> days(Medicine medicine) {
        return medicine.getDaysOfWeek().isEmpty() ? List.of()
                : Arrays.stream(medicine.getDaysOfWeek().split(",")).map(DayOfWeek::valueOf).toList();
    }

    /** Times planned on a date; dates before the current schedule have none. */
    static List<LocalTime> planned(Medicine medicine, LocalDate date) {
        boolean active = !date.isBefore(medicine.getStartDate())
                && (medicine.getEndDate() == null || !date.isAfter(medicine.getEndDate()))
                && !date.isBefore(medicine.getScheduleSince().toLocalDate())
                && days(medicine).contains(date.getDayOfWeek());
        return active ? times(medicine) : List.of();
    }

    /** First planned dose strictly after the moment, or null when the course is over. */
    static LocalDateTime next(Medicine medicine, LocalDateTime after) {
        LocalDate first = after.toLocalDate().isBefore(medicine.getStartDate()) ? medicine.getStartDate() : after.toLocalDate();
        for (int offset = 0; offset <= 7; offset++) {
            LocalDate date = first.plusDays(offset);
            for (LocalTime time : planned(medicine, date)) {
                if (date.atTime(time).isAfter(after)) return date.atTime(time);
            }
        }
        return null;
    }

    static Integer stockDays(Medicine medicine) {
        int perWeek = times(medicine).size() * days(medicine).size();
        if (medicine.getStock() == null || perWeek == 0) return null;
        return medicine.getStock().multiply(BigDecimal.valueOf(7))
                .divide(medicine.getAmount().multiply(BigDecimal.valueOf(perWeek)), 0, RoundingMode.DOWN).intValue();
    }
}
