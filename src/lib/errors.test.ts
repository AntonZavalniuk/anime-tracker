import { describe, expect, it } from "vitest";
import { getUniqueViolation, isUniqueViolation } from "./errors";

describe("getUniqueViolation", () => {
  it("reads sqlState and the constraint", () => {
    expect(
      getUniqueViolation({ sqlState: "23505", constraint: "User_email_key" }),
    ).toEqual({ constraint: "User_email_key" });
  });

  it("finds a violation wrapped in a cause", () => {
    const error = new Error("query failed", { cause: { code: "23505" } });
    expect(getUniqueViolation(error)).toEqual({ constraint: null });
    expect(isUniqueViolation(error)).toBe(true);
  });

  it("ignores other errors", () => {
    expect(isUniqueViolation(new Error("boom"))).toBe(false);
    expect(isUniqueViolation({ sqlState: "23503" })).toBe(false);
    expect(isUniqueViolation(null)).toBe(false);
  });
});
