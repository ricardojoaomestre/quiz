import { describe, expect, it } from "vitest";
import { isAvatarId, isRoomCode, sanitizeNickname } from "./sanitize";
import { isClientIntent } from "./messages";

describe("room codes", () => {
  it("accepts alphabet codes", () => {
    expect(isRoomCode("K7QM")).toBe(true);
  });
  it("rejects confusing characters", () => {
    expect(isRoomCode("O0I1")).toBe(false);
    expect(isRoomCode("ABC")).toBe(false);
  });
});

describe("sanitizeNickname", () => {
  it("trims and strips html", () => {
    expect(sanitizeNickname("  <b>Ana</b>  ")).toBe("Ana");
  });
  it("rejects too short or too long", () => {
    expect(sanitizeNickname("A")).toBeNull();
    expect(sanitizeNickname("abcdefghijklmnop")).toBeNull();
  });
  it("normalizes NFKC", () => {
    expect(sanitizeNickname("Ａna")).toBe("Ana");
  });
});

describe("avatars", () => {
  it("accepts catalog ids", () => {
    expect(isAvatarId("cobalt-none")).toBe(true);
    expect(isAvatarId("raposa")).toBe(false);
    expect(isAvatarId("dragon")).toBe(false);
  });
});

describe("protocol envelope", () => {
  it("requires v:1", () => {
    expect(isClientIntent({ v: 1, type: "CLOCK_PING", t0: 1 })).toBe(true);
    expect(isClientIntent({ type: "CLOCK_PING" })).toBe(false);
  });
});
