package com.fittrack.notification.push;

import com.fittrack.FittrackBackendApplication;
import com.fittrack.lunch.service.LunchNotificationService;
import com.fittrack.notification.push.PushDtos.PushKeys;
import com.fittrack.notification.push.PushDtos.PushSubscribeRequest;
import com.fittrack.user.entity.User;
import com.fittrack.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.Map;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/** Not transactional: push is sent after commit, so the test needs real commits. */
@SpringBootTest(classes = FittrackBackendApplication.class)
@ActiveProfiles("test")
class PushServiceIntegrationTest {
    @Autowired PushService service;
    @Autowired PushSubscriptionRepository subscriptions;
    @Autowired LunchNotificationService notifications;
    @Autowired UserRepository users;
    @Autowired TransactionTemplate transaction;
    @MockitoBean WebPushClient client;

    @BeforeEach
    void configured() {
        when(client.isConfigured()).thenReturn(true);
        when(client.publicKey()).thenReturn("public-key");
        when(client.send(any(), any())).thenReturn(WebPushClient.Result.SENT);
    }

    @Test
    void sendsAfterCommitWithATargetPageAndHonoursMutedCategories() throws Exception {
        User user = user(true);
        service.subscribe(user, request());
        transaction.executeWithoutResult(status -> {
            notifications.notifyUser(user, "TODO_REMINDER", "Đến giờ", "Nộp báo cáo", "TODO", "todo-1");
            verify(client, never()).send(any(), any());
        });
        assertThat(sentPayload()).containsEntry("title", "Đến giờ").containsEntry("body", "Nộp báo cáo")
                .containsEntry("url", "/todos?todo=todo-1");

        assertThat(service.updatePreferences(user, Set.of(PushCategory.TODO)).muted()).containsExactly(PushCategory.TODO);
        assertThat(service.settings(user).muted()).containsExactly(PushCategory.TODO);
        clearInvocations(client);
        service.deliver(new PushNotificationEvent(user.getId(), "TODO_REMINDER", "Đến giờ", "x", null));
        verify(client, never()).send(any(), any());
        service.deliver(new PushNotificationEvent(user.getId(), "FINANCE_BUDGET", "Ngân sách", "x", null));
        verify(client).send(any(), any());
    }

    @Test
    void rolledBackNotificationsAreNotPushed() {
        User user = user(true);
        service.subscribe(user, request());
        transaction.executeWithoutResult(status -> {
            notifications.notifyUser(user, "TODO_REMINDER", "a", "b", null, null);
            status.setRollbackOnly();
        });
        verify(client, after(300).never()).send(any(), any());
    }

    @Test
    void journalPushHidesThePrompt() {
        User user = user(true);
        service.subscribe(user, request());
        service.deliver(new PushNotificationEvent(user.getId(), "JOURNAL_REMINDER", "Một phút", "Câu hỏi riêng tư", "p"));
        ArgumentCaptor<Map<String, String>> payload = ArgumentCaptor.captor();
        verify(client).send(any(), payload.capture());
        assertThat(payload.getValue().get("body")).doesNotContain("Câu hỏi riêng tư");
        assertThat(payload.getValue()).containsEntry("url", "/journal");
    }

    @Test
    void expiredSubscriptionsAreRemovedAndLockedAccountsReceiveNothing() {
        User user = user(true);
        service.subscribe(user, request());
        when(client.send(any(), any())).thenReturn(WebPushClient.Result.GONE);
        service.deliver(new PushNotificationEvent(user.getId(), "HEALTH_REMINDER", "a", "b", null));
        assertThat(subscriptions.findByUserIdOrderByCreatedAtAsc(user.getId())).isEmpty();

        User locked = user(false);
        service.subscribe(locked, request());
        clearInvocations(client);
        service.deliver(new PushNotificationEvent(locked.getId(), "HEALTH_REMINDER", "a", "b", null));
        verify(client, never()).send(any(), any());
    }

    @Test
    void aBrowserBelongsToOneAccountAndDevicesAreCapped() {
        User first = user(true);
        User second = user(true);
        var shared = request();
        service.subscribe(first, shared);
        service.subscribe(second, shared);
        assertThat(subscriptions.findByUserIdOrderByCreatedAtAsc(first.getId())).isEmpty();
        // Another account cannot remove or test a browser it does not own.
        service.unsubscribe(first, shared.endpoint());
        assertThat(subscriptions.findByUserIdOrderByCreatedAtAsc(second.getId())).hasSize(1);
        assertThatThrownBy(() -> service.sendTest(first, shared.endpoint())).hasMessageContaining("chưa bật thông báo");

        for (int index = 0; index < 12; index++) service.subscribe(second, request());
        assertThat(subscriptions.findByUserIdOrderByCreatedAtAsc(second.getId())).hasSize(10);
        subscriptions.deleteByUserId(second.getId());
        assertThat(subscriptions.findByUserIdOrderByCreatedAtAsc(second.getId())).isEmpty();
    }

    @Test
    void rejectsForeignHostsAndBrokenKeys() {
        User user = user(true);
        var keys = request().keys();
        assertThatThrownBy(() -> service.subscribe(user, new PushSubscribeRequest("https://localhost/x", keys)))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.subscribe(user,
                new PushSubscribeRequest("https://fcm.googleapis.com/x", new PushKeys("abc", keys.auth()))))
                .isInstanceOf(IllegalArgumentException.class);
    }

    private Map<String, String> sentPayload() {
        ArgumentCaptor<Map<String, String>> payload = ArgumentCaptor.captor();
        verify(client, timeout(5_000)).send(any(), payload.capture());
        return payload.getValue();
    }

    private static PushSubscribeRequest request() {
        try {
            return new PushSubscribeRequest("https://fcm.googleapis.com/fcm/send/" + UUID.randomUUID(),
                    new PushKeys(WebPushCryptoTest.newKeys()[0], WebPushCrypto.encode(new byte[16])));
        } catch (Exception exception) {
            throw new IllegalStateException(exception);
        }
    }

    private User user(boolean active) {
        User user = new User();
        user.setEmail(UUID.randomUUID() + "@example.com");
        user.setPassword("test-only");
        user.setActive(active);
        return users.saveAndFlush(user);
    }
}
