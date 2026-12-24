package com.fittrack.importantdate;

import com.fittrack.user.entity.User;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.time.ZoneId;

/** A day worth remembering. Day, month and year are kept as typed, in the calendar the user chose. */
@Entity
@Table(name = "important_dates", indexes = @Index(name = "idx_important_dates_user", columnList = "user_id"))
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ImportantDate {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(nullable = false, length = 180)
    private String title;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Kind kind;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private CalendarType calendar;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private Repeat repeatRule;

    @Column(nullable = false)
    private Integer dayOfMonth;

    private Integer monthOfYear;

    /** Optional for yearly dates: used to count the age or the number of years. */
    private Integer yearValue;

    /** Days before the date to remind, for example "7,1,0"; empty means no reminder. */
    @Column(nullable = false, length = 40)
    private String remindDays;

    @Column(length = 500)
    private String note;

    @Column(nullable = false)
    private LocalDateTime createdAt;

    @Column(nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    void onCreate() {
        createdAt = LocalDateTime.now(ZoneId.of("Asia/Ho_Chi_Minh"));
        updatedAt = createdAt;
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = LocalDateTime.now(ZoneId.of("Asia/Ho_Chi_Minh"));
    }

    public enum Kind { BIRTHDAY, ANNIVERSARY, MEMORIAL, DOCUMENT, OTHER }

    public enum CalendarType { SOLAR, LUNAR }

    public enum Repeat { NONE, YEARLY, MONTHLY }
}
