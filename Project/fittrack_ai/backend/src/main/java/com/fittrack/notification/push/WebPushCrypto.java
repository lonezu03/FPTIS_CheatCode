package com.fittrack.notification.push;

import javax.crypto.Cipher;
import javax.crypto.KeyAgreement;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.io.ByteArrayOutputStream;
import java.math.BigInteger;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.security.interfaces.ECPublicKey;
import java.security.spec.*;
import java.util.Arrays;
import java.util.Base64;

/** Web Push message encryption (RFC 8291, aes128gcm) and P-256 key handling with the JDK only. */
final class WebPushCrypto {
    private static final int RECORD_SIZE = 4096;
    private static final BigInteger CURVE_A;
    private static final BigInteger CURVE_B;
    private static final BigInteger CURVE_P;
    static final ECParameterSpec P256;

    static {
        try {
            AlgorithmParameters parameters = AlgorithmParameters.getInstance("EC");
            parameters.init(new ECGenParameterSpec("secp256r1"));
            P256 = parameters.getParameterSpec(ECParameterSpec.class);
            CURVE_A = P256.getCurve().getA();
            CURVE_B = P256.getCurve().getB();
            CURVE_P = ((ECFieldFp) P256.getCurve().getField()).getP();
        } catch (GeneralSecurityException exception) {
            throw new ExceptionInInitializerError(exception);
        }
    }

    private WebPushCrypto() {}

    static byte[] decode(String base64Url) {
        return Base64.getUrlDecoder().decode(base64Url.replace("=", ""));
    }

    static String encode(byte[] value) {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(value);
    }

    /** Uncompressed point (0x04 || X || Y); rejects points that are not on the curve. */
    static ECPublicKey publicKey(byte[] raw) throws GeneralSecurityException {
        if (raw.length != 65 || raw[0] != 4) throw new InvalidKeyException("Expected an uncompressed P-256 point");
        BigInteger x = new BigInteger(1, Arrays.copyOfRange(raw, 1, 33));
        BigInteger y = new BigInteger(1, Arrays.copyOfRange(raw, 33, 65));
        boolean onCurve = x.compareTo(CURVE_P) < 0 && y.compareTo(CURVE_P) < 0
                && y.multiply(y).mod(CURVE_P).equals(x.pow(3).add(CURVE_A.multiply(x)).add(CURVE_B).mod(CURVE_P));
        if (!onCurve) throw new InvalidKeyException("Point is not on P-256");
        return (ECPublicKey) KeyFactory.getInstance("EC").generatePublic(new ECPublicKeySpec(new ECPoint(x, y), P256));
    }

    static PrivateKey privateKey(byte[] raw) throws GeneralSecurityException {
        return KeyFactory.getInstance("EC").generatePrivate(new ECPrivateKeySpec(new BigInteger(1, raw), P256));
    }

    static byte[] raw(ECPublicKey key) {
        return ByteBuffer.allocate(65).put((byte) 4)
                .put(fixed(key.getW().getAffineX())).put(fixed(key.getW().getAffineY())).array();
    }

    private static byte[] fixed(BigInteger value) {
        byte[] bytes = value.toByteArray();
        byte[] result = new byte[32];
        int length = Math.min(bytes.length, 32);
        System.arraycopy(bytes, bytes.length - length, result, 32 - length, length);
        return result;
    }

    static byte[] encrypt(byte[] plaintext, byte[] userKey, byte[] authSecret) throws GeneralSecurityException {
        KeyPairGenerator generator = KeyPairGenerator.getInstance("EC");
        generator.initialize(new ECGenParameterSpec("secp256r1"));
        KeyPair ephemeral = generator.generateKeyPair();
        byte[] salt = new byte[16];
        new SecureRandom().nextBytes(salt);
        return encrypt(plaintext, userKey, authSecret, ephemeral.getPrivate(), raw((ECPublicKey) ephemeral.getPublic()), salt);
    }

    static byte[] encrypt(byte[] plaintext, byte[] userKey, byte[] authSecret,
                          PrivateKey serverPrivate, byte[] serverPublic, byte[] salt) throws GeneralSecurityException {
        KeyAgreement agreement = KeyAgreement.getInstance("ECDH");
        agreement.init(serverPrivate);
        agreement.doPhase(publicKey(userKey), true);

        byte[] keyInfo = concat("WebPush: info\0".getBytes(StandardCharsets.US_ASCII), userKey, serverPublic);
        byte[] secret = hkdf(authSecret, agreement.generateSecret(), keyInfo, 32);
        byte[] contentKey = hkdf(salt, secret, "Content-Encoding: aes128gcm\0".getBytes(StandardCharsets.US_ASCII), 16);
        byte[] nonce = hkdf(salt, secret, "Content-Encoding: nonce\0".getBytes(StandardCharsets.US_ASCII), 12);

        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(contentKey, "AES"), new GCMParameterSpec(128, nonce));
        byte[] encrypted = cipher.doFinal(concat(plaintext, new byte[]{2}));
        byte[] header = ByteBuffer.allocate(21).put(salt).putInt(RECORD_SIZE).put((byte) serverPublic.length).array();
        return concat(header, serverPublic, encrypted);
    }

    /** HKDF-SHA256 for outputs up to 32 bytes, so a single expand block is enough. */
    private static byte[] hkdf(byte[] salt, byte[] input, byte[] info, int length) throws GeneralSecurityException {
        byte[] pseudoRandomKey = hmac(salt, input);
        return Arrays.copyOf(hmac(pseudoRandomKey, concat(info, new byte[]{1})), length);
    }

    private static byte[] hmac(byte[] key, byte[] value) throws GeneralSecurityException {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(key, "HmacSHA256"));
        return mac.doFinal(value);
    }

    private static byte[] concat(byte[]... parts) {
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        for (byte[] part : parts) output.writeBytes(part);
        return output.toByteArray();
    }
}
