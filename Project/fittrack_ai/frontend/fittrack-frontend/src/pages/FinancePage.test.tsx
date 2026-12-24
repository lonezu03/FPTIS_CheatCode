import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import FinancePage from "./FinancePage";
import {
  analyzeFinanceReceipt,
  createFinanceTransaction,
  getFinanceAccounts,
  getFinanceBudgets,
  getFinanceCategories,
  getFinanceDashboard,
  getFinanceRecurring,
  getFinanceReport,
  getFinanceTransactions,
  type FinanceDashboard,
} from "@/api/finance.api";

vi.mock("@/store/auth.store", () => ({ useAuthStore: (select: (state: unknown) => unknown) => select({ user: { userId: "me" } }) }));
vi.mock("@/api/finance.api", () => ({
  getFinanceDashboard: vi.fn(),
  getFinanceAccounts: vi.fn(),
  getFinanceCategories: vi.fn(),
  getFinanceBudgets: vi.fn(),
  getFinanceRecurring: vi.fn(),
  getFinanceReport: vi.fn(),
  getFinanceTransactions: vi.fn(),
  voidFinanceTransaction: vi.fn(),
  deleteFinanceBudget: vi.fn(),
  confirmFinanceRecurring: vi.fn(),
  snoozeFinanceRecurring: vi.fn(),
  archiveFinanceRecurring: vi.fn(),
  archiveFinanceAccount: vi.fn(),
  archiveFinanceCategory: vi.fn(),
  analyzeFinanceReceipt: vi.fn(),
  createFinanceTransaction: vi.fn(),
  updateFinanceTransaction: vi.fn(),
}));

const dashboard = {
  month: "2026-10-01", totalBalance: 1_000_000, income: 0, expense: 0, netSaving: 0, savingRate: 0,
  mandatoryCommitted: 0, mandatoryPaid: 0, mandatoryRemaining: 0, savingCommitted: 0, trueExpensePreparation: 0,
  flexibleAvailable: 0, accounts: [], budgets: [], upcoming: [], topCategories: [], natureBreakdown: [], insight: "Ổn định.",
} as FinanceDashboard;
const emptyPage = { content: [], page: 0, size: 15, totalElements: 0, totalPages: 0, first: true, last: true };

function mount(url: string) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[url]}>
        <FinancePage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  vi.mocked(getFinanceDashboard).mockResolvedValue(dashboard);
  vi.mocked(getFinanceAccounts).mockResolvedValue([
    { id: "a1", name: "Tiền mặt", accountType: "CASH", currencyCode: "VND", openingBalance: 0, currentBalance: 1_000_000, active: true },
  ]);
  vi.mocked(getFinanceCategories).mockResolvedValue([
    { id: "c1", name: "Ăn uống", transactionKind: "EXPENSE", expenseNature: "ESSENTIAL_VARIABLE", parentId: null, icon: null, active: true, systemCategory: false },
  ]);
  vi.mocked(getFinanceBudgets).mockResolvedValue([]);
  vi.mocked(getFinanceRecurring).mockResolvedValue([]);
  vi.mocked(getFinanceReport).mockRejectedValue(new Error("offline"));
  vi.mocked(getFinanceTransactions).mockResolvedValue(emptyPage);
});

describe("FinancePage", () => {
  it("opens matching transactions from a quick-search link", async () => {
    mount("/finance?q=phở&month=2026-10");
    expect(await screen.findByRole("tab", { name: "Giao dịch", selected: true })).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Tìm nơi chi, ghi chú...")).toHaveValue("phở");
    expect(screen.getByLabelText("Tháng tài chính")).toHaveValue("2026-10");
    await waitFor(() => expect(getFinanceTransactions).toHaveBeenCalledWith(expect.objectContaining({
      from: "2026-10-01", to: "2026-10-31", q: "phở", page: 0, size: 15,
    })));
    expect(await screen.findByText("Không có giao dịch phù hợp.")).toBeInTheDocument();
  });

  it("opens the new transaction dialog for ?action=new", async () => {
    mount("/finance?action=new");
    expect(await screen.findByRole("dialog", { name: "Ghi giao dịch nhanh" })).toBeInTheDocument();
  });

  it("clears the previous receipt while a replacement is read and analyzes only on request", async () => {
    vi.mocked(analyzeFinanceReceipt).mockReturnValue(new Promise(() => {}));
    mount("/finance?action=new");
    const input = await screen.findByLabelText("Chọn ảnh hóa đơn");
    fireEvent.change(input, { target: { files: [new File(["A"], "first.jpg", { type: "image/jpeg" })] } });
    const readButton = { name: "Đọc hóa đơn" };
    await screen.findByRole("button", readButton);
    fireEvent.change(input, { target: { files: [new File(["B"], "second.jpg", { type: "image/jpeg" })] } });
    expect(screen.queryByRole("button", readButton)).not.toBeInTheDocument();
    expect(analyzeFinanceReceipt).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole("button", readButton));
    await waitFor(() => expect(analyzeFinanceReceipt).toHaveBeenCalledTimes(1));
    expect(vi.mocked(analyzeFinanceReceipt).mock.calls[0][0]).toBe("data:image/jpeg;base64,Qg==");
    expect(createFinanceTransaction).not.toHaveBeenCalled();
  });

  it("loads the budget and recurring lists only when their tab opens", async () => {
    mount("/finance");
    await waitFor(() => expect(getFinanceReport).toHaveBeenCalled());
    expect(getFinanceBudgets).not.toHaveBeenCalled();
    expect(getFinanceRecurring).not.toHaveBeenCalled();
    const tab = await screen.findByRole("tab", { name: "Định kỳ" });
    fireEvent.mouseDown(tab);
    fireEvent.click(tab);
    await waitFor(() => expect(getFinanceRecurring).toHaveBeenCalledTimes(1));
  });

  it("shows a skeleton while transactions load", async () => {
    vi.mocked(getFinanceTransactions).mockReturnValue(new Promise(() => {}));
    mount("/finance?q=x");
    expect(await screen.findByRole("status", { name: "Đang tải" })).toBeInTheDocument();
    expect(screen.queryByText("Không có giao dịch phù hợp.")).toBeNull();
  });
});
