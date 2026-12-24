package com.fittrack.recommendation.entity;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import com.fittrack.user.entity.User;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "weekly_checkins")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class WeeklyCheckIn {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private String id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;
    private LocalDate weekStart;
    private LocalDate weekEnd;
    private String status;
    private Boolean dataSufficient;
    @Column(precision = 6, scale = 2) @JdbcTypeCode(SqlTypes.NUMERIC) private Double confidencePercent;
    private Integer completeDays;
    private Integer workoutDays;
    @Column(precision = 10, scale = 2) @JdbcTypeCode(SqlTypes.NUMERIC) private Double weightChange;
    @Column(precision = 10, scale = 2) @JdbcTypeCode(SqlTypes.NUMERIC) private Double currentCalories;
    @Column(precision = 10, scale = 2) @JdbcTypeCode(SqlTypes.NUMERIC) private Double proposedCalories;
    @Column(precision = 10, scale = 2) @JdbcTypeCode(SqlTypes.NUMERIC) private Double currentProtein;
    @Column(precision = 10, scale = 2) @JdbcTypeCode(SqlTypes.NUMERIC) private Double proposedProtein;
    @Column(length = 1000)
    private String rationale;
    private LocalDateTime createdAt;
    private LocalDateTime decidedAt;

    @PrePersist
    void create() {
        createdAt = LocalDateTime.now();
        if (status == null) status = "PENDING";
    }
}
