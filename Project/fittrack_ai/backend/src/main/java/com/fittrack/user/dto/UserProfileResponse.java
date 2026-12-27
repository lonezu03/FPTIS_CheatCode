package com.fittrack.user.dto;

import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class UserProfileResponse {
    private String id;
    private String email;
    private String fullName;
    private String role;
    private Boolean lunchEnabled;
    private Boolean fitnessEnabled;
    private Boolean healthEnabled;
    private Boolean chatbotEnabled;
    private Boolean todoEnabled;
    private Boolean scheduleEnabled;
    private Boolean quoteEnabled;
    private Boolean financeEnabled;
    private Boolean journalEnabled;
    private Boolean rentalEnabled;
    private Boolean passwordChangeRequired;
    private Boolean assistantConsent;
    private Boolean emailNotificationsEnabled;
    private String gender;
    private Integer age;
    private Double height;
    private Double weight;
    private String goal;
    private String activityLevel;

    private Double bmr;
    private Double tdee;
    private Double targetCalories;
    private Double targetProtein;
    private Double targetCarbs;
    private Double targetFat;
}

