package com.fittrack.notification.push;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.PrivateKey;
import java.security.Signature;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/** Sends encrypted messages to browser push services, authenticated with the server's VAPID key pair. */
@Component
@Slf4j
public class WebPushClient {
    public enum Result { SENT, GONE, FAILED }

    /**
     * The endpoint comes from the client, so only known push services may be called;
     * otherwise a user could make the server send requests to arbitrary hosts.
     */
    private static final List<String> ALLOWED_HOSTS = List.of(
            "fcm.googleapis.com", "push.services.mozilla.com", "push.apple.com", "notify.windows.com");
    /** A reminder that cannot be delivered within four hours is no longer useful. */
    private static final int TIME_TO_LIVE_SECONDS = 4 * 60 * 60;

    private final ObjectMapper objectMapper;
    private final String subject;
    private final String publicKey;
    private final PrivateKey privateKey;
    // Redirects stay disabled (the JDK default) so an allowed host cannot forward the request elsewhere.
    private final HttpClient httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();

    public WebPushClient(
            ObjectMapper objectMapper,
            @Value("${app.push.vapid-public-key:}") String publicKey,
            @Value("${app.push.vapid-private-key:}") String privateKey,
            @Value("${app.push.subject:}") String subject
    ) {
        this.objectMapper = objectMapper;
        this.subject = subject == null ? "" : subject.trim();
        PrivateKey parsed = null;
        String advertised = "";
        if (!isBlank(publicKey) && !isBlank(privateKey)) {
            try {
                parsed = matchingPrivateKey(publicKey.trim(), privateKey.trim());
                advertised = WebPushCrypto.encode(WebPushCrypto.decode(publicKey.trim()));
            } catch (GeneralSecurityException | IllegalArgumentException exception) {
                // Never log the configured values.
                log.error("Web Push disabled: the VAPID key pair is invalid ({})", exception.getClass().getSimpleName());
            }
        }
        this.privateKey = parsed;
        this.publicKey = advertised;
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    private static PrivateKey matchingPrivateKey(String publicKey, String privateKey) throws GeneralSecurityException {
        PrivateKey key = WebPushCrypto.privateKey(WebPushCrypto.decode(privateKey));
        byte[] probe = "vapid".getBytes(StandardCharsets.US_ASCII);
        Signature verifier = Signature.getInstance("SHA256withECDSAinP1363Format");
        verifier.initVerify(WebPushCrypto.publicKey(WebPushCrypto.decode(publicKey)));
        verifier.update(probe);
        if (!verifier.verify(sign(key, probe))) throw new GeneralSecurityException("Key pair mismatch");
        return key;
    }

    private static byte[] sign(PrivateKey key, byte[] value) throws GeneralSecurityException {
        Signature signature = Signature.getInstance("SHA256withECDSAinP1363Format");
        signature.initSign(key);
        signature.update(value);
        return signature.sign();
    }

    public boolean isConfigured() {
        return privateKey != null;
    }

    public String publicKey() {
        return publicKey;
    }

    static boolean isAllowedEndpoint(String endpoint) {
        try {
            URI uri = URI.create(endpoint);
            String host = uri.getHost();
            if (!"https".equalsIgnoreCase(uri.getScheme()) || host == null || uri.getUserInfo() != null
                    || (uri.getPort() != -1 && uri.getPort() != 443)) return false;
            String name = host.toLowerCase(Locale.ROOT);
            return ALLOWED_HOSTS.stream().anyMatch(allowed -> name.equals(allowed) || name.endsWith("." + allowed));
        } catch (IllegalArgumentException exception) {
            return false;
        }
    }

    public Result send(PushSubscription subscription, Map<String, String> payload) {
        if (!isConfigured() || !isAllowedEndpoint(subscription.getEndpoint())) return Result.FAILED;
        URI endpoint = URI.create(subscription.getEndpoint());
        try {
            byte[] body = WebPushCrypto.encrypt(
                    objectMapper.writeValueAsBytes(payload),
                    WebPushCrypto.decode(subscription.getP256dh()),
                    WebPushCrypto.decode(subscription.getAuthSecret()));
            HttpRequest request = HttpRequest.newBuilder(endpoint)
                    .timeout(Duration.ofSeconds(10))
                    .header("Authorization", authorization(endpoint, Instant.now()))
                    .header("Content-Encoding", "aes128gcm")
                    .header("Content-Type", "application/octet-stream")
                    .header("TTL", String.valueOf(TIME_TO_LIVE_SECONDS))
                    .POST(HttpRequest.BodyPublishers.ofByteArray(body))
                    .build();
            int status = httpClient.send(request, HttpResponse.BodyHandlers.discarding()).statusCode();
            if (status >= 200 && status < 300) return Result.SENT;
            if (status == 404 || status == 410) return Result.GONE;
            log.warn("Push service {} answered HTTP {}", endpoint.getHost(), status);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
        } catch (IOException | GeneralSecurityException | RuntimeException exception) {
            // The endpoint is a capability URL: log the host only.
            log.warn("Push to {} failed: {}", endpoint.getHost(), exception.getClass().getSimpleName());
        }
        return Result.FAILED;
    }

    /** RFC 8292: a short-lived ES256 token bound to the push service origin. */
    String authorization(URI endpoint, Instant now) throws GeneralSecurityException {
        Map<String, Object> claims = new LinkedHashMap<>();
        claims.put("aud", "https://" + endpoint.getHost());
        claims.put("exp", now.plus(Duration.ofHours(12)).getEpochSecond());
        if (!subject.isEmpty()) claims.put("sub", subject);
        String unsigned = WebPushCrypto.encode("{\"typ\":\"JWT\",\"alg\":\"ES256\"}".getBytes(StandardCharsets.UTF_8))
                + "." + WebPushCrypto.encode(objectMapper.writeValueAsBytes(claims));
        String signature = WebPushCrypto.encode(sign(privateKey, unsigned.getBytes(StandardCharsets.US_ASCII)));
        return "vapid t=" + unsigned + "." + signature + ", k=" + publicKey;
    }
}
