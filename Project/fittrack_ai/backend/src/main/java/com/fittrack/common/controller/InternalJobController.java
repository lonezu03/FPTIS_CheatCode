package com.fittrack.common.controller;

import com.fittrack.health.service.HealthReminderService;
import com.fittrack.finance.service.FinanceService;
import com.fittrack.importantdate.ImportantDateReminders;
import com.fittrack.journal.service.JournalService;
import com.fittrack.medicine.MedicineReminders;
import com.fittrack.nutrition.pantry.PantryExpiryNotifications;
import com.fittrack.schedule.service.ScheduleService;
import com.fittrack.todo.service.TodoService;
import com.fittrack.workoutplan.service.TrainingReminders;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.IntSupplier;

@RestController
@RequestMapping("/api/internal/jobs")
public class InternalJobController {

    private static final Logger log = LoggerFactory.getLogger(InternalJobController.class);

    private final HealthReminderService reminderService;
    private final TodoService todoService;
    private final ScheduleService scheduleService;
    private final JournalService journalService;
    private final FinanceService financeService;
    private final PantryExpiryNotifications pantryNotifications;
    private final ImportantDateReminders importantDateReminders;
    private final MedicineReminders medicineReminders;
    private final TrainingReminders trainingReminders;
    private final String jobSecret;

    public InternalJobController(
            HealthReminderService reminderService,
            TodoService todoService,
            ScheduleService scheduleService,
            JournalService journalService,
            FinanceService financeService,
            PantryExpiryNotifications pantryNotifications,
            ImportantDateReminders importantDateReminders,
            MedicineReminders medicineReminders,
            TrainingReminders trainingReminders,
            @Value("${app.scheduler.job-secret:}") String jobSecret
    ) {
        this.reminderService = reminderService;
        this.todoService = todoService;
        this.scheduleService = scheduleService;
        this.journalService = journalService;
        this.financeService = financeService;
        this.pantryNotifications = pantryNotifications;
        this.importantDateReminders = importantDateReminders;
        this.medicineReminders = medicineReminders;
        this.trainingReminders = trainingReminders;
        this.jobSecret = jobSecret;
    }

    @PostMapping("/reminders")
    public Map<String, Object> dispatchReminders(
            @RequestHeader(value = "X-Job-Secret", required = false) String suppliedSecret
    ) {
        if (!matches(suppliedSecret)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid job secret");
        }
        // With INTERNAL_SCHEDULER_ENABLED=false this job is the only trigger for every reminder type.
        // Each type commits separately, so one failing type does not hold back the others.
        Map<String, IntSupplier> jobs = new LinkedHashMap<>();
        jobs.put("health", reminderService::dispatchDueRemindersNow);
        jobs.put("todo", todoService::dispatchDueRemindersNow);
        jobs.put("schedule", scheduleService::dispatchDueRemindersNow);
        jobs.put("journal", journalService::dispatchDueRemindersNow);
        jobs.put("finance", financeService::dispatchDueRemindersNow);
        jobs.put("pantry", pantryNotifications::remindIfMissed);
        jobs.put("importantDates", importantDateReminders::remindIfMissed);
        jobs.put("medicines", medicineReminders::dispatchDueRemindersNow);
        jobs.put("training", trainingReminders::dispatchDueRemindersNow);
        int dispatched = 0;
        List<String> failed = new ArrayList<>();
        for (var job : jobs.entrySet()) {
            try {
                dispatched += job.getValue().getAsInt();
            } catch (RuntimeException exception) {
                log.error("Reminder job '{}' failed", job.getKey(), exception);
                failed.add(job.getKey());
            }
        }
        if (!failed.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Reminder jobs failed: " + String.join(", ", failed));
        }
        return Map.of("status", "OK", "dispatched", dispatched);
    }

    private boolean matches(String suppliedSecret) {
        if (jobSecret == null || jobSecret.length() < 32 || suppliedSecret == null) {
            return false;
        }
        return MessageDigest.isEqual(
                jobSecret.getBytes(StandardCharsets.UTF_8),
                suppliedSecret.getBytes(StandardCharsets.UTF_8)
        );
    }
}
