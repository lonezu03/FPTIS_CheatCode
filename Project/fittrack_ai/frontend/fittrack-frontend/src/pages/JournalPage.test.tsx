import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import JournalPage from "./JournalPage";
import * as journal from "@/api/journal.api";
import { useAuthStore, type AuthUser } from "@/store/auth.store";
import { readSessionDraft, writeSessionDraft } from "@/lib/sessionDraft";

vi.mock("@/api/journal.api", async (original) => ({
  ...await original<typeof import("@/api/journal.api")>(),
  getJournalLockStatus: vi.fn().mockResolvedValue({ lockEnabled: false }),
  getJournalSettings: vi.fn(),
  getJournalToday: vi.fn().mockResolvedValue({ prompt: { id: "prompt", content: "Câu hỏi hôm nay", category: "SELF", depth: "LIGHT" }, answered: false }),
  getJournalOnThisDay: vi.fn().mockResolvedValue([]),
  getJournalStats: vi.fn().mockResolvedValue({ writtenDays: 0, entryCount: 0, moodDays: [] }),
  getJournalEntries: vi.fn().mockResolvedValue({ content: [] }),
}));

afterEach(()=>{
  cleanup();
  vi.clearAllMocks();
  sessionStorage.clear();
});

it("does not load private content or mount the editor on lock failure, and retries explicitly", async () => {
  useAuthStore.setState({ user: { userId: "journal-owner", journalEnabled: true } as AuthUser });
  const settings = { lockEnabled: true, reminderEnabled: false, reminderTime: "21:30", personalizedPromptsEnabled: false, aiFollowUpEnabled: false };
  vi.mocked(journal.getJournalLockStatus).mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(settings);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={["/journal?action=new"]}><JournalPage /></MemoryRouter></QueryClientProvider>);
  expect(await screen.findByText("Không kiểm tra được khóa Nhật ký")).toBeInTheDocument();
  expect(journal.getJournalToday).not.toHaveBeenCalled();
  expect(journal.getJournalSettings).not.toHaveBeenCalled();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /Thử lại/ }));
  expect(await screen.findByText("Nhật ký đang được khóa")).toBeInTheDocument();
  expect(journal.getJournalEntries).not.toHaveBeenCalled();
  expect(journal.getJournalToday).not.toHaveBeenCalled();
});

it("validates a stored PIN session before rendering cached text or fetching private entries", async () => {
  const owner = "journal-pin-owner";
  useAuthStore.setState({ user: { userId: owner, journalEnabled: true } as AuthUser });
  sessionStorage.setItem("fittrack-journal-unlock","expired-test-token");
  const settings = { lockEnabled: true, reminderEnabled: false, reminderTime: "21:30", personalizedPromptsEnabled: false, aiFollowUpEnabled: false };
  vi.mocked(journal.getJournalLockStatus).mockResolvedValueOnce(settings);
  let rejectSettings!: (error: Error) => void;
  vi.mocked(journal.getJournalSettings).mockImplementationOnce(()=>new Promise((_,reject)=>{rejectSettings=reject;}));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(["journal-lock",owner], {...settings,lockEnabled:false});
  client.setQueryData(["journal-settings",owner], {...settings,lockEnabled:false});
  client.setQueryData(["journal-today",owner], { prompt: { id: "cached", content: "Nội dung đã lưu đệm", category: "SELF", depth: "LIGHT" }, answered:false });
  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={["/journal?action=new"]}><JournalPage /></MemoryRouter></QueryClientProvider>);
  expect(await screen.findByRole("status", {name:"Đang xác minh phiên Nhật ký"})).toBeInTheDocument();
  expect(screen.queryByText("Nội dung đã lưu đệm")).not.toBeInTheDocument();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(journal.getJournalToday).not.toHaveBeenCalled();
  await act(async()=>{
    sessionStorage.removeItem("fittrack-journal-unlock");
    rejectSettings(new Error("423"));
  });
  expect(await screen.findByText("Nhật ký đang được khóa")).toBeInTheDocument();
  expect(journal.getJournalEntries).not.toHaveBeenCalled();
});

it("preserves prompt and entry drafts while privacy settings load, then permits recovery", async () => {
  sessionStorage.clear();
  useAuthStore.setState({ user: { userId: "journal-owner", journalEnabled: true } as AuthUser });
  writeSessionDraft("journal-owner", "journal-prompt:prompt", { body: "Bản nháp câu trả lời", mood: null });
  writeSessionDraft("journal-owner", "journal-entry:new", { body: "Bản nháp riêng tư", title: "Tiêu đề", mood: null, tagText: "" });
  let resolveSettings!: (settings: journal.JournalSettings) => void;
  vi.mocked(journal.getJournalSettings).mockImplementation(() => new Promise(resolve => { resolveSettings = resolve; }));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={["/journal?action=new"]}><JournalPage /></MemoryRouter></QueryClientProvider>);
  expect(await screen.findByText("Câu hỏi hôm nay")).toBeInTheDocument();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(readSessionDraft("journal-owner", "journal-prompt:prompt")).not.toBeNull();
  expect(readSessionDraft("journal-owner", "journal-entry:new")).not.toBeNull();
  await act(async () => { resolveSettings({ lockEnabled: false, reminderEnabled: false, reminderTime: "21:30", personalizedPromptsEnabled: false, aiFollowUpEnabled: false }); });
  const dialog = within(await screen.findByRole("dialog"));
  const editor = dialog.getByRole<HTMLTextAreaElement>("textbox", { name: /Nội dung nhật ký/ });
  expect(editor.value.split("\n").filter(line => /^\d\./.test(line))).toEqual([
    "1. Những điều biết ơn hôm nay",
    "2. Những điều khiến mình vui vẻ hôm nay",
    "3. Những điều khiến mình khó chịu hôm nay",
    "4. Những điều cần cải thiện",
  ]);
  expect(dialog.getByRole("button", { name: /^Lưu$/ })).toBeDisabled();
  fireEvent.click(dialog.getByRole("button", { name: "Khôi phục nháp" }));
  expect(dialog.getByRole("textbox", { name: /Nội dung nhật ký/ })).toHaveValue("Bản nháp riêng tư");
  expect(dialog.getByRole("button", { name: /^Lưu$/ })).toBeEnabled();
  expect(readSessionDraft("journal-owner", "journal-prompt:prompt")).not.toBeNull();
  fireEvent.click(dialog.getByRole("button", { name: "Chèn câu hỏi hôm nay" }));
  await waitFor(()=>expect(editor).toHaveValue("Bản nháp riêng tư\n\nCâu hỏi hôm nay\n"));
  expect(dialog.getByRole("button", { name: "Chèn câu hỏi hôm nay" })).toBeDisabled();
});
