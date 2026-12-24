import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { refreshSessionApi } from "@/api/auth.api";
import { SessionRefreshError } from "@/api/session-refresh";
import { useAuthStore, type AuthUser } from "@/store/auth.store";
import SessionBootstrap from "./SessionBootstrap";

vi.mock("@/api/auth.api", () => ({ refreshSessionApi: vi.fn() }));
const user = { userId: "u1", email: "a@example.com", fullName: "An", role: "USER" } as AuthUser;

function open(path: string, stored: AuthUser | null) {
  window.history.replaceState(null, "", path);
  useAuthStore.setState({ token: null, user: stored, initialized: false });
  let fail!: (error: unknown) => void;
  vi.mocked(refreshSessionApi).mockReturnValue(new Promise((_, reject) => { fail = reject; }));
  render(<SessionBootstrap><p>Nội dung</p></SessionBootstrap>);
  return { fail: (error: unknown) => act(async () => fail(error)) };
}

beforeEach(() => vi.clearAllMocks());
afterEach(() => { cleanup(); vi.useRealTimers(); window.history.replaceState(null, "", "/"); });

it("shows the sign-in page to a new visitor without waiting for the server", async () => {
  const request = open("/login", null);
  expect(screen.getByText("Nội dung")).toBeInTheDocument();
  act(() => useAuthStore.getState().setSession("token", user));
  await request.fail(new SessionRefreshError(true, null));
  expect(useAuthStore.getState().token).toBe("token");
});

it("waits on protected pages and says when the server is slow", async () => {
  vi.useFakeTimers();
  open("/dashboard", user);
  expect(screen.queryByText("Nội dung")).toBeNull();
  expect(screen.queryByText(/Máy chủ đang khởi động/)).toBeNull();
  act(() => vi.advanceTimersByTime(4_000));
  expect(screen.getByText(/Máy chủ đang khởi động/)).toBeInTheDocument();
});

it("keeps the stored user when the server cannot be reached", async () => {
  const request = open("/login", user);
  await request.fail(new SessionRefreshError(false, null));
  await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Chưa kết nối được máy chủ"));
  expect(useAuthStore.getState().user).toEqual(user);
});
