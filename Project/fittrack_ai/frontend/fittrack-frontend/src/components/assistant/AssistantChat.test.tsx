import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { chatWithAssistant, getAssistantPrivacy } from "@/api/assistant.api";
import AssistantChat from "./AssistantChat";

vi.mock("@/api/assistant.api");
Element.prototype.scrollIntoView = vi.fn();
const privacy = { consented: true, chatProvider: "gemini", dataCategories: [], retentionPolicy: "" };

afterEach(cleanup);
beforeEach(() => vi.clearAllMocks());
const mount = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><AssistantChat open onClose={vi.fn()} /></QueryClientProvider>);

it("sends a suggested question and then hides the suggestions", async () => {
  vi.mocked(getAssistantPrivacy).mockResolvedValue(privacy as never);
  vi.mocked(chatWithAssistant).mockResolvedValue({ reply: "Thêm ức gà." } as never);
  mount();
  fireEvent.click(await screen.findByRole("button", { name: "Hôm nay mình nên ăn thêm gì để đủ đạm?" }));
  expect(await screen.findByText("Thêm ức gà.")).toBeInTheDocument();
  expect(vi.mocked(chatWithAssistant).mock.calls[0][0].at(-1)).toEqual({ role: "user", content: "Hôm nay mình nên ăn thêm gì để đủ đạm?" });
  expect(screen.queryByRole("group", { name: "Câu hỏi gợi ý" })).toBeNull();
});

it("offers no suggestions before the user agrees to share data", async () => {
  vi.mocked(getAssistantPrivacy).mockResolvedValue({ ...privacy, consented: false } as never);
  mount();
  await waitFor(() => expect(screen.getByRole("button", { name: "Tôi đồng ý và tiếp tục" })).toBeInTheDocument());
  expect(screen.queryByRole("group", { name: "Câu hỏi gợi ý" })).toBeNull();
});
