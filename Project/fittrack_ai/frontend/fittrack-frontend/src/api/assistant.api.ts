import api from "./axios";

export type AssistantRole = "user" | "assistant";

export type AssistantApiMessage = {
  role: AssistantRole;
  content: string;
};

export type AssistantProposedAction = {
  type: "create_workout_session" | "create_meal_log" | "create_lunch_order";
  arguments: Record<string, unknown>;
  summary: string;
};

export type AssistantChatResponse = {
  reply: string;
  proposedAction: AssistantProposedAction | null;
  model: string;
};

export type AssistantExecuteResponse = {
  type: AssistantProposedAction["type"];
  message: string;
  result: unknown;
};

export type AssistantPrivacyResponse = {
  consented: boolean;
  consentedAt: string | null;
  dataCategories: string[];
  retentionPolicy: string;
  chatProvider?: "gemini" | "xingchi";
};

export async function chatWithAssistant(
  messages: AssistantApiMessage[],
  xingchiConsent = false,
): Promise<AssistantChatResponse> {
  const response = await api.post<AssistantChatResponse>("/assistant/chat", { messages, xingchiConsent });
  return response.data;
}

export async function executeAssistantAction(
  action: AssistantProposedAction,
): Promise<AssistantExecuteResponse> {
  const response = await api.post<AssistantExecuteResponse>("/assistant/actions/execute", {
    type: action.type,
    arguments: action.arguments,
  });
  return response.data;
}

export async function getAssistantPrivacy(): Promise<AssistantPrivacyResponse> {
  const response = await api.get<AssistantPrivacyResponse>("/assistant/privacy");
  return response.data;
}

export async function updateAssistantPrivacy(
  consented: boolean,
): Promise<AssistantPrivacyResponse> {
  const response = await api.put<AssistantPrivacyResponse>("/assistant/privacy", { consented });
  return response.data;
}

export async function deleteAssistantHistory(): Promise<void> {
  await api.delete("/assistant/history");
}
