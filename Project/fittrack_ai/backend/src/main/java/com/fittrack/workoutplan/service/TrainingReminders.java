package com.fittrack.workoutplan.service;

import com.fittrack.lunch.service.LunchNotificationService;
import com.fittrack.user.entity.User;
import com.fittrack.workoutplan.entity.TrainingAppointment;
import com.fittrack.workoutplan.repository.TrainingAppointmentRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;

/** One reminder within the hour before a planned workout. Moving the workout allows a new one. */
@Service
@RequiredArgsConstructor
public class TrainingReminders {
    private static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final int MINUTES_BEFORE = 60;

    private final TrainingAppointmentRepository appointments;
    private final LunchNotificationService notifications;

    @Value("${app.scheduler.internal-enabled:true}")
    private boolean internalSchedulerEnabled;

    @Scheduled(cron = "20 */5 * * * *", zone = "Asia/Ho_Chi_Minh")
    @Transactional
    public void remind() {
        if (internalSchedulerEnabled) dispatch(LocalDateTime.now(ZONE));
    }

    @Transactional
    public int dispatchDueRemindersNow() {
        return dispatch(LocalDateTime.now(ZONE));
    }

    @Transactional
    int dispatch(LocalDateTime now) {
        int sent = 0;
        for (TrainingAppointment item : appointments.findOpenBetween(now, now.plusMinutes(MINUTES_BEFORE))) {
            if (!canUse(item.getUser())) continue;
            if (notifications.notifyUserOnce(item.getUser(), "TRAINING_REMINDER",
                    "Sắp đến giờ tập: " + item.getTitle(),
                    "Buổi tập bắt đầu lúc " + item.getStartAt().format(DateTimeFormatter.ofPattern("HH:mm")) + ".",
                    "TRAINING", item.getId(), "TRAINING:" + item.getId() + ":" + item.getStartAt())) sent++;
        }
        return sent;
    }

    private static boolean canUse(User user) {
        return Boolean.TRUE.equals(user.getActive()) && ("ADMIN".equalsIgnoreCase(user.getRole())
                || Boolean.TRUE.equals(user.getFitnessEnabled()) && Boolean.TRUE.equals(user.getScheduleEnabled()));
    }
}
