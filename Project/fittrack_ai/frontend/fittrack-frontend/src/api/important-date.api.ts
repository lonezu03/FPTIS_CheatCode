import api from "./axios";

export type ImportantDateKind = "BIRTHDAY" | "ANNIVERSARY" | "MEMORIAL" | "DOCUMENT" | "OTHER";
export type ImportantDatePayload = {
  title: string;
  kind: ImportantDateKind;
  calendar: "SOLAR" | "LUNAR";
  repeatRule: "NONE" | "YEARLY" | "MONTHLY";
  day: number;
  month: number | null;
  year: number | null;
  remindDays: number[];
  note: string | null;
};
export type ImportantDate = ImportantDatePayload & { id: string; nextDate: string; daysLeft: number; years: number | null };
export type ImportantDateOccurrence = { id: string; title: string; kind: ImportantDateKind; date: string; years: number | null };

const path = "/important-dates";
export const getImportantDates = async () => (await api.get<ImportantDate[]>(path)).data;
export const getImportantDateOccurrences = async (from: string, to: string) => (await api.get<ImportantDateOccurrence[]>(`${path}/occurrences`, { params: { from, to } })).data;
export const createImportantDate = async (payload: ImportantDatePayload) => (await api.post<ImportantDate>(path, payload)).data;
export const updateImportantDate = async (id: string, payload: ImportantDatePayload) => (await api.put<ImportantDate>(`${path}/${encodeURIComponent(id)}`, payload)).data;
export const deleteImportantDate = async (id: string) => { await api.delete(`${path}/${encodeURIComponent(id)}`); };
