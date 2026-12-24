package com.fittrack.achievement.service;

import com.fittrack.achievement.dto.AchievementResponse;
import com.fittrack.achievement.dto.AchievementSummaryResponse;
import com.fittrack.bodytracking.entity.BodyMeasurement;
import com.fittrack.bodytracking.repository.BodyMeasurementRepository;
import com.fittrack.nutrition.entity.MealLog;
import com.fittrack.nutrition.entity.NutritionDayStatus;
import com.fittrack.nutrition.repository.MealLogRepository;
import com.fittrack.nutrition.service.NutritionDayQualityService;
import com.fittrack.user.entity.User;
import com.fittrack.user.service.GoalCalculatorService;
import com.fittrack.workout.repository.WorkoutSessionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Predicate;

@Service
@RequiredArgsConstructor
public class AchievementService {

    private final MealLogRepository mealLogRepository;
    private final WorkoutSessionRepository workoutSessionRepository;
    private final BodyMeasurementRepository bodyMeasurementRepository;
    private final GoalCalculatorService goalCalculatorService;
    private final NutritionDayQualityService dayQualityService;

    @Transactional(readOnly = true)
    public AchievementSummaryResponse getSummary(User user) {
        LocalDate today = LocalDate.now();
        LocalDate weekStart = today.minusDays(6);

        Diary diary = new Diary(user, today);
        WorkoutDays workouts = new WorkoutDays(user, today);
        List<LocalDate> week = weekStart.datesUntil(today.plusDays(1)).toList();

        int mealStreak = streak(today, diary::complete);
        int workoutStreak = streak(today, workouts::trained);
        double proteinTarget = goalCalculatorService.calculateProtein(user);
        int proteinHitDays = (int) week.stream()
                .filter(date -> diary.complete(date) && diary.protein(date) >= proteinTarget).count();
        int bodyTrackingDays = (int) bodyMeasurementRepository
                .findByUserAndRecordDateBetweenOrderByRecordDateAsc(user, weekStart, today).stream()
                .map(BodyMeasurement::getRecordDate).distinct().count();
        int workoutDays = (int) week.stream().filter(workouts::trained).count();

        List<AchievementResponse> achievements = List.of(
                achievement(
                        "MEAL_STREAK_3",
                        "Duy trì nhật ký bữa ăn",
                        "Ghi lại bữa ăn trong 3 ngày liên tiếp.",
                        mealStreak,
                        3
                ),
                achievement(
                        "MEAL_STREAK_7",
                        "Kỷ luật dinh dưỡng",
                        "Ghi lại bữa ăn trong 7 ngày liên tiếp.",
                        mealStreak,
                        7
                ),
                achievement(
                        "WORKOUT_3_WEEK",
                        "Tập luyện đều đặn",
                        "Hoàn thành 3 ngày tập trong tuần.",
                        workoutDays,
                        3
                ),
                achievement(
                        "WORKOUT_5_WEEK",
                        "Tuần tập luyện tích cực",
                        "Hoàn thành 5 ngày tập trong tuần.",
                        workoutDays,
                        5
                ),
                achievement(
                        "PROTEIN_5_WEEK",
                        "Đạt mục tiêu protein",
                        "Đạt mục tiêu protein trong 5 ngày của tuần.",
                        proteinHitDays,
                        5
                ),
                achievement(
                        "BODY_TRACK_2_WEEK",
                        "Theo dõi tiến độ cơ thể",
                        "Ghi chỉ số cơ thể trong 2 ngày của tuần.",
                        bodyTrackingDays,
                        2
                )
        );

        return AchievementSummaryResponse.builder()
                .mealLoggingStreak(mealStreak)
                .workoutStreak(workoutStreak)
                .proteinHitDaysThisWeek(proteinHitDays)
                .bodyTrackingDaysThisWeek(bodyTrackingDays)
                .achievements(achievements)
                .build();
    }

    private AchievementResponse achievement(
            String code,
            String title,
            String description,
            int progress,
            int target
    ) {
        return AchievementResponse.builder()
                .code(code)
                .title(title)
                .description(description)
                .progress(Math.min(progress, target))
                .target(target)
                .unlocked(progress >= target)
                .build();
    }

    /** Số ngày nạp mỗi lần khi tính chuỗi, tránh một truy vấn cho từng ngày. */
    private static final int STREAK_WINDOW_DAYS = 60;

    /** Today only extends the streak: until it is logged, the streak of the previous days still stands. */
    private static int streak(LocalDate today, Predicate<LocalDate> achieved) {
        int streak = achieved.test(today) ? 1 : 0;
        for (LocalDate cursor = today.minusDays(1); achieved.test(cursor); cursor = cursor.minusDays(1)) streak++;
        return streak;
    }

    /** Diary of one user, loaded window by window so a streak never costs one query per day. */
    private final class Diary {
        private final User user;
        private final Map<LocalDate, List<MealLog>> meals = new HashMap<>();
        private final Map<LocalDate, NutritionDayStatus> explicit = new HashMap<>();
        private LocalDate loadedFrom;

        Diary(User user, LocalDate today) {
            this.user = user;
            load(today);
        }

        private void load(LocalDate end) {
            loadedFrom = end.minusDays(STREAK_WINDOW_DAYS - 1);
            mealLogRepository.findByUserAndLogDateBetweenOrderByLogDateAsc(user, loadedFrom, end)
                    .forEach(meal -> meals.computeIfAbsent(meal.getLogDate(), date -> new ArrayList<>()).add(meal));
            explicit.putAll(dayQualityService.statuses(user, loadedFrom, end));
        }

        boolean complete(LocalDate date) {
            if (date.isBefore(loadedFrom)) load(date);
            return dayQualityService.isComplete(dayQualityService.resolve(date, explicit, meals));
        }

        double protein(LocalDate date) {
            return meals.getOrDefault(date, List.of()).stream()
                    .mapToDouble(log -> log.getTotalProtein() == null ? 0 : log.getTotalProtein())
                    .sum();
        }
    }

    private final class WorkoutDays {
        private final User user;
        private final Set<LocalDate> dates = new HashSet<>();
        private LocalDate loadedFrom;

        WorkoutDays(User user, LocalDate today) {
            this.user = user;
            load(today);
        }

        private void load(LocalDate end) {
            loadedFrom = end.minusDays(STREAK_WINDOW_DAYS - 1);
            dates.addAll(workoutSessionRepository.findSessionDates(user, loadedFrom, end));
        }

        boolean trained(LocalDate date) {
            if (date.isBefore(loadedFrom)) load(date);
            return dates.contains(date);
        }
    }
}
