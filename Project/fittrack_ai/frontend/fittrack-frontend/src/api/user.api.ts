import api from "./axios";

export type UserProfile = {
  id: string;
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
  assistantConsent: boolean;
  emailNotificationsEnabled: boolean;
  gender: string;
  age: number | null;
  height: number | null;
  weight: number | null;
  goal: string;
  activityLevel: string;
  bmr: number;
  tdee: number;
  targetCalories: number;
  targetProtein: number;
  targetCarbs: number;
  targetFat: number;
};

export const getProfile = async (): Promise<UserProfile> => {
  const response = await api.get("/users/me");

  return response.data;
};

export const updateProfile = async (payload: Partial<UserProfile>): Promise<UserProfile> => {
  const response = await api.put("/users/me", payload);

  return response.data;
};
