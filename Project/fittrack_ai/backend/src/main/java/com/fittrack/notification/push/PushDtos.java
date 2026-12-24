package com.fittrack.notification.push;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.Set;

public final class PushDtos {
    private PushDtos() {}

    /** {@code publicKey} is null while the server has no VAPID keys; clients then hide the switch. */
    public record PushSettingsResponse(String publicKey, List<PushCategory> categories, Set<PushCategory> muted) {}

    public record PushPreferenceRequest(@NotNull Set<@NotNull PushCategory> muted) {}

    public record PushKeys(@NotBlank @Size(max = 120) String p256dh, @NotBlank @Size(max = 60) String auth) {}

    /** Same shape as the browser's PushSubscription.toJSON(). */
    public record PushSubscribeRequest(@NotBlank @Size(max = 1000) String endpoint, @NotNull @Valid PushKeys keys) {}

    public record PushEndpointRequest(@NotBlank @Size(max = 1000) String endpoint) {}

    public record PushTestResponse(boolean sent) {}
}
