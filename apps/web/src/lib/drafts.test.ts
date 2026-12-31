import { describe, expect, it } from "vitest";
import {
  clearLegacyDraft,
  draftStorageKey,
  legacyDraftStorageKey,
  numericSubmitValue,
  parseDraft,
  readDraft,
  type DraftStore,
} from "./drafts";

function memoryStore(initial: Record<string, string> = {}): DraftStore & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem: function (key: string) {
      return Object.prototype.hasOwnProperty.call(data, key) ? data[key] || null : null;
    },
    setItem: function (key: string, value: string) {
      data[key] = value;
    },
    removeItem: function (key: string) {
      delete data[key];
    },
  };
}

describe("draft scope", function () {
  it("includes game, round, and challenge type so play-again cannot reuse a draft", function () {
    expect(draftStorageKey("K7QM", 0, 2, "speed_math")).toBe("quiz:draft:K7QM:0:2:speed_math");
    expect(draftStorageKey("K7QM", 1, 2, "memory_sequence")).toBe("quiz:draft:K7QM:1:2:memory_sequence");
    expect(draftStorageKey("K7QM", 0, 2, "speed_math")).not.toBe(draftStorageKey("K7QM", 1, 2, "memory_sequence"));
  });

  it("clears the old room-and-index key left by the previous build", function () {
    const store = memoryStore({ "quiz:draft:K7QM:2": "12" });
    clearLegacyDraft(store, "K7QM", 2);
    expect(store.getItem(legacyDraftStorageKey("K7QM", 2))).toBeNull();
  });
});

describe("draft shape", function () {
  it("restores a numeric draft and a sequence draft of the matching shape", function () {
    expect(parseDraft("numeric", "12")).toBe("12");
    expect(parseDraft("numeric", "0")).toBe("0");
    expect(parseDraft("sequence", JSON.stringify(["▲", "●"]))).toEqual(["▲", "●"]);
  });

  it("rejects a leftover number when the round is a memory sequence", function () {
    expect(parseDraft("sequence", "12")).toBeNull();
    expect(parseDraft("sequence", JSON.stringify(12))).toBeNull();
    const key = draftStorageKey("K7QM", 1, 2, "memory_sequence");
    const store = memoryStore({ [key]: "12" });
    expect(readDraft(store, key, "sequence")).toBeNull();
    expect(store.getItem(key)).toBeNull();
  });

  it("never throws on corrupt draft text", function () {
    expect(parseDraft("sequence", "{nope")).toBeNull();
    expect(parseDraft("numeric", "[1,2]")).toBeNull();
  });
});

describe("numeric submit", function () {
  it("rejects empty or whitespace-only answers", function () {
    expect(numericSubmitValue("")).toBeNull();
    expect(numericSubmitValue("   ")).toBeNull();
  });

  it("allows an explicitly typed zero", function () {
    expect(numericSubmitValue("0")).toBe(0);
    expect(numericSubmitValue(" 0 ")).toBe(0);
  });
});
