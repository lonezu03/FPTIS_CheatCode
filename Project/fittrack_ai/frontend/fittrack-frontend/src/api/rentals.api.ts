import api from "./axios";

export type Grant = "rooms" | "contracts" | "readings" | "invoices" | "payments" | "notifications";
export type Property = {
  id: string;
  version: number;
  name: string;
  address: string | null;
  role: "OWNER" | "STAFF" | "TENANT";
  permissions: Grant[];
};
export type Portfolio = { userId: string; properties: Property[] };
export type Bank = { bankName: string | null; accountNumber: string | null; accountName: string | null; qrUrl: string | null; version: number };
export type Staff = { id: string; name: string | null; userId: string; permissions: Grant[]; version: number };
export type Room = {
  version: number;
  id: string; name: string; rent: number | null; status: "MAINTENANCE" | "VACANT" | "OCCUPIED"; note: string | null;
};
export type Tenant = {
  version: number;
  id: string; name: string; phone: string | null; note: string | null; userId: string | null; linked: boolean;
};
export type Lease = {
  version: number; billingRevision: string | null;
  id: string; roomId: string; roomName: string; tenantId: string; tenantName: string;
  startDate: string; endDate: string | null; rent: number; deposit: number | null; note: string | null;
  status: "ACTIVE" | "UPCOMING" | "ENDED";
};
export type Reading = {
  version: number;
  id: string; roomId: string; month: string; electricPrevious: number; electricCurrent: number; electricRate: number;
  waterPrevious: number; waterCurrent: number; waterRate: number; invoiced: boolean;
};
export type Payment = {
  id: string; amount: number; paidAt: string; method: "CASH" | "BANK_TRANSFER";
  component: "RENT" | "ELECTRIC" | "WATER" | "SERVICE" | null;
  status: "PENDING" | "RECORDED" | "APPROVED" | "REJECTED"; note: string | null; reason: string | null;
};
export type Invoice = {
  id: string; roomId: string; roomName: string; contractId: string; tenantName: string; month: string; dueDate: string | null;
  rent: number; electricAmount: number; waterAmount: number; serviceAmount: number; discount: number; total: number;
  paid: number; balance: number; status: "PAID" | "PARTIAL" | "OVERDUE" | "UNPAID"; note: string | null;
  reading: Reading; payments: Payment[]; canDelete: boolean;
};
export type Notice = { id: string; title: string; message: string; createdAt: string; read: boolean };
export type Workspace = {
  property: Property; month: string; today: string; bank: Bank | null; staff: Staff[]; rooms: Room[];
  tenants: Tenant[]; contracts: Lease[]; readings: Reading[]; invoices: Invoice[]; notices: Notice[];
};

export const getRentals = async () => (await api.get<Portfolio>("/rentals")).data;
export const getRental = async (id: string, month: string) =>
  (await api.get<Workspace>(`/rentals/${id}`, { params: { month } })).data;

export type RentalWrite = {
  method: "post" | "put" | "delete";
  path: string;
  data?: Record<string, unknown>;
  message: string;
};
export async function writeRental({ method, path, data }: RentalWrite) {
  const result = await api.request<{ id?: string; count?: number }>({ method, url: `/rentals${path}`, data });
  return result.data;
}
