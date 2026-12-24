package com.fittrack.healthconnect.repository;

import com.fittrack.healthconnect.entity.HealthConnectRecord;
import com.fittrack.user.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface HealthConnectRecordRepository extends JpaRepository<HealthConnectRecord, String> {
    @Query("select r.externalId from HealthConnectRecord r where r.user = :user and r.provider = :provider and r.externalId in :ids")
    List<String> findKnownExternalIds(@Param("user") User user, @Param("provider") String provider,
                                      @Param("ids") Collection<String> ids);
    List<HealthConnectRecord> findByUserAndStartAtBetweenOrderByStartAtDesc(
            User user, LocalDateTime from, LocalDateTime to
    );
}
