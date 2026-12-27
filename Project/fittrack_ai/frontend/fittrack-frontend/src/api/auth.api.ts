import api, { refreshSession } from "./axios";

export type AuthResponse = {
  token: string;
  tokenType: string;
  userId: string;
  email: string;
  fullName: string;
  role: "USER" | "ADMIN";
  lunchEnabled: boolean;
  fitnessEnabled: boolean;
  healthEnabled: boolean;
  chatbotEnabled: boolean;
  todoEnabled: boolean;
  scheduleEnabled: boolean;
  quoteEnabled: boolean;
  financeEnabled: boolean;
  journalEnabled: boolean;
  rentalEnabled?: boolean;
  passwordChangeRequired: boolean;
};

export type RegistrationResponse = {
  email: string;
  message: string;
  verificationRequired: boolean;
  emailSent: boolean;
};

export const loginApi = async (email: string, password: string): Promise<AuthResponse> => {
  const response = await api.post("/auth/login", { email, password });

  return response.data;
};

export const registerApi = async (payload: {
  email: string;
  password: string;
  fullName: string;
  height?: number;
  weight?: number;
  goal?: string;
}): Promise<RegistrationResponse> => {
  const response = await api.post("/auth/register", payload);

  return response.data;
};

export const verifyEmailApi = async (token: string): Promise<void> => {
  await api.post("/auth/verify-email", { token });
};

export const resendVerificationApi = async (email: string): Promise<void> => {
  await api.post("/auth/resend-verification", { email });
};

export const forgotPasswordApi = async (email: string): Promise<void> => {
  await api.post("/auth/forgot-password", { email });
};

export const resetPasswordApi = async (
  email: string,
  otp: string,
  newPassword: string,
): Promise<void> => {
  await api.post("/auth/reset-password", { email, otp, newPassword });
};

/** Retries transient failures and serialises refreshes across tabs; see session-refresh.ts. */
export const refreshSessionApi = async (): Promise<AuthResponse> => (await refreshSession()) as AuthResponse;

export const logoutApi = async (): Promise<void> => {
  await api.post("/auth/logout", {});
};

export const changePasswordApi = async (
  currentPassword: string,
  newPassword: string,
): Promise<AuthResponse> => {
  const response = await api.post("/auth/change-password", { currentPassword, newPassword });
  return response.data;
};
