import { TIMERS_MS } from "@quiz/protocol";
import { scoreFromAccuracy } from "./scoring.js";
import type { ChallengeModule, Rng } from "./types.js";

export interface ScaleSide {
  items: string[];
  grams: number;
}

export interface ScaleRow {
  left: ScaleSide;
  right: ScaleSide;
}

export interface ScalesPrivate {
  objects: string[];
  weights: Record<string, number>;
  ask: string;
  answer: number;
  scales: ScaleRow[];
}

const OBJECTS = ["A", "B", "C", "D"];

function sideWeight(side: ScaleSide, weights: Record<string, number>): number {
  return side.items.reduce((sum, item) => sum + (weights[item] ?? 0), 0) + side.grams;
}

export function uniqueSolution(objects: string[], scales: ScaleRow[]): Record<string, number> | null {
  const n = objects.length;
  const found: Record<string, number>[] = [];
  const weights: Record<string, number> = {};
  const rec = (i: number) => {
    if (found.length > 1) return;
    if (i === n) {
      const ok = scales.every((row) => sideWeight(row.left, weights) === sideWeight(row.right, weights));
      if (ok) found.push({ ...weights });
      return;
    }
    const name = objects[i] as string;
    for (let w = 1; w <= 9; w++) {
      weights[name] = w;
      rec(i + 1);
    }
  };
  rec(0);
  return found.length === 1 ? (found[0] as Record<string, number>) : null;
}

function makeScales(objects: string[], weights: Record<string, number>, rng: Rng, difficulty: 1 | 2 | 3): ScaleRow[] {
  const rows: ScaleRow[] = objects.map((obj) => ({
    left: { items: [obj], grams: 0 },
    right: { items: [], grams: weights[obj] ?? 1 },
  }));
  if (difficulty >= 2 && objects.length >= 2) {
    const a = objects[0] as string;
    const b = objects[1] as string;
    rows.push({
      left: { items: [a, b], grams: 0 },
      right: { items: [], grams: (weights[a] ?? 0) + (weights[b] ?? 0) },
    });
  }
  if (difficulty >= 3 && objects.length >= 3) {
    const a = objects[0] as string;
    const c = objects[2] as string;
    const extra = rng.int(0, 2);
    rows.push({
      left: { items: [a, c], grams: extra },
      right: { items: [objects[1] as string], grams: (weights[a] ?? 0) + (weights[c] ?? 0) + extra - (weights[objects[1] as string] ?? 0) },
    });
  }
  return rng.shuffle(rows);
}

export const balanceScales: ChallengeModule<
  ScalesPrivate,
  { prompt: string; scales: ScaleRow[]; ask: string },
  { kind: "numeric"; prompt: string; min: number; max: number },
  number
> = {
  type: "balance_scales",
  generate(input, rng) {
    const count = input.difficulty === 1 ? 2 : input.difficulty === 2 ? 3 : 4;
    const objects = OBJECTS.slice(0, count);
    const weights: Record<string, number> = {};
    for (const obj of objects) weights[obj] = rng.int(1, 9);
    const scales = makeScales(objects, weights, rng, input.difficulty);
    const ask = rng.pick(objects);
    const answer = weights[ask] ?? 1;
    return {
      private: { objects, weights, ask, answer, scales },
      tv: { prompt: `Quanto pesa ${ask}?`, scales, ask },
      phone: { kind: "numeric", prompt: `Peso de ${ask} (1 a 9)`, min: 1, max: 9 },
      introMs: TIMERS_MS.ROUND_INTRO,
      answerMs: TIMERS_MS.balance_scales,
    };
  },
  validate(_priv, payload) {
    const value = typeof payload === "number" ? payload : Number(payload);
    if (!Number.isInteger(value) || value < 1 || value > 9) return { error: "INVALID_ANSWER" };
    return value;
  },
  score(priv, answer, timing) {
    const accuracy = answer === priv.answer ? 1 : 0;
    return scoreFromAccuracy(accuracy, timing, accuracy ? "Certo" : `Pesava ${priv.answer}`);
  },
  reveal(priv) {
    return { ask: priv.ask, answer: priv.answer, weights: priv.weights };
  },
};
