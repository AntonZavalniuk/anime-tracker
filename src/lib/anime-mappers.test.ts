import { describe, expect, it } from "vitest";
import { toExportedAnime, toFilterableAnime, toTableSettings } from "./anime-mappers";

const row = {
  id: "abc",
  title: "Frieren",
  originalTitle: "Sousou no Frieren",
  season: 1,
  episode: 3,
  episodes: 28,
  status: "AIRING" as const,
  posterUrl: null,
  // Database-only fields that must not reach the client
  userId: "user-1",
  createdAt: "2026-01-01",
};

describe("toFilterableAnime", () => {
  it("keeps only the fields the UI uses", () => {
    expect(toFilterableAnime(row)).toEqual({
      id: "abc",
      title: "Frieren",
      originalTitle: "Sousou no Frieren",
      season: 1,
      episode: 3,
      episodes: 28,
      status: "AIRING",
      posterUrl: null,
    });
  });
});

describe("toExportedAnime", () => {
  it("drops the id so the file can be imported into any account", () => {
    expect(toExportedAnime(row)).not.toHaveProperty("id");
    expect(toExportedAnime(row)).not.toHaveProperty("userId");
  });
});

describe("toTableSettings", () => {
  it("picks the three settings", () => {
    expect(
      toTableSettings({
        viewMode: "GRID",
        showOriginalTitle: false,
        showPosterInTableRow: true,
        ...{ id: "s1", userId: "user-1" },
      }),
    ).toEqual({
      viewMode: "GRID",
      showOriginalTitle: false,
      showPosterInTableRow: true,
    });
  });
});
