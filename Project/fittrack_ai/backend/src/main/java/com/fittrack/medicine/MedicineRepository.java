package com.fittrack.medicine;

import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface MedicineRepository extends JpaRepository<Medicine, String> {
    List<Medicine> findByUserIdOrderByNameAsc(String userId);

    long countByUserId(String userId);

    /** Locked: recording a dose, editing and the reminder job all change the same row. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select medicine from Medicine medicine where medicine.id = :id and medicine.user.id = :userId")
    Optional<Medicine> findOwnedForUpdate(String id, String userId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select medicine from Medicine medicine join fetch medicine.user where medicine.nextRunAt <= :now order by medicine.nextRunAt")
    List<Medicine> findDueForUpdate(LocalDateTime now, Pageable pageable);
}
