import api from "./axios";

export type PushCategory = "LUNCH" | "TODO" | "SCHEDULE" | "HEALTH" | "FINANCE" | "JOURNAL" | "SYSTEM";
/** `publicKey` is null while the server has no push keys. */
export type PushSettings = { publicKey: string | null; categories: PushCategory[]; muted: PushCategory[] };

export const getPushSettings = async () => (await api.get<PushSettings>("/notifications/push")).data;
export const updatePushPreferences = async (muted: PushCategory[]) =>
  (await api.put<PushSettings>("/notifications/push/preferences", { muted })).data;
export const savePushSubscription = async (subscription: PushSubscriptionJSON) => {
  await api.post("/notifications/push/subscriptions", { endpoint: subscription.endpoint, keys: subscription.keys });
};
export const removePushSubscription = async (endpoint: string) => {
  await api.post("/notifications/push/subscriptions/remove", { endpoint });
};
export const sendTestPush = async (endpoint: string) =>
  (await api.post<{ sent: boolean }>("/notifications/push/test", { endpoint })).data;
