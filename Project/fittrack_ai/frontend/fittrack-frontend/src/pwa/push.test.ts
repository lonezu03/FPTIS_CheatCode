import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { removePushSubscription, savePushSubscription } from "@/api/push.api";
import { activeEndpoint, decodeKey, disablePush, enablePush, pausePush, pushSupport, resumePush } from "./push";

vi.mock("@/api/push.api", () => ({ savePushSubscription: vi.fn(), removePushSubscription: vi.fn() }));

const KEY = "AQID-_8";
let subscription: { endpoint: string; options: object; toJSON: () => object; unsubscribe: ReturnType<typeof vi.fn> } | null;
const requestPermission = vi.fn();
const subscribe = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  subscription = null;
  subscribe.mockImplementation(async (options: object) => {
    subscription = { endpoint: "https://push.example/1", options: {}, toJSON: () => ({ endpoint: "https://push.example/1", ...options }), unsubscribe: vi.fn(async () => { subscription = null; }) };
    return subscription;
  });
  requestPermission.mockResolvedValue("granted");
  vi.stubGlobal("Notification", { permission: "granted", requestPermission });
  vi.stubGlobal("PushManager", class {});
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: { getRegistration: async () => ({ pushManager: { getSubscription: async () => subscription, subscribe } }) },
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, "serviceWorker");
});

describe("thông báo đẩy", () => {
  it("giải mã khóa base64url", () => {
    expect([...decodeKey(KEY)]).toEqual([1, 2, 3, 251, 255]);
  });

  it("không báo hỗ trợ khi trình duyệt thiếu Push API", () => {
    Reflect.deleteProperty(navigator, "serviceWorker");
    expect(pushSupport()).toBe("unsupported");
  });

  it("bật rồi tắt trên trình duyệt này", async () => {
    await enablePush("u1", KEY);
    expect(savePushSubscription).toHaveBeenCalledOnce();
    expect(await activeEndpoint("u1")).toBe("https://push.example/1");
    expect(await activeEndpoint("u2")).toBeNull();
    await disablePush();
    expect(removePushSubscription).toHaveBeenCalledWith("https://push.example/1");
    expect(await activeEndpoint("u1")).toBeNull();
  });

  it("từ chối quyền thì không đăng ký", async () => {
    requestPermission.mockResolvedValue("denied");
    await expect(enablePush("u1", KEY)).rejects.toThrow("chưa cho phép");
    expect(subscribe).not.toHaveBeenCalled();
  });

  it("đăng xuất thì ngừng, đăng nhập lại cùng tài khoản thì tiếp tục", async () => {
    await enablePush("u1", KEY);
    await pausePush("u1");
    expect(removePushSubscription).toHaveBeenCalledOnce();
    await resumePush("u1");
    expect(savePushSubscription).toHaveBeenCalledTimes(2);
  });

  it("tài khoản khác đăng nhập thì gỡ đăng ký cũ và không gắn vào tài khoản mới", async () => {
    await enablePush("u1", KEY);
    await resumePush("u2");
    expect(subscription).toBeNull();
    expect(savePushSubscription).toHaveBeenCalledOnce();
  });
});
