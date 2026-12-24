package com.fittrack.notification.push;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

/** Groups of notification types a user can switch on or off for push. */
public enum PushCategory {
    LUNCH, TODO, SCHEDULE, HEALTH, FINANCE, JOURNAL, SYSTEM;

    public static PushCategory of(String type) {
        if (type.startsWith("TODO_")) return TODO;
        if (type.startsWith("SCHEDULE_") || type.startsWith("IMPORTANT_DATE_") || type.startsWith("TRAINING_")) return SCHEDULE;
        if (type.startsWith("HEALTH_") || type.startsWith("PANTRY_") || type.startsWith("MEDICINE_")) return HEALTH;
        if (type.startsWith("FINANCE_")) return FINANCE;
        if (type.startsWith("JOURNAL_")) return JOURNAL;
        if (type.startsWith("LUNCH_") || type.startsWith("PAYMENT_")) return LUNCH;
        return SYSTEM;
    }

    /** Page opened by the notification; always a path inside the web app. */
    static String path(String type, String referenceId) {
        String id = referenceId == null ? "" : URLEncoder.encode(referenceId, StandardCharsets.UTF_8);
        if (type.startsWith("PANTRY_")) return "/pantry";
        if (type.startsWith("IMPORTANT_DATE_")) return "/important-dates";
        if (type.startsWith("MEDICINE_")) return "/medicines";
        if (type.startsWith("TRAINING_")) return id.isEmpty() ? "/workouts" : "/workouts?appointment=" + id;
        if (type.equals("PAYMENT_REQUEST")) return "/admin/lunch?tab=payments";
        if (type.startsWith("PAYMENT_")) return "/lunch?tab=payment";
        if (type.equals("MODULE_ACCESS_REQUEST")) return "/admin/users";
        return switch (of(type)) {
            case TODO -> id.isEmpty() ? "/todos" : "/todos?todo=" + id;
            case SCHEDULE -> id.isEmpty() ? "/schedule" : "/schedule?event=" + id;
            case HEALTH -> "/health";
            case FINANCE -> "/finance";
            case JOURNAL -> "/journal";
            case LUNCH -> "/lunch";
            case SYSTEM -> "/dashboard";
        };
    }
}
