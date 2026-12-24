package com.fittrack.notification.push;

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
 * Pushes a notification only after it is committed, on a small background pool, so a slow or
 * failing push service never delays or rolls back the business operation.
 */
@Component
@RequiredArgsConstructor
@Slf4j
class PushNotificationListener {
    private final PushService pushService;
    private final WebPushClient client;
    private final ThreadPoolExecutor executor = createExecutor();

    private static ThreadPoolExecutor createExecutor() {
        var pool = new ThreadPoolExecutor(2, 2, 30, TimeUnit.SECONDS, new LinkedBlockingQueue<>(2_000), task -> {
            Thread thread = new Thread(task, "web-push");
            thread.setDaemon(true);
            return thread;
        });
        pool.allowCoreThreadTimeOut(true);
        return pool;
    }

    // broadcastMenuAvailable saves without an outer transaction, hence fallbackExecution.
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void onNotification(PushNotificationEvent event) {
        if (!client.isConfigured()) return;
        try {
            executor.execute(() -> {
                try {
                    pushService.deliver(event);
                } catch (RuntimeException exception) {
                    log.warn("Push delivery failed for type {}: {}", event.type(), exception.getClass().getSimpleName());
                }
            });
        } catch (RejectedExecutionException exception) {
            log.warn("Push queue is full; dropped a notification of type {}", event.type());
        }
    }

    @PreDestroy
    void shutdown() {
        executor.shutdown();
    }
}
