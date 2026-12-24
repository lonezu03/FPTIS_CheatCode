import { beforeEach, describe, expect, it, vi } from "vitest";

const dark = () => document.documentElement.classList.contains("dark");

describe("giao diện sáng/tối", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.className = "";
    vi.resetModules();
  });

  it("mặc định sáng, đổi và nhớ lựa chọn", async () => {
    const theme = await import("./theme");
    theme.startTheme();
    expect(dark()).toBe(false);
    theme.toggleTheme();
    expect(dark()).toBe(true);
    expect(localStorage.getItem("ancai-theme")).toBe("dark");
  });

  it("theo thiết bị thì theo cài đặt hệ thống", async () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener: vi.fn() }));
    const theme = await import("./theme");
    theme.setTheme("system");
    expect(dark()).toBe(true);
    vi.unstubAllGlobals();
  });

  it("bản in luôn dùng nền sáng rồi trả lại giao diện tối", async () => {
    localStorage.setItem("ancai-theme", "dark");
    const theme = await import("./theme");
    theme.startTheme();
    window.dispatchEvent(new Event("beforeprint"));
    expect(dark()).toBe(false);
    window.dispatchEvent(new Event("afterprint"));
    expect(dark()).toBe(true);
  });
});
