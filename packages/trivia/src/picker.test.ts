import { describe, expect, it } from "vitest";
import { TRIVIA_PACK } from "./pack.js";
import { pickTrivia } from "./picker.js";

const rng = {
  pick<T>(items: T[]): T {
    const item = items[0];
    if (item === undefined) throw new Error("empty");
    return item;
  },
};

describe("trivia pack", () => {
  it("has at least 40 unique pt-PT items", () => {
    expect(TRIVIA_PACK.length).toBeGreaterThanOrEqual(40);
    const ids = new Set(TRIVIA_PACK.map((q) => q.id));
    expect(ids.size).toBe(TRIVIA_PACK.length);
    for (const item of TRIVIA_PACK) {
      expect(item.options).toHaveLength(4);
      expect(item.question.length).toBeGreaterThan(8);
    }
  });

  it("never repeats until the pack is exhausted", () => {
    const used: string[] = [];
    for (let i = 0; i < TRIVIA_PACK.length; i++) {
      const { item, recycled } = pickTrivia(used, rng);
      expect(recycled).toBe(false);
      expect(used).not.toContain(item.id);
      used.push(item.id);
    }
    const again = pickTrivia(used, rng);
    expect(again.recycled).toBe(true);
  });
});
