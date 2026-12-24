package com.fittrack.notification.push;

import com.fittrack.common.exception.ResourceNotFoundException;
import com.fittrack.notification.push.PushDtos.*;
import com.fittrack.user.entity.User;
import com.fittrack.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.GeneralSecurityException;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class PushService {
    private static final int MAX_DEVICES = 10;
    private static final int MAX_BODY_LENGTH = 300;

    private final PushSubscriptionRepository subscriptions;
    private final PushPreferenceRepository preferences;
    private final UserRepository users;
    private final WebPushClient client;

    @Transactional(readOnly = true)
    public PushSettingsResponse settings(User user) {
        return new PushSettingsResponse(
                client.isConfigured() ? client.publicKey() : null,
                List.of(PushCategory.values()),
                muted(user.getId()));
    }

    @Transactional
    public PushSettingsResponse updatePreferences(User user, Set<PushCategory> muted) {
        String value = muted.stream().sorted().map(Enum::name).collect(Collectors.joining(","));
        PushPreference preference = preferences.findById(user.getId())
                .orElseGet(() -> new PushPreference(user.getId(), ""));
        preference.setMutedCategories(value);
        preferences.save(preference);
        return new PushSettingsResponse(
                client.isConfigured() ? client.publicKey() : null, List.of(PushCategory.values()), new TreeSet<>(muted));
    }

    @Transactional
    public void subscribe(User user, PushSubscribeRequest request) {
        if (!WebPushClient.isAllowedEndpoint(request.endpoint())) {
            throw new IllegalArgumentException("Trình duyệt này dùng dịch vụ thông báo chưa được hỗ trợ");
        }
        try {
            WebPushCrypto.publicKey(WebPushCrypto.decode(request.keys().p256dh()));
            if (WebPushCrypto.decode(request.keys().auth()).length != 16) throw new IllegalArgumentException();
        } catch (GeneralSecurityException | IllegalArgumentException exception) {
            throw new IllegalArgumentException("Thông tin đăng ký thông báo không hợp lệ");
        }
        // A browser has one endpoint: when another account signs in there, the endpoint moves to that account.
        PushSubscription subscription = subscriptions.findByEndpoint(request.endpoint()).orElseGet(PushSubscription::new);
        subscription.setUser(users.getReferenceById(user.getId()));
        subscription.setEndpoint(request.endpoint());
        subscription.setP256dh(request.keys().p256dh());
        subscription.setAuthSecret(request.keys().auth());
        subscriptions.saveAndFlush(subscription);

        List<PushSubscription> mine = subscriptions.findByUserIdOrderByCreatedAtAsc(user.getId());
        mine.stream()
                .filter(item -> !item.getId().equals(subscription.getId()))
                .limit(Math.max(0, mine.size() - MAX_DEVICES))
                .forEach(subscriptions::delete);
    }

    @Transactional
    public void unsubscribe(User user, String endpoint) {
        subscriptions.deleteByEndpointAndUserId(endpoint, user.getId());
    }

    /** Sends a sample to the calling browser only, so the user can check the whole path. */
    public PushTestResponse sendTest(User user, String endpoint) {
        PushSubscription subscription = subscriptions.findByEndpointAndUserId(endpoint, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Trình duyệt này chưa bật thông báo"));
        return new PushTestResponse(deliver(user.getId(), subscription, Map.of(
                "title", "Thông báo đẩy đã hoạt động",
                "body", "AnCai sẽ báo cho bạn ở đây, kể cả khi đã đóng trang.",
                "url", "/profile",
                "tag", "push-test")));
    }

    /** Runs outside the business transaction; each repository call uses its own short one. */
    void deliver(PushNotificationEvent event) {
        List<PushSubscription> targets = subscriptions.findDeliverable(event.userId());
        if (targets.isEmpty()) return;
        PushCategory category = PushCategory.of(event.type());
        if (muted(event.userId()).contains(category)) return;

        // Journal prompts are private: a lock screen must not show them.
        String body = category == PushCategory.JOURNAL ? "Mở AnCai để viết vài dòng hôm nay." : shorten(event.message());
        Map<String, String> payload = new LinkedHashMap<>();
        payload.put("title", event.title());
        payload.put("body", body);
        payload.put("url", PushCategory.path(event.type(), event.referenceId()));
        for (PushSubscription target : targets) deliver(event.userId(), target, payload);
    }

    private boolean deliver(String userId, PushSubscription target, Map<String, String> payload) {
        WebPushClient.Result result = client.send(target, payload);
        // The browser removed this subscription for good.
        if (result == WebPushClient.Result.GONE) subscriptions.deleteByEndpointAndUserId(target.getEndpoint(), userId);
        return result == WebPushClient.Result.SENT;
    }

    private Set<PushCategory> muted(String userId) {
        Set<PushCategory> result = new TreeSet<>();
        preferences.findById(userId).ifPresent(preference -> {
            for (String name : preference.getMutedCategories().split(",")) {
                Arrays.stream(PushCategory.values()).filter(item -> item.name().equals(name)).forEach(result::add);
            }
        });
        return result;
    }

    private static String shorten(String text) {
        return text.length() <= MAX_BODY_LENGTH ? text : text.substring(0, MAX_BODY_LENGTH - 1) + "…";
    }
}
