import { describe, expect, it } from "vitest";
import {
  DEFAULT_LIST_URL_STATE,
  listStateKey,
  parseListUrlState,
  toListSearch,
} from "./list-url-state";

const parse = (search: string) => parseListUrlState(new URLSearchParams(search));

describe("parseListUrlState", () => {
  it("returns the defaults for an empty query string", () => {
    expect(parse("")).toEqual(DEFAULT_LIST_URL_STATE);
  });

  it("reads status, search and sort", () => {
    expect(parse("?status=COMPLETED&q=naruto&sort=updated")).toEqual({
      status: "COMPLETED",
      query: "naruto",
      sort: "updated",
    });
  });

  it("accepts the ALL status", () => {
    expect(parse("?status=ALL").status).toBe("ALL");
  });

  it("falls back to defaults for unknown values", () => {
    expect(parse("?status=WATCHING&sort=random")).toEqual(
      DEFAULT_LIST_URL_STATE,
    );
  });

  it("limits the search query to 200 characters", () => {
    expect(parse(`?q=${"a".repeat(500)}`).query).toHaveLength(200);
  });
});

describe("toListSearch", () => {
  it("leaves defaults out of the URL", () => {
    expect(toListSearch(DEFAULT_LIST_URL_STATE)).toBe("");
  });

  it("writes non-default values and trims the query", () => {
    expect(
      toListSearch({ status: "UPCOMING", query: "  frieren ", sort: "updated" }),
    ).toBe("?status=UPCOMING&q=frieren&sort=updated");
  });

  it("round-trips through parseListUrlState", () => {
    const state = { status: "ALL", query: "one piece", sort: "title" } as const;
    expect(parse(toListSearch(state))).toEqual(state);
  });
});

describe("listStateKey", () => {
  it("ignores surrounding whitespace in the query", () => {
    expect(
      listStateKey({ ...DEFAULT_LIST_URL_STATE, query: " naruto " }),
    ).toBe(listStateKey({ ...DEFAULT_LIST_URL_STATE, query: "naruto" }));
  });

  it("differs when any filter differs", () => {
    expect(
      listStateKey({ ...DEFAULT_LIST_URL_STATE, sort: "updated" }),
    ).not.toBe(listStateKey(DEFAULT_LIST_URL_STATE));
  });
});
