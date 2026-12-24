import { beforeEach, expect, it, vi } from "vitest";
import { isMissingChunk, reloadForNewBuild } from "./stale-build";

beforeEach(() => sessionStorage.clear());

it("recognises the browsers' messages for a removed page file", () => {
  expect(isMissingChunk(new TypeError("Failed to fetch dynamically imported module: https://x/assets/A-1.js"))).toBe(true);
  expect(isMissingChunk(new TypeError("Importing a module script failed."))).toBe(true);
  expect(isMissingChunk(new TypeError("error loading dynamically imported module"))).toBe(true);
  expect(isMissingChunk(new TypeError("Cannot read properties of undefined"))).toBe(false);
});

it("reloads once, then lets the error screen show", () => {
  const reload = vi.fn();
  expect(reloadForNewBuild(reload, 100_000)).toBe(true);
  expect(reloadForNewBuild(reload, 120_000)).toBe(false);
  expect(reloadForNewBuild(reload, 170_000)).toBe(true);
  expect(reload).toHaveBeenCalledTimes(2);
});
