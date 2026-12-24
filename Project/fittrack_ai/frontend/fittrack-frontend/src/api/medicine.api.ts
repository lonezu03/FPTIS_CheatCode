import api from "./axios";

export type DoseStatus = "TAKEN" | "SKIPPED";
export type WeekDay = "MONDAY" | "TUESDAY" | "WEDNESDAY" | "THURSDAY" | "FRIDAY" | "SATURDAY" | "SUNDAY";
export type MedicinePayload = {
  name: string;
  amount: number;
  unit: string;
  /** "HH:mm"; an empty list means "when needed". */
  times: string[];
  daysOfWeek: WeekDay[];
  startDate: string;
  endDate: string | null;
  stock: number | null;
  note: string | null;
  reminderEnabled: boolean;
};
export type Medicine = MedicinePayload & { id: string; stockDays: number | null; finished: boolean; dueDoses: number; takenDoses: number };
export type MedicineDose = { medicineId: string; name: string; amount: number; unit: string; date: string; time: string; status: DoseStatus | null; late: boolean };

const path = "/medicines";
export const getMedicines = async () => (await api.get<Medicine[]>(path)).data;
export const getMedicineDoses = async (from: string, to: string) => (await api.get<MedicineDose[]>(`${path}/doses`, { params: { from, to } })).data;
export const createMedicine = async (payload: MedicinePayload) => (await api.post<Medicine>(path, payload)).data;
export const updateMedicine = async (id: string, payload: MedicinePayload) => (await api.put<Medicine>(`${path}/${encodeURIComponent(id)}`, payload)).data;
export const deleteMedicine = async (id: string) => { await api.delete(`${path}/${encodeURIComponent(id)}`); };
export const recordMedicineDose = async ({ medicineId, date, time, status }: Pick<MedicineDose, "medicineId" | "date" | "time" | "status">) =>
  (await api.put<Medicine>(`${path}/${encodeURIComponent(medicineId)}/doses`, { date, time, status })).data;
