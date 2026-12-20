import { describe, expect, it } from "vitest";
import { ExpectedError } from "@/lib/action-result";
import {
  AnimeFormSchema,
  AnimeInputSchema,
  EpisodeSchema,
  ImportAnimeItemSchema,
  ImportAnimeListSchema,
  MAX_IMPORT_ITEMS,
  TableSettingsInputSchema,
  parseOrThrow,
} from "./anime";

const validInput = {
  title: "  Frieren  ",
  originalTitle: "  ",
  posterUrl: "https://shikimori.io/system/animes/original/52991.jpg",
  note: "  rewatch later  ",
  season: 1,
  episode: 3,
  episodes: 28,
  status: "AIRING" as const,
};

describe("AnimeInputSchema", () => {
  it("trims text and turns empty optional text into null", () => {
    const parsed = AnimeInputSchema.parse(validInput);
    expect(parsed.title).toBe("Frieren");
    expect(parsed.originalTitle).toBeNull();
  });

  it("rejects non-http poster URLs", () => {
    const result = AnimeInputSchema.safeParse({
      ...validInput,
      posterUrl: "javascript:alert(1)",
    });
    expect(result.success).toBe(false);
  });

  it("treats an empty poster URL as no poster", () => {
    expect(AnimeInputSchema.parse({ ...validInput, posterUrl: "" }).posterUrl)
      .toBeNull();
  });

  it("rejects negative episodes and unknown statuses", () => {
    expect(
      AnimeInputSchema.safeParse({ ...validInput, episode: -1 }).success,
    ).toBe(false);
    expect(
      AnimeInputSchema.safeParse({ ...validInput, status: "WATCHING" }).success,
    ).toBe(false);
  });

  it("allows fractional seasons and watching past the total", () => {
    const parsed = AnimeInputSchema.parse({
      ...validInput,
      season: 2.5,
      episode: 30,
      episodes: 28,
    });
    expect(parsed.season).toBe(2.5);
    expect(parsed.episode).toBe(30);
  });

  it("trims the note, turns an empty one into null and caps its length", () => {
    expect(AnimeInputSchema.parse(validInput).note).toBe("rewatch later");
    expect(AnimeInputSchema.parse({ ...validInput, note: "   " }).note).toBeNull();
    expect(AnimeInputSchema.parse({ ...validInput, note: undefined }).note).toBeNull();
    expect(
      AnimeInputSchema.safeParse({ ...validInput, note: "x".repeat(501) }).success,
    ).toBe(false);
  });

  it("requires a non-empty title", () => {
    expect(AnimeInputSchema.safeParse({ ...validInput, title: "   " }).success)
      .toBe(false);
  });
});

describe("AnimeFormSchema", () => {
  const form = { ...validInput, originalTitle: "" };

  it("reports an empty number input (NaN) as required", () => {
    const result = AnimeFormSchema.safeParse({ ...form, episodes: Number.NaN });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe(
      "Total episodes is required",
    );
  });

  it("requires whole episode numbers but allows fractional seasons", () => {
    expect(AnimeFormSchema.safeParse({ ...form, episode: 1.5 }).success).toBe(
      false,
    );
    expect(AnimeFormSchema.safeParse({ ...form, season: 1.5 }).success).toBe(
      true,
    );
  });
});

describe("EpisodeSchema", () => {
  it("accepts whole non-negative numbers only", () => {
    expect(EpisodeSchema.safeParse(0).success).toBe(true);
    expect(EpisodeSchema.safeParse(-1).success).toBe(false);
    expect(EpisodeSchema.safeParse(1.5).success).toBe(false);
  });
});

describe("ImportAnimeItemSchema", () => {
  it("replaces invalid fields with defaults instead of rejecting the row", () => {
    expect(
      ImportAnimeItemSchema.parse({
        title: "Naruto",
        season: "abc",
        episode: -5,
        episodes: null,
        status: "WATCHING",
        posterUrl: "ftp://example.com/x.jpg",
      }),
    ).toEqual({
      title: "Naruto",
      originalTitle: null,
      posterUrl: null,
      season: 1,
      episode: 0,
      episodes: 0,
      status: "AIRING",
    });
  });

  it("keeps the note undefined when the file has none, null when it is empty", () => {
    expect(ImportAnimeItemSchema.parse({ title: "A" }).note).toBeUndefined();
    expect(ImportAnimeItemSchema.parse({ title: "A", note: "" }).note).toBeNull();
    expect(ImportAnimeItemSchema.parse({ title: "A", note: " hi " }).note).toBe("hi");
  });

  it("rejects rows without a title", () => {
    expect(ImportAnimeItemSchema.safeParse({ title: " " }).success).toBe(false);
  });
});

describe("ImportAnimeListSchema", () => {
  it(`rejects more than ${MAX_IMPORT_ITEMS} rows`, () => {
    const rows = Array.from({ length: MAX_IMPORT_ITEMS + 1 }, () => ({}));
    expect(ImportAnimeListSchema.safeParse(rows).success).toBe(false);
  });
});

describe("TableSettingsInputSchema", () => {
  it("accepts a partial update", () => {
    expect(TableSettingsInputSchema.parse({ viewMode: "GRID" })).toEqual({
      viewMode: "GRID",
    });
  });

  it("rejects unknown keys", () => {
    expect(
      TableSettingsInputSchema.safeParse({ userId: "someone-else" }).success,
    ).toBe(false);
  });
});

describe("parseOrThrow", () => {
  it("returns parsed data", () => {
    expect(parseOrThrow(EpisodeSchema, 4)).toBe(4);
  });

  it("throws an ExpectedError with the first message", () => {
    expect(() => parseOrThrow(AnimeInputSchema, { ...validInput, title: "" }))
      .toThrowError(new ExpectedError("Title is required"));
  });
});
