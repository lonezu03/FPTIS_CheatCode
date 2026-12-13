import { describe, expect, it } from "vitest";
import { findVietnameseSongs, VIETNAMESE_SONGS } from "./vietnamese-song-library";

describe("Vietnamese song sources", () => {
  it("matches Vietnamese titles without accents including đ", () => {
    expect(findVietnameseSongs("  CON DUONG  ", "", "guitar").map((entry) => entry.title)).toContain("Con đường màu xanh");
    expect(findVietnameseSongs("beo dat may troi", "Dân ca", "sheet")).toHaveLength(1);
  });

  it("filters by actual source, with unique titles and verified source domains", () => {
    expect(findVietnameseSongs("diem xua", "", "sheet")).toHaveLength(1);
    expect(findVietnameseSongs("co xuan", "", "sheet")).toEqual([]);
    expect(new Set(VIETNAMESE_SONGS.map((song) => song.title)).size).toBe(VIETNAMESE_SONGS.length);
    for (const song of VIETNAMESE_SONGS) {
      expect(song.sources.length).toBeGreaterThan(0);
      for (const source of song.sources) {
        const url = new URL(source.href);
        expect(url.protocol).toBe("https:");
        expect(["hopamchuan.com", "truongca.com"]).toContain(url.hostname);
      }
    }
  });
});
