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

export function targetShownAlone(scales: ScaleRow[], ask: string): boolean {
  return scales.some((row) => {
    const leftOnly = row.left.items.length === 1 && row.left.items[0] === ask && row.left.grams === 0;
    const rightOnly = row.right.items.length === 1 && row.right.items[0] === ask && row.right.grams === 0;
    const otherIsGrams = (side: ScaleSide) => side.items.length === 0;
    return (leftOnly && otherIsGrams(row.right)) || (rightOnly && otherIsGrams(row.left));
  });
}

function comboSide(objects: string[], weights: Record<string, number>, rng: Rng, avoidAlone?: string): ScaleSide {
  const count = Math.min(objects.length, rng.int(2, Math.min(3, objects.length)));
  let items = rng.shuffle(objects).slice(0, count);
  if (avoidAlone && items.length === 1 && items[0] === avoidAlone) {
    items = [objects.find((o) => o !== avoidAlone) || objects[0]!, avoidAlone];
  }
  return { items, grams: rng.int(0, 2) };
}

function balanceRow(left: ScaleSide, weights: Record<string, number>, rightItems: string[]): ScaleRow {
  const leftTotal = sideWeight(left, weights);
  const rightBase = rightItems.reduce((sum, item) => sum + (weights[item] ?? 0), 0);
  if (rightBase <= leftTotal) {
    return { left, right: { items: rightItems, grams: leftTotal - rightBase } };
  }
  return {
    left: { items: left.items, grams: left.grams + (rightBase - leftTotal) },
    right: { items: rightItems, grams: 0 },
  };
}

function makeScales(objects: string[], weights: Record<string, number>, rng: Rng, ask: string): ScaleRow[] {
  const rows: ScaleRow[] = [];
  const others = objects.filter((o) => o !== ask);
  const partner = others[0] || objects[0]!;
  rows.push(balanceRow({ items: [ask, partner], grams: 0 }, weights, [partner, partner]));
  for (let i = 0; i < objects.length; i++) {
    const left = comboSide(objects, weights, rng, ask);
    const rightItems = rng.shuffle(objects).slice(0, rng.int(1, Math.min(2, objects.length)));
    if (rightItems.length === 1 && rightItems[0] === ask && left.items.length === 0) {
      rightItems.push(partner);
    }
    rows.push(balanceRow(left, weights, rightItems));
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
    let weights: Record<string, number> = {};
    let scales: ScaleRow[] = [];
    let ask = objects[0] as string;
    for (let attempt = 0; attempt < 80; attempt++) {
      weights = {};
      for (const obj of objects) weights[obj] = rng.int(1, 9);
      ask = rng.pick(objects);
      scales = makeScales(objects, weights, rng, ask);
      const solved = uniqueSolution(objects, scales);
      if (solved && !targetShownAlone(scales, ask)) {
        weights = solved;
        break;
      }
    }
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
