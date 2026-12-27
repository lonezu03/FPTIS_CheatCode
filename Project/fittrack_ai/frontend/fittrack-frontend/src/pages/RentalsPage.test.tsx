import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getRental, getRentals, writeRental, type Property, type Workspace } from "@/api/rentals.api";
import { ConfirmProvider } from "@/components/common/ConfirmDialog";
import { amounts, availableLeases } from "@/features/rentals/rental-logic";
import { rentalCommand } from "@/features/rentals/rental-command";
import { useAuthStore, type AuthUser } from "@/store/auth.store";
import RentalsPage from "./RentalsPage";

vi.mock("@/api/rentals.api");
const site: Property = { id: "a", name: "Nhà Mây", address: null, role: "OWNER", version: 2,
  permissions: ["rooms", "contracts", "readings", "invoices", "payments", "notifications"] };
const reading = { id: "m1", roomId: "r", month: "2026-12", electricPrevious: 0, electricCurrent: 5.125, electricRate: 3500,
  waterPrevious: 0, waterCurrent: 2, waterRate: 10000, invoiced: false, version: 0 };
const sample: Workspace = {
  property: site, month: "2026-12", today: "2026-12-27", bank: null, staff: [], notices: [],
  rooms: [{ id: "r", name: "A101", rent: 1000000, status: "OCCUPIED", note: null, version: 0 }],
  tenants: [{ id: "t", name: "Minh", userId: null, phone: null, note: null, linked: true, version: 0 }],
  contracts: [{ id: "c", roomId: "r", roomName: "A101", tenantId: "t", tenantName: "Minh", deposit: 1000000,
    rent: 1000000, startDate: "2026-01-10", endDate: null, status: "ACTIVE", note: null, version: 0, billingRevision: "v1" }],
  readings: [reading], invoices: [],
};
const invoice: Workspace["invoices"][number] = {
  id: "i", roomId: "r", roomName: "A101", contractId: "c", tenantName: "Minh", month: "2026-12", canDelete: true,
  total: 1037938, balance: 1037938, paid: 0, rent: 1000000, waterAmount: 20000, electricAmount: 17938, discount: 0,
  serviceAmount: 0, dueDate: null, note: null, status: "UNPAID", reading: { ...reading, invoiced: true }, payments: [],
};

function mount(view: Workspace = sample, page = "overview") {
  vi.mocked(getRentals).mockResolvedValue({ userId: "u", properties: [view.property] });
  vi.mocked(getRental).mockResolvedValue(view);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  render(<MemoryRouter initialEntries={["/rentals?khu=a&thang=2026-12&muc=" + page]}>
    <QueryClientProvider client={client}><ConfirmProvider><RentalsPage /></ConfirmProvider></QueryClientProvider>
  </MemoryRouter>);
}

beforeEach(() => {
  vi.clearAllMocks();
  useAuthStore.setState({ user: { userId: "u", role: "USER", rentalEnabled: true } as AuthUser });
  vi.mocked(writeRental).mockResolvedValue({ id: "new" });
});
afterEach(cleanup);

it("keeps tenant actions inside the workspace and sends an unconfirmed transfer", async () => {
  mount({ ...sample, property: { ...site, role: "TENANT", permissions: [] }, rooms: [], tenants: [], readings: [], invoices: [invoice] });
  expect(await screen.findByText("Hợp đồng của tôi")).toBeInTheDocument();
  expect(screen.queryByText("Phòng & khách")).toBeNull();
  expect(screen.queryByText("Quản lý")).toBeNull();
  fireEvent.click(screen.getByText("Thu tiền"));
  expect(screen.queryByText("Lập hóa đơn")).toBeNull();
  fireEvent.click(screen.getByText("Báo chuyển khoản"));
  const dialog = within(screen.getByRole("dialog"));
  fireEvent.change(dialog.getByLabelText("Số tiền (đ)"), { target: { value: "300000" } });
  fireEvent.click(dialog.getByRole("button", { name: "Báo chuyển khoản" }));
  await waitFor(() => expect(writeRental).toHaveBeenCalled());
  expect(vi.mocked(writeRental).mock.calls[0][0]).toMatchObject({
    method: "post", path: "/a/invoices/i/payments",
    data: { amount: 300000, method: "BANK_TRANSFER", intent: "REPORT_TRANSFER", component: null, operationId: expect.any(String) },
  });
});

