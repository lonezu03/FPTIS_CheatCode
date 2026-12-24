package com.fittrack.importantdate;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface ImportantDateRepository extends JpaRepository<ImportantDate, String> {
    List<ImportantDate> findByUserIdOrderByCreatedAtAsc(String userId);

    Optional<ImportantDate> findByIdAndUserId(String id, String userId);

    long countByUserId(String userId);

    @Query("select item from ImportantDate item join fetch item.user user where user.active = true and item.remindDays <> ''")
    List<ImportantDate> findAllWithReminder();
}
