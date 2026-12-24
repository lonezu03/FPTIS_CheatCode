import { useSyncExternalStore } from "react";

export type ThemeChoice = "light" | "dark" | "system";

/** Also read by public/theme-init.js, which applies the theme before the first paint. */
const STORAGE_KEY = "ancai-theme";
const listeners = new Set<() => void>();
const systemDark = () => (typeof window.matchMedia === "function" ? window.matchMedia("(prefers-color-scheme: dark)") : null);

function read(): ThemeChoice {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === "dark" || saved === "system" ? saved : "light";
  } catch {
    return "light";
  }
}

let choice = read();

const resolve = (): "light" | "dark" => (choice === "system" ? (systemDark()?.matches ? "dark" : "light") : choice);

function apply() {
  document.documentElement.classList.toggle("dark", resolve() === "dark");
  listeners.forEach((listener) => listener());
}

export function setTheme(next: ThemeChoice) {
  choice = next;
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    /* Storage may be disabled; the choice then lasts until the page is reloaded. */
  }
  apply();
}

export const toggleTheme = () => setTheme(resolve() === "dark" ? "light" : "dark");

/** Call once at startup: applies the saved choice, then follows the system and other tabs. */
export function startTheme() {
  apply();
  systemDark()?.addEventListener("change", apply);
  // Paper is white: reports and journals always print with the light theme.
  window.addEventListener("beforeprint", () => document.documentElement.classList.remove("dark"));
  window.addEventListener("afterprint", apply);
  window.addEventListener("storage", (event) => {
    if (event.key !== STORAGE_KEY && event.key !== null) return;
    choice = read();
    apply();
  });
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export function useTheme() {
  return {
    choice: useSyncExternalStore(subscribe, () => choice),
    resolved: useSyncExternalStore(subscribe, resolve),
  };
}
