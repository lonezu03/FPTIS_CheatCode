package com.fittrack.notification.push;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

public interface PushSubscriptionRepository extends JpaRepository<PushSubscription, String> {
    Optional<PushSubscription> findByEndpoint(String endpoint);

    Optional<PushSubscription> findByEndpointAndUserId(String endpoint, String userId);

    List<PushSubscription> findByUserIdOrderByCreatedAtAsc(String userId);

    /** Locked accounts keep their rows but receive nothing. */
    @Query("select s from PushSubscription s where s.user.id = :userId and s.user.active = true")
    List<PushSubscription> findDeliverable(@Param("userId") String userId);

    @Modifying
    @Transactional
    @Query("delete from PushSubscription s where s.user.id = :userId")
    void deleteByUserId(@Param("userId") String userId);

    @Modifying
    @Transactional
    @Query("delete from PushSubscription s where s.endpoint = :endpoint and s.user.id = :userId")
    void deleteByEndpointAndUserId(@Param("endpoint") String endpoint, @Param("userId") String userId);
}
