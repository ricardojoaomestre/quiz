import { describe, expect, it } from "vitest";
import {
  clearPlayerSession,
  playerSessionKey,
  readPlayerSession,
  writePlayerSession,
  type SessionStore,
} from "./playerSession";

function memoryStore(initial: Record<string, string> = {}): SessionStore & { data: Record<string, string> } {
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

describe("player session", () => {
  it("stores one token per room in the persistent store", () => {
    const store = memoryStore();
    writePlayerSession("k7qm", "tok-a", store);
    writePlayerSession("ZZ99", "tok-b", store);
    expect(playerSessionKey("k7qm")).toBe("quiz:session:K7QM");
    expect(readPlayerSession("K7QM", store)).toBe("tok-a");
    expect(readPlayerSession("zz99", store)).toBe("tok-b");
    clearPlayerSession("K7QM", store);
    expect(readPlayerSession("K7QM", store)).toBeNull();
    expect(readPlayerSession("ZZ99", store)).toBe("tok-b");
  });
});
