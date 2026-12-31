import { describe, expect, it } from "vitest";
import { createRng } from "./rng.js";
import { registry } from "./registry.js";
import { targetShownAlone, uniqueSolution } from "./balance_scales.js";
import { closenessAccuracy, estimateAccuracy, reactionAccuracy, scoreFromAccuracy } from "./scoring.js";
import { buildPlaylist, difficultyForRound } from "./playlist.js";
import { reactionReceiveOk } from "./reaction.js";
import type { ChallengeType } from "@quiz/protocol";

const types = Object.keys(registry) as ChallengeType[];

function gen(type: ChallengeType, seed: string, difficulty: 1 | 2 | 3 = 1) {
  const rng = createRng(seed);
  return registry[type].generate(
    { seed, difficulty, locale: "pt-PT", playerCount: 8, usedTriviaIds: [] },
    rng,
  );
}

describe("rng", () => {
  it("is deterministic", () => {
    const a = createRng("abc");
    const b = createRng("abc");
    expect([a.next(), a.next(), a.int(1, 10)]).toEqual([b.next(), b.next(), b.int(1, 10)]);
  });
});

describe("scoring", () => {
  it("gives 1400 for perfect instant accuracy", () => {
    const result = scoreFromAccuracy(1, { remainingMs: 1000, durationMs: 1000, receivedAt: 0 }, "ok");
    expect(result.points).toBe(1400);
  });
  it("maps closeness and estimate", () => {
    expect(closenessAccuracy(10, 10)).toBe(1);
    expect(closenessAccuracy(5, 10)).toBe(0.5);
    expect(estimateAccuracy(50, 50)).toBe(1);
    expect(estimateAccuracy(80, 50)).toBe(0);
    expect(reactionAccuracy(80, false)).toBe(0);
    expect(reactionAccuracy(150, false)).toBe(1);
    expect(reactionAccuracy(1000, false)).toBe(0);
    expect(reactionAccuracy(200, true)).toBe(0);
  });
});

describe.each(types)("module %s", (type) => {
  it("same seed yields same private and views", () => {
    const a = gen(type, "seed-1", 2);
    const b = gen(type, "seed-1", 2);
    expect(a.private).toEqual(b.private);
    expect(a.tv).toEqual(b.tv);
    expect(a.phone).toEqual(b.phone);
  });

  it("does not put an answer field on tv/phone views", () => {
    const g = gen(type, "seed-views", 2);
    const blob = JSON.stringify({ tv: g.tv, phone: g.phone });
    expect(blob).not.toMatch(/"answer"/);
    expect(blob).not.toMatch(/"correctId"/);
    expect(blob).not.toMatch(/"oddIndex"/);
    expect(blob).not.toMatch(/"weights"/);
  });
});

describe("speed_math", () => {
  it("scores exact answers", () => {
    const g = gen("speed_math", "math-1", 1);
    const priv = g.private as { answer: number };
    const ok = registry.speed_math.validate(priv, priv.answer);
    expect(ok).toBe(priv.answer);
    const scored = registry.speed_math.score(priv, priv.answer, { remainingMs: 6000, durationMs: 12000, receivedAt: 1 });
    expect(scored.accuracy).toBe(1);
    const wrong = registry.speed_math.score(priv, priv.answer + 1, { remainingMs: 6000, durationMs: 12000, receivedAt: 1 });
    expect(wrong.accuracy).toBe(0);
  });
});

describe("count_objects", () => {
  it("counts targets and gives partial credit", () => {
    const g = gen("count_objects", "count-1", 1);
    const priv = g.private as { count: number; shapes: { target: boolean }[] };
    expect(priv.shapes.filter((s) => s.target)).toHaveLength(priv.count);
    const tv = g.tv as { shapes: { target?: boolean }[] };
    expect(tv.shapes.every((s) => s.target === undefined)).toBe(true);
    const reveal = registry.count_objects.reveal(priv) as { targets: boolean[]; count: number };
    expect(reveal.targets.filter(Boolean)).toHaveLength(priv.count);
    const close = registry.count_objects.score(priv, priv.count + 1, { remainingMs: 0, durationMs: 20000, receivedAt: 1 });
    expect(close.accuracy).toBeGreaterThan(0);
    expect(close.accuracy).toBeLessThan(1);
  });
});

