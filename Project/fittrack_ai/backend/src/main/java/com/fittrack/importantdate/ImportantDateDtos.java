package com.fittrack.importantdate;

import jakarta.validation.constraints.*;

import java.time.LocalDate;
import java.util.List;

public final class ImportantDateDtos {
    private ImportantDateDtos() {
    }

    public record ImportantDateRequest(
            @NotBlank(message = "Vui lòng nhập tên ngày cần nhớ")
            @Size(max = 180, message = "Tên tối đa 180 ký tự")
            String title,
            @NotNull(message = "Vui lòng chọn loại")
            ImportantDate.Kind kind,
            @NotNull(message = "Vui lòng chọn lịch dương hoặc lịch âm")
            ImportantDate.CalendarType calendar,
            @NotNull(message = "Vui lòng chọn cách lặp")
            ImportantDate.Repeat repeatRule,
            @NotNull(message = "Vui lòng chọn ngày") @Min(1) @Max(31)
            Integer day,
            @Min(1) @Max(12)
            Integer month,
            @Min(value = 1900, message = "Năm từ 1900 đến 2100")
            @Max(value = 2100, message = "Năm từ 1900 đến 2100")
            Integer year,
            @Size(max = 6, message = "Chọn tối đa 6 mốc nhắc")
            List<@NotNull @Min(0) @Max(60) Integer> remindDays,
            @Size(max = 500, message = "Ghi chú tối đa 500 ký tự")
            String note
    ) {
    }

    /** {@code years} counts from the stored year to the next occurrence; null when no year is known. */
    public record ImportantDateResponse(
            String id,
            String title,
            ImportantDate.Kind kind,
            ImportantDate.CalendarType calendar,
            ImportantDate.Repeat repeatRule,
            int day,
            Integer month,
            Integer year,
            List<Integer> remindDays,
            String note,
            LocalDate nextDate,
            long daysLeft,
            Integer years
    ) {
    }

    public record OccurrenceResponse(String id, String title, ImportantDate.Kind kind, LocalDate date, Integer years) {
    }
}
