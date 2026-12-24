package com.fittrack.medicine;

import com.fittrack.lunch.service.LunchNotificationService;
import com.fittrack.user.entity.User;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

/** Reminds at each dose time. Doses recorded early are skipped; a reminder is late at most until midnight. */
@Service
@RequiredArgsConstructor
public class MedicineReminders {
    private static final int LOW_STOCK_DAYS = 5;

    private final MedicineRepository medicines;
    private final MedicineDoseRepository doses;
    private final LunchNotificationService notifications;

    @Value("${app.scheduler.internal-enabled:true}")
    private boolean internalSchedulerEnabled;

    @Scheduled(cron = "5 * * * * *", zone = "Asia/Ho_Chi_Minh")
    @Transactional
    public void remind() {
        if (internalSchedulerEnabled) dispatch(LocalDateTime.now(MedicineService.ZONE));
    }

    @Transactional
    public int dispatchDueRemindersNow() {
        return dispatch(LocalDateTime.now(MedicineService.ZONE));
    }

    @Transactional
    int dispatch(LocalDateTime now) {
        List<Medicine> due = medicines.findDueForUpdate(now, PageRequest.of(0, 100));
        if (due.isEmpty()) return 0;
        LocalDate today = now.toLocalDate();
        var recorded = doses.findForDay(due.stream().map(Medicine::getId).toList(), today).stream()
                .collect(Collectors.groupingBy(dose -> dose.getMedicine().getId(),
                        Collectors.mapping(MedicineDose::getDoseTime, Collectors.toSet())));
        int sent = 0;
        for (Medicine medicine : due) {
            LocalDateTime from = medicine.getNextRunAt();
            List<LocalTime> open = MedicineSchedule.planned(medicine, today).stream()
                    .filter(time -> !today.atTime(time).isBefore(from) && !today.atTime(time).isAfter(now))
                    .filter(time -> !recorded.getOrDefault(medicine.getId(), Set.of()).contains(time))
                    .toList();
            medicine.setNextRunAt(MedicineSchedule.next(medicine, now));
            if (open.isEmpty() || !canUse(medicine.getUser())) continue;
            if (notifications.notifyUserOnce(medicine.getUser(), "MEDICINE_REMINDER", "Đến giờ uống: " + medicine.getName(),
                    message(medicine, open), "MEDICINE", medicine.getId(),
                    "MEDICINE:" + medicine.getId() + ":" + today.atTime(open.getLast()))) sent++;
        }
        return sent;
    }

    private static String message(Medicine medicine, List<LocalTime> open) {
        StringBuilder text = new StringBuilder("Cữ ")
                .append(open.stream().map(LocalTime::toString).collect(Collectors.joining(", ")))
                .append(": ").append(medicine.getAmount().stripTrailingZeros().toPlainString().replace('.', ','))
                .append(' ').append(medicine.getUnit()).append('.');
        if (medicine.getNote() != null) text.append(' ').append(medicine.getNote()).append(medicine.getNote().endsWith(".") ? "" : ".");
        Integer stockDays = MedicineSchedule.stockDays(medicine);
        if (stockDays != null && stockDays <= LOW_STOCK_DAYS) {
            text.append(stockDays == 0 ? " Thuốc sắp hết." : " Thuốc còn đủ " + stockDays + " ngày.");
        }
        return text.toString();
    }

    private static boolean canUse(User user) {
        return Boolean.TRUE.equals(user.getActive())
                && ("ADMIN".equalsIgnoreCase(user.getRole()) || Boolean.TRUE.equals(user.getHealthEnabled()));
    }
}
