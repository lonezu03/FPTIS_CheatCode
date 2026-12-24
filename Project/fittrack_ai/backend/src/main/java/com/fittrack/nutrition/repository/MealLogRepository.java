package com.fittrack.nutrition.repository;

import com.fittrack.nutrition.entity.MealLog;
import com.fittrack.user.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface MealLogRepository extends JpaRepository<MealLog, String> {
    List<MealLog> findByUserAndLogDateOrderByCreatedAtDesc(User user, LocalDate logDate);

    Page<MealLog> findByUserAndLogDateOrderByCreatedAtDesc(
            User user,
            LocalDate logDate,
            Pageable pageable
    );

    List<MealLog> findByUserAndLogDate(User user, LocalDate logDate);

    List<MealLog> findByUserOrderByLogDateDesc(User user);

    Page<MealLog> findByUserOrderByLogDateDescCreatedAtDesc(
            User user,
            Pageable pageable
    );

    List<MealLog> findByUserAndLogDateBetweenOrderByLogDateAsc(
            User user,
            LocalDate fromDate,
            LocalDate toDate
    );

    @Query("""
            select m.logDate as date, coalesce(sum(m.totalCalories), 0.0) as calories, coalesce(sum(m.totalProtein), 0.0) as protein
            from MealLog m where m.user = :user group by m.logDate""")
    List<DailyIntake> sumByDay(@Param("user") User user);

    interface DailyIntake {
        LocalDate getDate();
        double getCalories();
        double getProtein();
    }

    Optional<MealLog> findByIdAndUser(String id, User user);

    Optional<MealLog> findBySourceLunchOrderId(String sourceLunchOrderId);
}

