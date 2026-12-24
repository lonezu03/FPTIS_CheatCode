package com.fittrack.notification.email;

/** An in-app notification was created for someone who opted in to email. */
public record NotificationEmailEvent(String email, String fullName, String title, String message) {
}
