package com.fittrack.medicine;

import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

public final class MedicineDtos {
    private MedicineDtos() {
    }

    public record MedicineRequest(
            @NotBlank(message = "Vui lòng nhập tên thuốc")
            @Size(max = 120, message = "Tên tối đa 120 ký tự")
            String name,
            @NotNull(message = "Vui lòng nhập lượng mỗi lần")
            @DecimalMin(value = "0.01", message = "Lượng mỗi lần phải lớn hơn 0")
            @DecimalMax(value = "9999", message = "Lượng mỗi lần quá lớn")
            @Digits(integer = 4, fraction = 2, message = "Lượng mỗi lần có tối đa 2 số lẻ")
            BigDecimal amount,
            @NotBlank(message = "Vui lòng nhập đơn vị")
            @Size(max = 20, message = "Đơn vị tối đa 20 ký tự")
            String unit,
            @Size(max = 8, message = "Mỗi ngày tối đa 8 cữ")
            List<@NotNull LocalTime> times,
            @Size(max = 7, message = "Ngày trong tuần không hợp lệ")
            List<@NotNull DayOfWeek> daysOfWeek,
            @NotNull(message = "Vui lòng chọn ngày bắt đầu")
            LocalDate startDate,
            LocalDate endDate,
            @DecimalMin(value = "0", message = "Số còn lại không được âm")
            @DecimalMax(value = "99999", message = "Số còn lại quá lớn")
            @Digits(integer = 5, fraction = 2, message = "Số còn lại có tối đa 2 số lẻ")
            BigDecimal stock,
            @Size(max = 300, message = "Ghi chú tối đa 300 ký tự")
            String note,
            boolean reminderEnabled
    ) {
    }

    /**
     * Times are "HH:mm".
     * {@code stockDays}: days the stock still covers at the current schedule.
     * {@code dueDoses}/{@code takenDoses}: scheduled doses of the last 30 days and how many were taken.
     */
    public record MedicineResponse(
            String id,
            String name,
            BigDecimal amount,
            String unit,
            List<String> times,
            List<DayOfWeek> daysOfWeek,
            LocalDate startDate,
            LocalDate endDate,
            BigDecimal stock,
            Integer stockDays,
            String note,
            boolean reminderEnabled,
            boolean finished,
            int dueDoses,
            int takenDoses
    ) {
    }

    /** {@code late}: the time has passed and nothing was recorded. */
    public record DoseResponse(
            String medicineId,
            String name,
            BigDecimal amount,
            String unit,
            LocalDate date,
            String time,
            MedicineDose.Status status,
            boolean late
    ) {
    }

    /** A null status clears the record. */
    public record DoseRequest(
            @NotNull(message = "Thiếu ngày") LocalDate date,
            @NotNull(message = "Thiếu giờ") LocalTime time,
            MedicineDose.Status status
    ) {
    }
}
