package com.fittrack.todo.service;

import com.fittrack.FittrackBackendApplication;
import com.fittrack.lunch.repository.LunchNotificationRepository;
import com.fittrack.todo.entity.Todo;
import com.fittrack.todo.repository.TodoRepository;
import com.fittrack.user.entity.User;
import com.fittrack.user.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(classes = FittrackBackendApplication.class)
@ActiveProfiles("test")
@Transactional
class TodoReminderDispatchTest {
    @Autowired TodoService service;
    @Autowired TodoRepository todos;
    @Autowired UserRepository users;
    @Autowired LunchNotificationRepository notifications;

    /** The first run after a long outage must not flood users with old reminders. */
    @Test
    void sendsRecentRemindersOnceAndClosesStaleOnesSilently() {
        var now = LocalDateTime.now(ZoneId.of("Asia/Ho_Chi_Minh"));
        User user = new User();
        user.setEmail(UUID.randomUUID() + "@example.com");
        user.setPassword("test-only");
        users.saveAndFlush(user);
        Todo recent = todo(user, "recent", now.minusHours(2));
        Todo stale = todo(user, "stale", now.minusDays(3));

        service.dispatchDueRemindersNow();
        service.dispatchDueRemindersNow();

        assertThat(notifications.findTop50ByRecipientOrderByCreatedAtDesc(user))
                .extracting(item -> item.getReferenceId()).containsExactly(recent.getId());
        assertThat(stale.getReminderSentAt()).isNotNull();
    }

    private Todo todo(User user, String title, LocalDateTime reminderAt) {
        return todos.saveAndFlush(Todo.builder().user(user).title(title).status(Todo.TodoStatus.OPEN)
                .priority(Todo.TodoPriority.MEDIUM).category(Todo.TodoCategory.WORK)
                .recurrenceRule(Todo.RecurrenceRule.NONE).recurrenceInterval(1)
                .reminderEnabled(true).reminderAt(reminderAt).build());
    }
}
