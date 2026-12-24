package com.fittrack.notification.push;

import org.junit.jupiter.api.Test;
import tools.jackson.databind.ObjectMapper;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.InvalidKeyException;
import java.security.KeyPairGenerator;
import java.security.Signature;
import java.security.interfaces.ECPrivateKey;
import java.security.interfaces.ECPublicKey;
import java.security.spec.ECGenParameterSpec;
import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class WebPushCryptoTest {

    /** Worked example from RFC 8291, appendix A. */
    @Test
    void matchesTheRfc8291Example() throws Exception {
        byte[] result = WebPushCrypto.encrypt(
                "When I grow up, I want to be a watermelon".getBytes(StandardCharsets.UTF_8),
                WebPushCrypto.decode("BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4"),
                WebPushCrypto.decode("BTBZMqHH6r4Tts7J_aSIgg"),
                WebPushCrypto.privateKey(WebPushCrypto.decode("yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw")),
                WebPushCrypto.decode("BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8"),
                WebPushCrypto.decode("DGv6ra1nlYgDCS1FRnbzlw"));

        assertThat(WebPushCrypto.encode(result)).isEqualTo(
                "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_"
                        + "yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN");
    }

    @Test
    void rejectsPointsOutsideTheCurve() {
        byte[] point = new byte[65];
        point[0] = 4;
        point[64] = 1;
        assertThatThrownBy(() -> WebPushCrypto.publicKey(point)).isInstanceOf(InvalidKeyException.class);
    }

    @Test
    void signsVapidTokensThatThePublicKeyVerifies() throws Exception {
        String[] keys = newKeys();
        var client = new WebPushClient(new ObjectMapper(), keys[0], keys[1], "https://example.com");
        assertThat(client.isConfigured()).isTrue();

        String header = client.authorization(URI.create("https://fcm.googleapis.com/fcm/send/abc"), Instant.ofEpochSecond(1_000_000));
        assertThat(header).startsWith("vapid t=").endsWith(", k=" + keys[0]);
        String[] token = header.substring("vapid t=".length(), header.indexOf(", k=")).split("\\.");
        assertThat(new String(WebPushCrypto.decode(token[1]), StandardCharsets.UTF_8))
                .isEqualTo("{\"aud\":\"https://fcm.googleapis.com\",\"exp\":1043200,\"sub\":\"https://example.com\"}");
        Signature verifier = Signature.getInstance("SHA256withECDSAinP1363Format");
        verifier.initVerify(WebPushCrypto.publicKey(WebPushCrypto.decode(keys[0])));
        verifier.update((token[0] + "." + token[1]).getBytes(StandardCharsets.US_ASCII));
        assertThat(verifier.verify(WebPushCrypto.decode(token[2]))).isTrue();
    }

    @Test
    void staysDisabledWithoutAValidKeyPair() throws Exception {
        String[] first = newKeys();
        String[] second = newKeys();
        assertThat(new WebPushClient(new ObjectMapper(), "", "", "").isConfigured()).isFalse();
        assertThat(new WebPushClient(new ObjectMapper(), "abc", "def", "").isConfigured()).isFalse();
        assertThat(new WebPushClient(new ObjectMapper(), first[0], second[1], "").isConfigured()).isFalse();
    }

    @Test
    void onlyCallsKnownPushServices() {
        assertThat(WebPushClient.isAllowedEndpoint("https://fcm.googleapis.com/fcm/send/x")).isTrue();
        assertThat(WebPushClient.isAllowedEndpoint("https://updates.push.services.mozilla.com/wpush/v2/x")).isTrue();
        assertThat(WebPushClient.isAllowedEndpoint("https://web.push.apple.com/x")).isTrue();
        assertThat(WebPushClient.isAllowedEndpoint("https://sg2p.notify.windows.com/w/?token=x")).isTrue();
        for (String endpoint : new String[]{
                "http://fcm.googleapis.com/x", "https://localhost/x", "https://169.254.169.254/latest",
                "https://fcm.googleapis.com.evil.test/x", "https://evilfcm.googleapis.com.test/x",
                "https://fcm.googleapis.com:8443/x", "https://fcm.googleapis.com@evil.test/x", "not a url"}) {
            assertThat(WebPushClient.isAllowedEndpoint(endpoint)).as(endpoint).isFalse();
        }
    }

    static String[] newKeys() throws Exception {
        KeyPairGenerator generator = KeyPairGenerator.getInstance("EC");
        generator.initialize(new ECGenParameterSpec("secp256r1"));
        var pair = generator.generateKeyPair();
        return new String[]{
                WebPushCrypto.encode(WebPushCrypto.raw((ECPublicKey) pair.getPublic())),
                WebPushCrypto.encode(((ECPrivateKey) pair.getPrivate()).getS().toByteArray())};
    }
}
