package com.fittrack.notification.push;

import com.fittrack.notification.push.PushDtos.*;
import com.fittrack.user.entity.User;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/notifications/push")
@RequiredArgsConstructor
public class PushController {
    private final PushService pushService;

    @GetMapping
    public PushSettingsResponse settings(@AuthenticationPrincipal User user) {
        return pushService.settings(user);
    }

    @PutMapping("/preferences")
    public PushSettingsResponse updatePreferences(
            @AuthenticationPrincipal User user, @Valid @RequestBody PushPreferenceRequest request) {
        return pushService.updatePreferences(user, request.muted());
    }

    @PostMapping("/subscriptions")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void subscribe(@AuthenticationPrincipal User user, @Valid @RequestBody PushSubscribeRequest request) {
        pushService.subscribe(user, request);
    }

    @PostMapping("/subscriptions/remove")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void unsubscribe(@AuthenticationPrincipal User user, @Valid @RequestBody PushEndpointRequest request) {
        pushService.unsubscribe(user, request.endpoint());
    }

    @PostMapping("/test")
    public PushTestResponse test(@AuthenticationPrincipal User user, @Valid @RequestBody PushEndpointRequest request) {
        return pushService.sendTest(user, request.endpoint());
    }
}
