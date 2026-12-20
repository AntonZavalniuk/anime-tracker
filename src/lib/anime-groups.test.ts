import { describe, expect, it } from "vitest";
import {
  countGroups,
  groupAnimeBySeries,
  pickDefaultSeason,
  pruneGroupIfNotOnTab,
  selectGroupPage,
  type GroupableAnime,
} from "./anime-groups";

const a = (
  id: string,
  title: string,
  season: number,
  status: GroupableAnime["status"],
  updatedAt = "2026-01-01",
): GroupableAnime => ({
  id,
  title,
  originalTitle: null,
  season,
  episode: 0,
  episodes: 12,
  status,
  posterUrl: null,
  note: null,
  updatedAt,
});

const rows = [
  a("1", "Attack on Titan", 1, "COMPLETED", "2026-01-03"),
  a("2", "attack on titan ", 2, "COMPLETED", "2026-01-02"),
  a("3", "Attack on Titan", 3, "AIRING", "2026-01-01"),
  a("4", "Bleach", 1, "COMPLETED", "2026-02-01"),
  a("5", "Naruto", 1, "UPCOMING", "2026-01-15"),
];
const ids = (r: { id: string }[]) => r.map((x) => x.id);
const base = { status: "ALL", query: "", sort: "title", offset: 0, limit: 25 } as const;

describe("groupAnimeBySeries", () => {
  it("merges seasons regardless of case and edge spaces, sorted by season", () => {
    const groups = groupAnimeBySeries([rows[2], rows[3], rows[1], rows[0]]);
    expect(groups.map((g) => g.key)).toEqual(["attack on titan", "bleach"]);
    expect(ids(groups[0].seasons)).toEqual(["1", "2", "3"]);
  });
});

describe("pickDefaultSeason", () => {
  const seasons = rows.slice(0, 3);
  it("prefers the airing season, else the latest on the tab", () => {
    expect(pickDefaultSeason(seasons, "ALL").id).toBe("3");
    expect(pickDefaultSeason(seasons, "AIRING").id).toBe("3");
    expect(pickDefaultSeason(seasons, "COMPLETED").id).toBe("2");
    expect(pickDefaultSeason(seasons.slice(0, 2), "ALL").id).toBe("2");
  });
});

describe("selectGroupPage", () => {
  it("returns all seasons of a group on any tab where one season matches", () => {
    const page = selectGroupPage(rows, { ...base, status: "AIRING" });
    expect(ids(page.rows)).toEqual(["1", "2", "3"]);
    const done = selectGroupPage(rows, { ...base, status: "COMPLETED" });
    expect(ids(done.rows)).toEqual(["1", "2", "3", "4"]);
  });

  it("pages by group, never splitting seasons", () => {
    const first = selectGroupPage(rows, { ...base, limit: 1 });
    expect(ids(first.rows)).toEqual(["1", "2", "3"]);
    expect(first.hasMore).toBe(true);
    const second = selectGroupPage(rows, { ...base, limit: 1, offset: 1 });
    expect(ids(second.rows)).toEqual(["4"]);
  });

  it("sorts groups by latest update", () => {
    const page = selectGroupPage(rows, { ...base, sort: "updated" });
    expect(ids(page.rows)).toEqual(["4", "5", "1", "2", "3"]);
  });

  it("searches case-insensitively in any season", () => {
    const page = selectGroupPage(rows, { ...base, query: "titan" });
    expect(ids(page.rows)).toEqual(["1", "2", "3"]);
  });
});

describe("search in notes", () => {
  it("also matches the note of a season", () => {
    const withNote = [
      ...rows,
      { ...a("6", "Frieren", 1, "AIRING"), note: "Great OST by Evan Call" },
    ];
    const page = selectGroupPage(withNote, { ...base, query: "evan call" });
    expect(ids(page.rows)).toEqual(["6"]);
  });
});

describe("countGroups", () => {
  it("counts anime, not seasons", () => {
    expect(countGroups(rows)).toEqual({
      ALL: 3,
      AIRING: 1,
      COMPLETED: 2,
      UPCOMING: 1,
    });
  });
});

describe("pruneGroupIfNotOnTab", () => {
  it("drops a group only when none of its seasons is on the tab", () => {
    expect(pruneGroupIfNotOnTab(rows, "attack on titan", "AIRING")).toBe(rows);
    const done = rows.map((r) => (r.id === "3" ? { ...r, status: "COMPLETED" as const } : r));
    expect(ids(pruneGroupIfNotOnTab(done, "attack on titan", "AIRING"))).toEqual(["4", "5"]);
    expect(pruneGroupIfNotOnTab(done, "attack on titan", "ALL")).toBe(done);
  });
});
