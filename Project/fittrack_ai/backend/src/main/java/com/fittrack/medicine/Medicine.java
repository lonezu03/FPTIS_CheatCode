package com.fittrack.medicine;

import com.fittrack.user.entity.User;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

/** A medicine or vitamin. Without times it is taken when needed. */
@Entity
@Table(name = "medicines", indexes = {
        @Index(name = "idx_medicines_user", columnList = "user_id"),
        @Index(name = "idx_medicines_next_run", columnList = "next_run_at")
})
@Getter
@Setter
@NoArgsConstructor
public class Medicine {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(nullable = false, length = 120)
    private String name;

    /** Units taken each time, for example 1 (viên) or 5 (ml). */
    @Column(nullable = false, precision = 8, scale = 2)
    private BigDecimal amount;

    @Column(nullable = false, length = 20)
    private String unit;

    /** Sorted "HH:mm" values separated by commas; empty means "when needed". */
    @Column(nullable = false, length = 80)
    private String doseTimes;

    @Column(nullable = false, length = 80)
    private String daysOfWeek;

    @Column(nullable = false)
    private LocalDate startDate;

    private LocalDate endDate;

    /** Units left; null when the user does not count them. */
    @Column(precision = 8, scale = 2)
    private BigDecimal stock;

    @Column(length = 300)
    private String note;

    @Column(nullable = false)
    private boolean reminderEnabled;

    /** Doses before this moment belong to an older schedule and never count as missed. */
    @Column(nullable = false)
    private LocalDateTime scheduleSince;

    private LocalDateTime nextRunAt;

    @Column(nullable = false)
    private LocalDateTime createdAt;
}
