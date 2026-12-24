package com.fittrack.achievement;

import com.fittrack.FittrackBackendApplication;
import com.fittrack.achievement.service.AchievementService;
import com.fittrack.dashboard.service.DashboardService;
import com.fittrack.nutrition.entity.MealLog;
import com.fittrack.nutrition.entity.NutritionDayStatus;
import com.fittrack.nutrition.repository.MealLogRepository;
import com.fittrack.nutrition.service.NutritionDayQualityService;
import com.fittrack.todo.entity.Todo;
import com.fittrack.todo.repository.TodoRepository;
import com.fittrack.user.entity.User;
import com.fittrack.user.repository.UserRepository;
import com.fittrack.workout.entity.WorkoutSession;
import com.fittrack.workout.repository.WorkoutSessionRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(classes = FittrackBackendApplication.class)
@ActiveProfiles("test")
@Transactional
class AchievementAndProgressIntegrationTest {

    @Autowired AchievementService achievements;
    @Autowired DashboardService dashboard;
    @Autowired NutritionDayQualityService quality;
    @Autowired MealLogRepository meals;
    @Autowired WorkoutSessionRepository sessions;
    @Autowired TodoRepository todos;
    @Autowired UserRepository users;
    User user;
    final LocalDate today = LocalDate.now();

    @BeforeEach
    void setup() {
        user = users.save(User.builder().email("streak-" + UUID.randomUUID() + "@example.com").password("encoded")
                .fullName("Streak").healthEnabled(true).fitnessEnabled(true).todoEnabled(true).build());
    }

    @Test
    void todayDoesNotBreakAStreakBeforeItIsLogged() {
        for (int day = 1; day <= 3; day++) {
            completeDay(today.minusDays(day), 500);
            session(today.minusDays(day));
        }
        var beforeLogging = achievements.getSummary(user);
        assertThat(beforeLogging.getMealLoggingStreak()).isEqualTo(3);
        assertThat(beforeLogging.getWorkoutStreak()).isEqualTo(3);
        assertThat(beforeLogging.getProteinHitDaysThisWeek()).isEqualTo(3);

        completeDay(today, 0);
        session(today);
        var afterLogging = achievements.getSummary(user);
        assertThat(afterLogging.getMealLoggingStreak()).isEqualTo(4);
        assertThat(afterLogging.getWorkoutStreak()).isEqualTo(4);
        assertThat(afterLogging.getProteinHitDaysThisWeek()).isEqualTo(3);
    }

    @Test
    void aMissedDayEndsTheStreakAndLongStreaksSpanSeveralWindows() {
        session(today.minusDays(2));
        assertThat(achievements.getSummary(user).getWorkoutStreak()).isZero();

        for (int day = 1; day <= 130; day++) if (day != 2) session(today.minusDays(day));
        assertThat(achievements.getSummary(user).getWorkoutStreak()).isEqualTo(130);
    }

    @Test
    void progressSumsEachDayAndTheAgendaLimitDoesNotHideOpenTasks() {
        meal(today, 300, 20);
        meal(today, 200, 10);
        session(today);
        session(today);
        var point = dashboard.getProgress(user).getPoints().getFirst();
        assertThat(point.getCalories()).isEqualTo(500);
        assertThat(point.getProtein()).isEqualTo(30);
        assertThat(point.getWorkoutCount()).isEqualTo(2);

        for (int index = 0; index < 10; index++) {
            todos.save(Todo.builder().user(user).title("Việc " + index).status(Todo.TodoStatus.OPEN)
                    .priority(Todo.TodoPriority.MEDIUM).category(Todo.TodoCategory.WORK)
                    .dueAt(today.atTime(9, index)).build());
        }
        var response = dashboard.getTodayDashboard(user);
        assertThat(response.getAgenda()).hasSize(8);
        assertThat(response.getOpenTodoCount()).isEqualTo(10);
    }

    private void completeDay(LocalDate date, double protein) {
        meal(date, 2000, protein);
        quality.update(user, date, NutritionDayStatus.COMPLETE, true);
    }

    private void meal(LocalDate date, double calories, double protein) {
        meals.save(MealLog.builder().user(user).logDate(date).mealType("LUNCH")
                .totalCalories(calories).totalProtein(protein).totalCarbs(0.0).totalFat(0.0).build());
    }

    private void session(LocalDate date) {
        sessions.save(WorkoutSession.builder().user(user).sessionDate(date).build());
    }
}
