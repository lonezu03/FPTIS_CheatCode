// Creates the key pair for browser push notifications. Run once: node scripts/generate-vapid-keys.mjs
// Paste both values into Render > Environment. Never commit the private key.
// Changing the keys later signs every browser out of push, so users must switch it on again.
import { createECDH } from "node:crypto";

const ecdh = createECDH("prime256v1");
ecdh.generateKeys();
const privateKey = Buffer.alloc(32);
ecdh.getPrivateKey().copy(privateKey, 32 - ecdh.getPrivateKey().length);

console.log(`VAPID_PUBLIC_KEY=${ecdh.getPublicKey().toString("base64url")}`);
console.log(`VAPID_PRIVATE_KEY=${privateKey.toString("base64url")}`);
