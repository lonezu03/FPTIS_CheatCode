import type { Grant, Invoice, Lease, Payment, Property, Reading, RentalWrite, Room, Staff, Tenant, Workspace } from "@/api/rentals.api";

export type Tab = "overview" | "leases" | "meters" | "billing" | "settings";
export type Editor =
  | { kind: "code" | "bank" | "notice" }
  | { kind: "property"; item?: Property }
  | { kind: "room"; item?: Room }
  | { kind: "tenant"; item?: Tenant }
  | { kind: "contract"; item?: Lease; roomId?: string; tenantId?: string }
  | { kind: "end"; item: Lease }
  | { kind: "reading"; roomId: string; item?: Reading }
  | { kind: "invoice"; roomId?: string }
  | { kind: "payment"; item: Invoice }
  | { kind: "review"; item: Payment; invoice: Invoice; approve: boolean }
  | { kind: "staff"; item?: Staff };

export type RentalActions = {
  data: Workspace;
  open: (editor: Editor) => void;
  go: (tab: Tab) => void;
  remove: (resource: string, label: string) => void;
  save: (command: RentalWrite) => void;
};

export const roles = { OWNER: "Chủ trọ", STAFF: "Nhân viên", TENANT: "Người thuê" };
export const grants: Record<Grant, string> = {
  rooms: "Quản lý phòng", contracts: "Khách thuê và hợp đồng", readings: "Ghi điện nước",
  invoices: "Lập hóa đơn", payments: "Thu tiền và duyệt giao dịch", notifications: "Gửi thông báo",
};
export const statuses = {
  MAINTENANCE: "Bảo trì", VACANT: "Trống", OCCUPIED: "Đang thuê",
  ACTIVE: "Đang thuê", UPCOMING: "Sắp thuê", ENDED: "Đã kết thúc",
  PAID: "Đã thu đủ", PARTIAL: "Thu một phần", OVERDUE: "Quá hạn", UNPAID: "Chưa thu",
  PENDING: "Chờ duyệt", APPROVED: "Đã duyệt", REJECTED: "Từ chối", RECORDED: "Đã thu",
};
export const components = { RENT: "Tiền phòng", ELECTRIC: "Tiền điện", WATER: "Tiền nước", SERVICE: "Dịch vụ" };
export const inputStyle = "h-10 w-full min-w-0 rounded-xl border bg-background px-3 text-sm font-normal text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";
export const panel = "min-w-0 rounded-2xl border bg-card p-4 shadow-sm sm:p-5";
export const can = (data: Workspace, action: Grant) => data.property.permissions.includes(action);

export function tabs(data: Workspace) {
  const entries: Array<{ key: Tab; label: string }> = [{ key: "overview", label: "Tổng quan" }];
  if (can(data, "rooms") || can(data, "contracts")) entries.push({ key: "leases", label: "Phòng & khách" });
  if (can(data, "readings")) entries.push({ key: "meters", label: "Điện nước" });
  if (can(data, "invoices") || can(data, "payments") || data.property.role === "TENANT") {
    entries.push({ key: "billing", label: "Thu tiền" });
  }
  if (data.property.role === "OWNER") entries.push({ key: "settings", label: "Quản lý" });
  return entries;
}

export function availableLeases(data: Workspace) {
  const metered = new Set(data.readings.filter(r => r.month === data.month && !r.invoiced).map(r => r.roomId));
  return data.contracts.filter(c => c.billingRevision && metered.has(c.roomId) && c.startDate.slice(0, 7) <= data.month
    && (!c.endDate || c.endDate.slice(0, 7) >= data.month));
}

export function monthLabel(month: string) {
  const [year, value] = month.split("-");
  return value + "/" + year;
}

export function shiftMonth(month: string, n: number) {
  const d = new Date(month + "-01T00:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 7);
}

export const pending = (bill: Invoice) => bill.payments.filter(p => p.status === "PENDING");
export const usage = (end: number, start: number) => (end - start).toLocaleString("vi-VN", { maximumFractionDigits: 3 });
// Multiply in thousandths before rounding to đồng, even when the product exceeds MAX_SAFE_INTEGER.
function charge(end: number, start: number, rate: number) {
  const thousandths = Math.round(end * 1000) - Math.round(start * 1000);
  return Number((BigInt(thousandths) * BigInt(rate) + 500n) / 1000n);
}
export const amounts = (r: Reading) => ({
  electric: charge(r.electricCurrent, r.electricPrevious, r.electricRate),
  water: charge(r.waterCurrent, r.waterPrevious, r.waterRate),
});
