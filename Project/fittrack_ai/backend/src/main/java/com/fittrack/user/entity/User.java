package com.fittrack.user.entity;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "users")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private String id;

    @Column(nullable = false, unique = true)
    private String email;

    @Column(nullable = false)
    private String password;

    private String fullName;

    private String gender;

    private Integer age;

    private Double height;

    private Double weight;

    @Column(precision = 10, scale = 2) @JdbcTypeCode(SqlTypes.NUMERIC) private Double calorieTargetOverride;

    @Column(precision = 10, scale = 2) @JdbcTypeCode(SqlTypes.NUMERIC) private Double proteinTargetOverride;

    private String goal;

    private String activityLevel;

    private String role;

    @Column(nullable = false, columnDefinition = "boolean default true")
    private Boolean active;

    @Column(nullable = false, columnDefinition = "boolean default true")
    private Boolean emailVerified;

    @Column(nullable = false, columnDefinition = "boolean default false")
    private Boolean lunchEnabled;

    @Column(nullable = false, columnDefinition = "boolean default true")
    private Boolean fitnessEnabled;

    @Column(nullable = false, columnDefinition = "boolean default true")
    private Boolean healthEnabled;

    @Column(nullable = false, columnDefinition = "boolean default true")
    private Boolean chatbotEnabled;

    @Column(nullable = false, columnDefinition = "boolean default true")
    private Boolean todoEnabled;

    @Column(nullable = false, columnDefinition = "boolean default true")
    private Boolean scheduleEnabled;

    @Column(nullable = false, columnDefinition = "boolean default true")
    private Boolean quoteEnabled;

    @Column(nullable = false, columnDefinition = "boolean default true")
    private Boolean financeEnabled;

    @Column(nullable = false, columnDefinition = "boolean default true")
    private Boolean journalEnabled;

    @Column(nullable = false, columnDefinition = "boolean default false")
    private Boolean rentalEnabled;

    @Column(nullable = false, columnDefinition = "boolean default false")
    private Boolean passwordChangeRequired;

    @Column(nullable = false, columnDefinition = "bigint default 0")
    private Long tokenVersion;

    @Column(nullable = false, columnDefinition = "boolean default false")
    private Boolean assistantConsent;

    private LocalDateTime assistantConsentAt;

    @Column(nullable = false, columnDefinition = "boolean default false")
    private Boolean emailNotificationsEnabled;

    private LocalDateTime createdAt;

    private LocalDateTime deletedAt;

    @PrePersist
    public void onCreate() {
        this.createdAt = LocalDateTime.now();

        if (this.role == null) {
            this.role = "USER";
        }

        if (this.active == null) {
            this.active = true;
        }

        if (this.emailVerified == null) {
            this.emailVerified = true;
        }

        if (this.lunchEnabled == null) {
            this.lunchEnabled = false;
        }

        if (this.fitnessEnabled == null) {
            this.fitnessEnabled = true;
        }

        if (this.healthEnabled == null) {
            this.healthEnabled = true;
        }

        if (this.chatbotEnabled == null) {
            this.chatbotEnabled = true;
        }

        if (this.todoEnabled == null) {
            this.todoEnabled = true;
        }

        if (this.scheduleEnabled == null) {
            this.scheduleEnabled = true;
        }

        if (this.quoteEnabled == null) {
            this.quoteEnabled = true;
        }
        if (this.financeEnabled == null) {
            this.financeEnabled = true;
        }
        if (this.journalEnabled == null) {
            this.journalEnabled = true;
        }
        if (this.rentalEnabled == null) {
            this.rentalEnabled = false;
        }

        if (this.passwordChangeRequired == null) {
            this.passwordChangeRequired = false;
        }

        if (this.tokenVersion == null) {
            this.tokenVersion = 0L;
        }

        if (this.assistantConsent == null) {
            this.assistantConsent = false;
        }

        if (this.emailNotificationsEnabled == null) {
            this.emailNotificationsEnabled = false;
        }
    }
}
