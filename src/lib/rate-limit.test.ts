import { describe, expect, it } from "vitest";
import {
  LOGIN_WINDOW_MS,
  keyKind,
  loginKey,
  loginKeys,
  minutesUntilUnblocked,
  tooManyAttemptsMessage,
} from "./rate-limit";

describe("loginKey / loginKeys", () => {
  it("normalizes case and whitespace", () => {
    expect(loginKey("email", "  User@Mail.com ")).toBe("email:user@mail.com");
  });

  it("adds an IP key only when the IP is known", () => {
    expect(loginKeys("a@b.c", "1.2.3.4")).toEqual(["email:a@b.c", "ip:1.2.3.4"]);
    expect(loginKeys("a@b.c", null)).toEqual(["email:a@b.c"]);
  });

  it("tells the kind from a key", () => {
    expect(keyKind("ip:1.2.3.4")).toBe("ip");
    expect(keyKind("email:a@b.c")).toBe("email");
  });
});

describe("minutesUntilUnblocked", () => {
  const now = 1_000_000_000;

  it("rounds up to whole minutes", () => {
    const oldest = now - LOGIN_WINDOW_MS + 90_000; // 1.5 min left
    expect(minutesUntilUnblocked(oldest, now)).toBe(2);
  });

  it("is never below 1", () => {
    expect(minutesUntilUnblocked(now - LOGIN_WINDOW_MS - 5_000, now)).toBe(1);
  });
});

describe("tooManyAttemptsMessage", () => {
  it("pluralizes minutes", () => {
    expect(tooManyAttemptsMessage(1)).toContain("1 minute.");
    expect(tooManyAttemptsMessage(5)).toContain("5 minutes.");
  });
});
