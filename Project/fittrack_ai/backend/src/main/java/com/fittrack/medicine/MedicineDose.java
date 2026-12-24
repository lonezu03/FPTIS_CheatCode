package com.fittrack.medicine;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

/** What the user recorded for one dose. A dose without a row has not been recorded. */
@Entity
@Table(name = "medicine_doses", uniqueConstraints = @UniqueConstraint(name = "uk_medicine_doses_slot",
        columnNames = {"medicine_id", "dose_date", "dose_time"}))
@Getter
@Setter
@NoArgsConstructor
public class MedicineDose {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "medicine_id", nullable = false)
    @OnDelete(action = OnDeleteAction.CASCADE)
    private Medicine medicine;

    @Column(nullable = false)
    private LocalDate doseDate;

    @Column(nullable = false)
    private LocalTime doseTime;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private Status status;

    /** Taken from the stock by this dose, given back when the record is changed. */
    @Column(nullable = false, precision = 8, scale = 2)
    private BigDecimal stockUsed;

    @Column(nullable = false)
    private LocalDateTime recordedAt;

    public enum Status { TAKEN, SKIPPED }
}