describe("balance_scales", () => {
  it("is uniquely solvable across seeds and difficulties", () => {
    for (const difficulty of [1, 2, 3] as const) {
      for (let i = 0; i < 50; i++) {
        const g = gen("balance_scales", `sc-${difficulty}-${i}`, difficulty);
        const priv = g.private as { objects: string[]; scales: never[]; weights: Record<string, number>; answer: number; ask: string };
        const solved = uniqueSolution(priv.objects, priv.scales);
        expect(solved).not.toBeNull();
        expect(solved?.[priv.ask]).toBe(priv.answer);
        expect(targetShownAlone(priv.scales, priv.ask)).toBe(false);
      }
    }
  });
});

describe("odd_colour", () => {
  it("has exactly one odd cell and shrinks delta with difficulty", () => {
    const d1 = gen("odd_colour", "odd-a", 1).private as { size: number; oddIndex: number; base: { l: number }; odd: { l: number } };
    const d3 = gen("odd_colour", "odd-a", 3).private as { size: number; base: { l: number }; odd: { l: number } };
    expect(d1.size).toBe(3);
    expect(d3.size).toBe(5);
    expect(Math.abs(d1.odd.l - d1.base.l)).toBeGreaterThan(Math.abs(d3.odd.l - d3.base.l));
    const tv = gen("odd_colour", "odd-a", 1).tv as { cells: string[] };
    const unique = new Set(tv.cells);
    expect(unique.size).toBe(2);
  });
});

describe("memory_sequence", () => {
  it("scores prefix length", () => {
    const g = gen("memory_sequence", "mem-1", 1);
    const priv = g.private as { sequence: string[] };
    const full = registry.memory_sequence.score(priv, priv.sequence, { remainingMs: 0, durationMs: 15000, receivedAt: 1 });
    expect(full.accuracy).toBe(1);
    const partial = registry.memory_sequence.score(priv, priv.sequence.slice(0, 1), {
      remainingMs: 0,
      durationMs: 15000,
      receivedAt: 1,
    });
    expect(partial.accuracy).toBeCloseTo(1 / priv.sequence.length);
  });
});

describe("estimate_pct", () => {
  it("stays in 10-90", () => {
    for (let i = 0; i < 20; i++) {
      const priv = gen("estimate_pct", `est-${i}`, 3).private as { percent: number };
      expect(priv.percent).toBeGreaterThanOrEqual(10);
      expect(priv.percent).toBeLessThanOrEqual(90);
    }
  });
  it("does not ship filled/total on the TV payload", () => {
    const tv = gen("estimate_pct", "est-tv", 2).tv as Record<string, unknown>;
    expect(tv.filled).toBeUndefined();
    expect(tv.total).toBeUndefined();
    expect(Array.isArray(tv.dots)).toBe(true);
  });
});

describe("reaction", () => {
  it("accepts the server window", () => {
    expect(reactionReceiveOk(1000, 1100)).toBe(true);
    expect(reactionReceiveOk(900, 1100)).toBe(false);
    expect(reactionReceiveOk(5000, 1100)).toBe(false);
  });
  it("treats sub-100ms reports as false starts", () => {
    const priv = gen("reaction", "rx", 1).private;
    const validated = registry.reaction.validate(priv, { reactionMs: 40, falseStart: false }) as {
      falseStart: boolean;
    };
    expect(validated.falseStart).toBe(true);
  });
});

describe("trivia", () => {
  it("shuffles options and scores the correct id", () => {
    const g = gen("trivia", "tr-1", 1);
    const priv = g.private as { correctId: string; options: { id: string }[] };
    expect(priv.options).toHaveLength(4);
    const scored = registry.trivia.score(priv, priv.correctId, { remainingMs: 1000, durationMs: 15000, receivedAt: 1 });
    expect(scored.accuracy).toBe(1);
  });
});

describe("playlist", () => {
  it("builds a 14-round constrained playlist", () => {
    const list = buildPlaylist(createRng("game-1"), 14);
    expect(list).toHaveLength(14);
    expect(list[0]).not.toBe("trivia");
    for (const type of ["count_objects", "balance_scales", "speed_math", "reaction", "memory_sequence", "odd_colour", "estimate_pct"]) {
      expect(list).toContain(type);
    }
    expect(list.filter((t) => t === "trivia")).toHaveLength(3);
    for (let i = 1; i < list.length; i++) expect(list[i]).not.toBe(list[i - 1]);
  });
  it("uses the default difficulty curve", () => {
    expect(difficultyForRound(0, 14)).toBe(1);
    expect(difficultyForRound(5, 14)).toBe(2);
    expect(difficultyForRound(12, 14)).toBe(3);
  });
});
