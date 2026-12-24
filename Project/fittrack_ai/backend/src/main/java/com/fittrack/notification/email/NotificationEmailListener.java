package com.fittrack.notification.email;

import com.fittrack.auth.service.ApplicationMailService;
import jakarta.annotation.PreDestroy;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

/**
 * Emails a notification only after it is committed and outside the request: a slow mail provider must not
 * hold a database connection, keep a lunch menu locked, or announce something that was rolled back.
 */
@Component
@RequiredArgsConstructor
@Slf4j
class NotificationEmailListener {
    private final ApplicationMailService mailService;
    private final ThreadPoolExecutor executor = createExecutor();

    private static ThreadPoolExecutor createExecutor() {
        var pool = new ThreadPoolExecutor(2, 2, 30, TimeUnit.SECONDS, new LinkedBlockingQueue<>(2_000), task -> {
            Thread thread = new Thread(task, "notification-email");
            thread.setDaemon(true);
            return thread;
        });
        pool.allowCoreThreadTimeOut(true);
        return pool;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void onNotification(NotificationEmailEvent event) {
        if (!mailService.isEnabled()) return;
        try {
            executor.execute(() -> {
                try {
                    mailService.sendNotificationEmail(event.email(), event.fullName(), event.title(), event.message());
                } catch (RuntimeException exception) {
                    log.warn("Notification email failed: {}", exception.getClass().getSimpleName());
                }
            });
        } catch (RejectedExecutionException exception) {
            log.warn("Notification email queue is full; dropped one message");
        }
    }

    /** Gives queued messages a moment to leave when a new version is deployed. */
    @PreDestroy
    void shutdown() throws InterruptedException {
        executor.shutdown();
        if (!executor.awaitTermination(10, TimeUnit.SECONDS)) {
            log.warn("Stopped with {} notification emails unsent", executor.getQueue().size());
        }
    }
}
