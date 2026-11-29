import { describe, expect, it } from "vitest";
import {
  ExpectedError,
  toActionResult,
  unwrapActionResult,
} from "./action-result";

describe("toActionResult", () => {
  it("wraps the returned data", async () => {
    await expect(toActionResult(async () => 42)).resolves.toEqual({
      ok: true,
      data: 42,
    });
  });

  it("returns expected errors as values", async () => {
    await expect(
      toActionResult(async () => {
        throw new ExpectedError("Already in your list");
      }),
    ).resolves.toEqual({ ok: false, error: "Already in your list" });
  });

  it("rethrows unexpected errors (and Next.js redirects)", async () => {
    const boom = new Error("database is down");
    await expect(
      toActionResult(async () => {
        throw boom;
      }),
    ).rejects.toBe(boom);
  });
});

describe("unwrapActionResult", () => {
  it("returns the data of a successful result", async () => {
    await expect(
      unwrapActionResult(Promise.resolve({ ok: true as const, data: "x" })),
    ).resolves.toBe("x");
  });

  it("throws the user-facing message of a failed result", async () => {
    await expect(
      unwrapActionResult(
        Promise.resolve({ ok: false as const, error: "Nope" }),
      ),
    ).rejects.toThrowError("Nope");
  });
});
