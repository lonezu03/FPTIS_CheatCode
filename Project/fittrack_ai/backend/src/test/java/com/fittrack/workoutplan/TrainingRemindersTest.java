package com.fittrack.workoutplan;

import com.fittrack.FittrackBackendApplication;
import com.fittrack.lunch.repository.LunchNotificationRepository;
import com.fittrack.user.entity.User;
import com.fittrack.user.repository.UserRepository;
import com.fittrack.workoutplan.entity.TrainingAppointment;
import com.fittrack.workoutplan.repository.TrainingAppointmentRepository;
import com.fittrack.workoutplan.service.TrainingReminders;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(classes = FittrackBackendApplication.class)
@ActiveProfiles("test")
class TrainingRemindersTest {
    @Autowired TrainingReminders reminders;
    @Autowired TrainingAppointmentRepository appointments;
    @Autowired UserRepository users;
    @Autowired LunchNotificationRepository notifications;

    private final LocalDateTime now = LocalDateTime.now(ZoneId.of("Asia/Ho_Chi_Minh")).truncatedTo(ChronoUnit.SECONDS);

    private User user(boolean schedule) {
        return users.save(User.builder().email("training-" + UUID.randomUUID() + "@example.com").password("encoded")
                .fullName("Tập").role("USER").fitnessEnabled(true).scheduleEnabled(schedule).build());
    }

    private TrainingAppointment plan(User user, String title, LocalDateTime start, String completed) {
        TrainingAppointment item = new TrainingAppointment();
        item.setUser(user);
        item.setTitle(title);
        item.setStartAt(start);
        item.setSnapshotJson("{}");
        item.setCompletedSessionId(completed);
        return appointments.save(item);
    }

    @Test
    void remindsOnceBeforeOpenWorkoutsOnly() {
        User owner = user(true);
        User noSchedule = user(false);
        TrainingAppointment soon = plan(owner, "Đẩy A", now.plusMinutes(40), null);
        plan(owner, "Đã xong", now.plusMinutes(30), "session");
        plan(owner, "Mai tập", now.plusHours(20), null);
        plan(owner, "Đã qua", now.minusMinutes(10), null);
        plan(noSchedule, "Không có quyền", now.plusMinutes(40), null);

        reminders.dispatchDueRemindersNow();
        reminders.dispatchDueRemindersNow();
        var sent = notifications.findTop50ByRecipientOrderByCreatedAtDesc(owner);
        assertEquals(1, sent.size());
        assertEquals("Sắp đến giờ tập: Đẩy A", sent.getFirst().getTitle());
        assertEquals(soon.getId(), sent.getFirst().getReferenceId());
        assertTrue(notifications.findTop50ByRecipientOrderByCreatedAtDesc(noSchedule).isEmpty());

        soon = appointments.findById(soon.getId()).orElseThrow();
        soon.setStartAt(now.plusMinutes(50));
        appointments.save(soon);
        reminders.dispatchDueRemindersNow();
        assertEquals(2, notifications.findTop50ByRecipientOrderByCreatedAtDesc(owner).size());
    }
}
