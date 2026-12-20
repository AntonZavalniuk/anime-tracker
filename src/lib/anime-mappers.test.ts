import { describe, expect, it } from "vitest";
import {
  placeBySort,
  toExportedAnime,
  toFilterableAnime,
  toTableSettings,
} from "./anime-mappers";

const row = {
  id: "abc",
  title: "Frieren",
  originalTitle: "Sousou no Frieren",
  season: 1,
  episode: 3,
  episodes: 28,
  status: "AIRING" as const,
  posterUrl: null,
  note: "Great OST",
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
      note: "Great OST",
    });
  });
});

describe("toExportedAnime", () => {
  it("drops the id so the file can be imported into any account", () => {
    expect(toExportedAnime(row)).not.toHaveProperty("id");
    expect(toExportedAnime(row)).not.toHaveProperty("userId");
    expect(toExportedAnime(row).note).toBe("Great OST");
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

describe("placeBySort", () => {
  const a = (id: string, title: string) => ({ id, title });
  const list = [a("1", "Bleach"), a("2", "One Piece")];
  const ids = (items: { id: string }[]) => items.map((i) => i.id);

  it("puts the item first when sorted by update", () => {
    expect(ids(placeBySort(list, a("3", "Naruto"), "updated", false))).toEqual([
      "3",
      "1",
      "2",
    ]);
  });

  it("inserts by title in the middle, at the start and at the end", () => {
    expect(ids(placeBySort(list, a("3", "Naruto"), "title", false))).toEqual([
      "1",
      "3",
      "2",
    ]);
    expect(ids(placeBySort(list, a("3", "Akira"), "title", false))).toEqual([
      "3",
      "1",
      "2",
    ]);
    expect(ids(placeBySort(list, a("3", "Zetsuen"), "title", false))).toEqual([
      "1",
      "2",
      "3",
    ]);
  });

  it("leaves out an item that belongs to a page that is not loaded yet", () => {
    expect(ids(placeBySort(list, a("3", "Zetsuen"), "title", true))).toEqual([
      "1",
      "2",
    ]);
  });

  it("breaks title ties by id", () => {
    expect(ids(placeBySort(list, a("0", "Bleach"), "title", false))).toEqual([
      "0",
      "1",
      "2",
    ]);
  });

  it("replaces an existing entry instead of duplicating it", () => {
    expect(
      ids(placeBySort(list, a("1", "Zetsuen"), "title", false)),
    ).toEqual(["2", "1"]);
  });
});
