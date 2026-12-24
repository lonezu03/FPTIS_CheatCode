package com.fittrack.notification.push;

/** An in-app notification was created and may also be pushed to the recipient's browsers. */
public record PushNotificationEvent(String userId, String type, String title, String message, String referenceId) {
}
