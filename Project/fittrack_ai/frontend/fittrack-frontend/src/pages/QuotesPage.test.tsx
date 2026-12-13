import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import * as quotes from "@/api/quote.api";
import QuotesPage from "./QuotesPage";

vi.mock("@/api/quote.api", async (original) => ({
  ...await original<typeof import("@/api/quote.api")>(),
  getQuotes: vi.fn(),
  getQuoteTags: vi.fn(),
  getQuoteHistory: vi.fn(),
  getTodayQuote: vi.fn(),
  updateQuote: vi.fn(),
}));

const quote: quotes.FavoriteQuote = {
  id: "sample", content: "Một câu dùng để kiểm thử", author: "Tác giả",
  sourceType: null, sourceTitle: null, sourceUrl: null, sourceLocation: null,
  personalNote: null, includeInDaily: true, status: "ACTIVE", language: "vi",
  tags: ["bình-tĩnh"], createdAt: "", updatedAt: "", archivedAt: null,
};
const page = { page: 0, size: 20, totalPages: 1, totalElements: 1, first: true, last: true };

function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><QuotesPage /></QueryClientProvider>);
}

beforeEach(()=>{
  vi.mocked(quotes.getQuotes).mockResolvedValue({ ...page, content: [quote] });
  vi.mocked(quotes.getQuoteTags).mockResolvedValue(["bình-tĩnh"]);
});

afterEach(()=>{
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

it("filters by clicking a tag and reads today's quote from history without advancing rotation", async () => {
  const dateParts = new Intl.DateTimeFormat("en", { timeZone:"Asia/Ho_Chi_Minh", year:"numeric", month:"2-digit", day:"2-digit" }).formatToParts();
  const date = ["year","month","day"].map(key=>dateParts.find(p=>p.type===key)?.value).join("-");
  vi.mocked(quotes.getQuoteHistory).mockResolvedValue({ ...page, content: [{ id: "history", displayDate: date, cycleNumber: 1, quote }] });
  mount();
  fireEvent.click(await screen.findByRole("button", { name: "Lọc nhãn bình-tĩnh" }));
  await waitFor(()=>expect(quotes.getQuotes).toHaveBeenCalledWith(expect.objectContaining({ tag: "bình-tĩnh", page: 0 })));
  fireEvent.click(await screen.findByRole("button", { name: "Đọc tập trung" }));
  const reading = within(await screen.findByRole("dialog", { name: "Đọc tập trung" }));
  expect(reading.getByText(/Một câu dùng để kiểm thử/)).toBeInTheDocument();
  fireEvent.click(reading.getByRole("button", { name: "Về câu hôm nay" }));
  const today = within(await screen.findByRole("dialog", { name: "Câu nói hôm nay" }));
  expect(await today.findByText(/Một câu dùng để kiểm thử/)).toBeInTheDocument();
  expect(quotes.getQuoteHistory).toHaveBeenCalledWith(0,1);
  expect(quotes.getTodayQuote).not.toHaveBeenCalled();
  expect(quotes.updateQuote).not.toHaveBeenCalled();
});

it("offers selectable text when the clipboard is unavailable", async () => {
  const writeText = vi.fn().mockRejectedValue(new Error("not allowed"));
  const original = Object.getOwnPropertyDescriptor(navigator, "clipboard");
  Object.defineProperty(navigator, "clipboard", { configurable:true, value:{ writeText } });
  try {
    mount();
    fireEvent.click(await screen.findByRole("button", { name: "Sao chép" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Sao chép thủ công" }));
    expect(dialog.getByRole("textbox", {name:"Nội dung để sao chép"})).toHaveValue(quote.content);
    expect(writeText).toHaveBeenCalledWith(quote.content);
  } finally {
    if(original) Object.defineProperty(navigator,"clipboard",original);
    else Reflect.deleteProperty(navigator,"clipboard");
  }
});
