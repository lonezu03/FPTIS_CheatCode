import { removePushSubscription, savePushSubscription } from "@/api/push.api";

/** Which account switched push on in this browser; a shared browser must not leak to the next account. */
const OWNER_KEY = "ancai-push-owner";

const owner = {
  get: () => {
    try {
      return localStorage.getItem(OWNER_KEY);
    } catch {
      return null;
    }
  },
  set: (userId: string | null) => {
    try {
      if (userId) localStorage.setItem(OWNER_KEY, userId);
      else localStorage.removeItem(OWNER_KEY);
    } catch {
      /* Without storage push still works; it just has to be enabled again after signing in. */
    }
  },
};

export type PushSupport = "supported" | "needs-install" | "unsupported";

export function pushSupport(): PushSupport {
  if ("serviceWorker" in navigator && "PushManager" in window && "Notification" in window) return "supported";
  // iOS exposes push only to a site added to the home screen.
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
    ? "needs-install"
    : "unsupported";
}

async function currentSubscription(): Promise<PushSubscription | null> {
  if (pushSupport() !== "supported") return null;
  // getRegistration() answers at once; serviceWorker.ready would wait forever without a worker (dev mode).
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager.getSubscription()) ?? null;
}

/** Endpoint of this browser when `userId` has push switched on here. */
export async function activeEndpoint(userId: string): Promise<string | null> {
  if (owner.get() !== userId || !("Notification" in window) || Notification.permission !== "granted") return null;
  return (await currentSubscription())?.endpoint ?? null;
}

export function decodeKey(base64Url: string): Uint8Array<ArrayBuffer> {
  const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

const sameKey = (current: ArrayBuffer | null | undefined, wanted: Uint8Array) => {
  if (!current || current.byteLength !== wanted.length) return false;
  const bytes = new Uint8Array(current);
  return wanted.every((value, index) => value === bytes[index]);
};

/** Must run from a click: browsers ignore permission requests without one. */
export async function enablePush(userId: string, publicKey: string): Promise<string> {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") throw new Error("Bạn chưa cho phép thông báo. Hãy bật lại trong cài đặt trang của trình duyệt.");
  const registration = await navigator.serviceWorker.getRegistration();
  if (!registration) throw new Error("Trang chưa sẵn sàng nhận thông báo. Hãy tải lại trang rồi thử lại.");

  const key = decodeKey(publicKey);
  let subscription = await registration.pushManager.getSubscription();
  if (subscription && !sameKey(subscription.options.applicationServerKey, key)) {
    await subscription.unsubscribe();
    subscription = null;
  }
  subscription ??= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  await savePushSubscription(subscription.toJSON());
  owner.set(userId);
  return subscription.endpoint;
}

export async function disablePush(): Promise<void> {
  const subscription = await currentSubscription();
  if (subscription) {
    await removePushSubscription(subscription.endpoint);
    await subscription.unsubscribe();
  }
  owner.set(null);
}

/** Signing out stops push in this browser; it resumes when the same account signs in again. */
export async function pausePush(userId: string): Promise<void> {
  const endpoint = await activeEndpoint(userId);
  if (endpoint) await removePushSubscription(endpoint);
}

/**
 * After sign-in: re-register the browser of the account that had push on, in case the server lost it.
 * When another account signs in, the previous owner's subscription is dropped from this browser.
 */
export async function resumePush(userId: string): Promise<void> {
  const previous = owner.get();
  if (previous && previous !== userId) {
    await (await currentSubscription())?.unsubscribe();
    owner.set(null);
    return;
  }
  if (!previous || !("Notification" in window) || Notification.permission !== "granted") return;
  const subscription = await currentSubscription();
  if (subscription) await savePushSubscription(subscription.toJSON());
}
