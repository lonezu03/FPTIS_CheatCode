import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getFoodsManagementPageApi, suggestFoodApi } from "@/api/food.api";
import { ConfirmProvider } from "@/components/common/ConfirmDialog";
import FoodsPage from "./FoodsPage";

vi.mock("@/api/food.api", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/api/food.api")>(),
  getFoodsManagementPageApi: vi.fn(),
  suggestFoodApi: vi.fn().mockResolvedValue({}),
}));

describe("FoodsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Element.prototype.scrollIntoView = vi.fn();
    vi.mocked(getFoodsManagementPageApi).mockResolvedValue({ content: [], page: 0, size: 20, totalElements: 0, totalPages: 0, first: true, last: true } as never);
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><ConfirmProvider><MemoryRouter><FoodsPage /></MemoryRouter></ConfirmProvider></QueryClientProvider>);
  });
  afterEach(cleanup);

  it("shows the list first and opens an empty form that refuses missing nutrition", async () => {
    expect(await screen.findByText("Không tìm thấy thực phẩm")).toBeInTheDocument();
    expect(document.getElementById("food-name")).toBeNull();

    fireEvent.click(screen.getAllByRole("button", { name: "Đề xuất thực phẩm" })[0]);
    const name = document.getElementById("food-name") as HTMLInputElement;
    expect(name.value).toBe("");
    fireEvent.change(name, { target: { value: "Đậu phụ" } });
    fireEvent.click(screen.getByRole("button", { name: "Gửi admin duyệt" }));
    expect(suggestFoodApi).not.toHaveBeenCalled();

    for (const [id, value] of [["calories", "76"], ["protein", "8"], ["carbs", "2"], ["fat", "0"]]) {
      fireEvent.change(document.getElementById(`food-${id}`)!, { target: { value } });
    }
    fireEvent.click(screen.getByRole("button", { name: "Gửi admin duyệt" }));
    await waitFor(() => expect(suggestFoodApi).toHaveBeenCalled());
    expect(vi.mocked(suggestFoodApi).mock.calls[0][0]).toMatchObject({ name: "Đậu phụ", calories: 76, fat: 0 });
    await waitFor(() => expect(document.getElementById("food-name")).toBeNull());
  });

  it("searches with Enter", async () => {
    const box = await screen.findByLabelText("Tìm thực phẩm");
    fireEvent.change(box, { target: { value: "trứng" } });
    fireEvent.submit(box.closest("form")!);
    await waitFor(() => expect(vi.mocked(getFoodsManagementPageApi).mock.lastCall?.[0]).toBe("trứng"));
  });
});
