import { describe, expect, it } from "vitest";
import { getPosterUrl, isMissingPosterUrl, toRealPosterUrl } from "./poster";

const ORIGINAL = "https://shikimori.io/system/animes/original/52991.jpg";

describe("getPosterUrl", () => {
  it("keeps the original size unchanged", () => {
    expect(getPosterUrl(ORIGINAL, "original")).toBe(ORIGINAL);
  });

  it("swaps the size segment of Shikimori URLs", () => {
    expect(getPosterUrl(ORIGINAL, "x96")).toBe(
      "https://shikimori.io/system/animes/x96/52991.jpg",
    );
  });

  it("leaves other hosts and unexpected paths alone", () => {
    const other = "https://anime-bit.ru/posters/original/1.jpg";
    expect(getPosterUrl(other, "x96")).toBe(other);

    const noSize = "https://shikimori.io/system/animes/52991.jpg";
    expect(getPosterUrl(noSize, "preview")).toBe(noSize);
  });

  it("returns invalid URLs unchanged", () => {
    expect(getPosterUrl("not a url", "x48")).toBe("not a url");
  });
});

describe("isMissingPosterUrl", () => {
  it("treats empty values and the Shikimori placeholder as missing", () => {
    expect(isMissingPosterUrl(null)).toBe(true);
    expect(isMissingPosterUrl("")).toBe(true);
    expect(
      isMissingPosterUrl(
        "https://shikimori.io/assets/globals/missing_original.jpg",
      ),
    ).toBe(true);
  });

  it("accepts real posters", () => {
    expect(isMissingPosterUrl(ORIGINAL)).toBe(false);
  });
});

describe("toRealPosterUrl", () => {
  it("returns the URL for a real poster and null otherwise", () => {
    expect(toRealPosterUrl(ORIGINAL)).toBe(ORIGINAL);
    expect(
      toRealPosterUrl("https://shikimori.io/assets/globals/missing_x96.jpg"),
    ).toBeNull();
    expect(toRealPosterUrl(undefined)).toBeNull();
  });
});