it("shows only authorized jobs to a meter reader and carries forward the last readings", async () => {
  mount({ ...sample, property: { ...site, role: "STAFF", permissions: ["readings"] }, tenants: [], contracts: [],
    readings: [{ ...reading, month: "2026-11" }] }, "meters");
  fireEvent.click(await screen.findByText("Ghi chỉ số"));
  expect(screen.queryByText("Thu tiền")).toBeNull();
  expect(screen.queryByText("Phòng & khách")).toBeNull();
  const dialog = within(screen.getByRole("dialog"));
  expect(dialog.getAllByLabelText("Đầu kỳ")[0]).toHaveValue(5.125);
  expect(dialog.getAllByLabelText("Đơn giá (đ)")[1]).toHaveValue(10000);
  fireEvent.change(dialog.getAllByLabelText("Cuối kỳ")[0], { target: { value: "6" } });
  fireEvent.change(dialog.getAllByLabelText("Cuối kỳ")[1], { target: { value: "5" } });
  fireEvent.click(dialog.getByRole("button", { name: "Lưu" }));
  await waitFor(() => expect(writeRental).toHaveBeenCalled());
  expect(vi.mocked(writeRental).mock.calls[0][0]).toMatchObject({
    path: "/a/readings", data: { roomId: "r", month: "2026-12", electricPrevious: 5.125, waterCurrent: 5 },
  });
});

it("requires a contract choice on a mid-month change and issues one invoice per room", async () => {
  const first = { ...sample.contracts[0], endDate: "2026-12-15" };
  const next = { ...first, id: "next", tenantName: "Lan", startDate: "2026-12-16", endDate: null };
  mount({ ...sample, contracts: [first, next] }, "billing");
  fireEvent.click(await screen.findByText("Lập hóa đơn"));
  const dialog = within(screen.getByRole("dialog"));
  const boxes = dialog.getAllByRole("checkbox");
  expect(boxes[0]).not.toBeChecked();
  fireEvent.click(boxes[1]);
  expect(boxes[0]).toBeDisabled();
  fireEvent.click(dialog.getByRole("button", { name: "Lập hóa đơn" }));
  await waitFor(() => expect(writeRental).toHaveBeenCalled());
  expect(vi.mocked(writeRental).mock.calls[0][0]).toMatchObject({
    path: "/a/invoices", data: { month: "2026-12", choices: [{ contractId: "next", revision: "v1" }], serviceAmount: 0, discount: 0 },
  });
});

it("matches the server's usage rounding and excludes out-of-period or issued rooms", () => {
  expect(amounts(reading)).toEqual({ electric: 17938, water: 20000 });
  expect(amounts({ ...reading, electricCurrent: 9007.501, electricRate: 999999999 }).electric).toBe(9007500990992);
  expect(availableLeases(sample)).toHaveLength(1);
  expect(availableLeases({ ...sample, readings: [invoice.reading] })).toHaveLength(0);
  expect(availableLeases({ ...sample, contracts: [{ ...sample.contracts[0], endDate: "2026-11-30" }] })).toHaveLength(0);
  expect(availableLeases({ ...sample, contracts: [{ ...sample.contracts[0], billingRevision: null }] })).toHaveLength(0);
});

it("binds bank edits, notices and receipt intent to the reviewed data", () => {
  const form = new FormData();
  form.set("tenantIds", "t");
  form.set("accountNumber", "00123");
  expect(rentalCommand({ kind: "bank" }, sample, form, "").data).toMatchObject({ version: 2, accountNumber: "00123" });
  expect(rentalCommand({ kind: "property", item: site }, sample, form, "").data?.version).toBe(2);
  expect(rentalCommand({ kind: "notice" }, sample, form, "").data?.tenantVersions).toEqual({ t: 0 });
  expect(rentalCommand({ kind: "payment", item: invoice }, sample, form, "id").data?.intent).toBe("RECORD_RECEIPT");
  form.append("tenantIds", "missing");
  expect(() => rentalCommand({ kind: "notice" }, sample, form, "")).toThrow(/khách thuê/);
});

it("does not offer deletion to issuing staff when payment history is hidden", async () => {
  mount({ ...sample, property: { ...site, role: "STAFF", permissions: ["invoices"] },
    invoices: [{ ...invoice, canDelete: false }], readings: [invoice.reading] }, "billing");
  fireEvent.click(await screen.findByText("Chi tiết hóa đơn và giao dịch"));
  expect(screen.queryByText("Xóa hóa đơn")).toBeNull();
  expect(screen.queryByText("Ghi nhận thu")).toBeNull();
});
