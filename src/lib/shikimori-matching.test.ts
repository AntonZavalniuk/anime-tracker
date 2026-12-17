import { describe, expect, it } from "vitest";
import {
  isLikelyMatch,
  parseSeasonOrdinal,
  pickBestCandidate,
  stripSeasonMarkers,
} from "./shikimori-matching";

describe("parseSeasonOrdinal", () => {
  it.each([
    ["Магическая битва 2 сезон", 2],
    ["Атака титанов 3-й сезон", 3],
    ["Spy x Family Season 2", 2],
    ["Mushoku Tensei 2nd Season", 2],
    ["Overlord IV", 4],
    ["Kaguya-sama III", 3],
    ["Bungou Stray Dogs 5", 5],
    ["Sousou no Frieren", 1],
  ])("%s → %i", (title, expected) => {
    expect(parseSeasonOrdinal(title)).toBe(expected);
  });
});

describe("stripSeasonMarkers", () => {
  it("removes season markers and lowercases", () => {
    expect(stripSeasonMarkers("Shingeki no Kyojin: Final Season")).toBe(
      "shingeki no kyojin",
    );
    expect(stripSeasonMarkers("Spy x Family Season 2")).toBe("spy x family");
  });
});

describe("isLikelyMatch", () => {
  it("matches the same show across seasons", () => {
    expect(isLikelyMatch("Spy x Family Season 2", "Spy x Family")).toBe(true);
  });

  it("does not match unrelated titles", () => {
    expect(isLikelyMatch("One Piece", "Naruto")).toBe(false);
  });

  it("does not match titles that only share a prefix", () => {
    expect(
      isLikelyMatch("Хочу стать самой сильной в мире!", "Хочу стать бессмертным"),
    ).toBe(false);
  });

  it("does not match empty titles", () => {
    expect(isLikelyMatch("", "Naruto")).toBe(false);
  });
});

describe("pickBestCandidate", () => {
  const candidates = [
    { id: "s1", seasonOrdinal: 1 },
    { id: "s2", seasonOrdinal: 2 },
    { id: "s3", seasonOrdinal: 3 },
  ];

  it("prefers the requested season", () => {
    expect(pickBestCandidate(candidates, 2)?.id).toBe("s2");
  });

  it("falls back to the first season", () => {
    expect(pickBestCandidate(candidates, 7)?.id).toBe("s1");
  });

  it("falls back to the top result", () => {
    expect(pickBestCandidate([{ id: "x", seasonOrdinal: 4 }], 2)?.id).toBe("x");
  });

  it("returns null without candidates", () => {
    expect(pickBestCandidate([], 1)).toBeNull();
  });
});
