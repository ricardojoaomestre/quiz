import { TIMERS_MS } from "@quiz/protocol";
import { scoreFromAccuracy } from "./scoring.js";
import type { ChallengeModule, Rng } from "./types.js";

export interface ScaleRow {
  left: string[];
  right: string[];
}

export interface ScalesPrivate {
  emojis: string[];
  weights: Record<string, number>;
  scales: ScaleRow[];
  askEmoji: string;
  askCount: number;
  unitEmoji: string;
  answer: number;
  prompt: string;
}

export const SCALE_EMOJIS = ["🍎", "🍌", "🍉", "🍇", "🍓", "🍋", "🍊", "🍒", "🥝", "🍑", "🍍", "🥕", "🌽", "⭐", "🎈", "🎁"];

const MAX_PAN = 6;
const MAX_ANSWER = 12;

function panWeight(items: string[], weights: Record<string, number>): number {
  return items.reduce((sum, item) => sum + (weights[item] ?? 0), 0);
}

function repeat(emoji: string, count: number): string[] {
  return Array.from({ length: count }, () => emoji);
}

export function pansWithinLimit(scales: ScaleRow[]): boolean {
  return scales.every((row) => row.left.length > 0 && row.right.length > 0 && row.left.length <= MAX_PAN && row.right.length <= MAX_PAN);
}

export function uniqueAnswer(
  emojis: string[],
  scales: ScaleRow[],
  askEmoji: string,
  askCount: number,
  unitEmoji: string,
): number | null {
  const answers = new Set<number>();
  const weights: Record<string, number> = {};
  const rec = (i: number) => {
    if (answers.size > 1) return;
    if (i === emojis.length) {
      const balanced = scales.every((row) => panWeight(row.left, weights) === panWeight(row.right, weights));
      if (!balanced) return;
      const unit = weights[unitEmoji] ?? 0;
      const ask = weights[askEmoji] ?? 0;
      if (unit <= 0 || ask <= 0) return;
      const total = askCount * ask;
      if (total % unit !== 0) return;
      answers.add(total / unit);
      return;
    }
    const name = emojis[i] as string;
    for (let w = 1; w <= 9; w++) {
      weights[name] = w;
      rec(i + 1);
    }
  };
  rec(0);
  if (answers.size !== 1) return null;
  return [...answers][0] as number;
}

function question(askCount: number, askEmoji: string, unitEmoji: string): string {
  return "Quantas " + unitEmoji + " pesam o mesmo que " + askCount + " " + askEmoji + "?";
}

function buildPuzzle(difficulty: 1 | 2 | 3, rng: Rng): ScalesPrivate | null {
  const picked = rng.shuffle(SCALE_EMOJIS);
  if (difficulty === 1) {
    const heavy = picked[0] as string;
    const light = picked[1] as string;
    const multiple = rng.int(2, 4);
    const askCount = rng.int(2, 3);
    const answer = askCount * multiple;
    if (answer > MAX_ANSWER || multiple > MAX_PAN) return null;
    const scales = [{ left: [heavy], right: repeat(light, multiple) }];
    return {
      emojis: [heavy, light],
      weights: { [heavy]: multiple, [light]: 1 },
      scales,
      askEmoji: heavy,
      askCount,
      unitEmoji: light,
      answer,
      prompt: question(askCount, heavy, light),
    };
  }
  if (difficulty === 2) {
    const top = picked[0] as string;
    const mid = picked[1] as string;
    const unit = picked[2] as string;
    const first = rng.int(2, 3);
    const second = rng.int(2, 3);
    const answer = first * second;
    if (answer > MAX_ANSWER) return null;
    const scales = [
      { left: [top], right: repeat(mid, first) },
      { left: [mid], right: repeat(unit, second) },
    ];
    return {
      emojis: [top, mid, unit],
      weights: { [top]: answer, [mid]: second, [unit]: 1 },
      scales,
      askEmoji: top,
      askCount: 1,
      unitEmoji: unit,
      answer,
      prompt: question(1, top, unit),
    };
  }
  const heavy = picked[0] as string;
  const light = picked[1] as string;
  const unit = picked[2] as string;
  const heavyUnits = rng.int(2, 3);
  const lightUnits = rng.int(1, 3);
  const mixed = heavyUnits + lightUnits;
  const askCount = lightUnits === 1 ? 2 : rng.int(1, 2);
  const answer = askCount * lightUnits;
  if (mixed > MAX_PAN || answer > MAX_ANSWER) return null;
  const scales = [
    { left: [heavy], right: repeat(unit, heavyUnits) },
    { left: [heavy, light], right: repeat(unit, mixed) },
  ];
  return {
    emojis: [heavy, light, unit],
    weights: { [heavy]: heavyUnits, [light]: lightUnits, [unit]: 1 },
    scales,
    askEmoji: light,
    askCount,
    unitEmoji: unit,
    answer,
    prompt: question(askCount, light, unit),
  };
}

export const balanceScales: ChallengeModule<
  ScalesPrivate,
  { prompt: string; scales: ScaleRow[] },
  { kind: "numeric"; prompt: string; min: number; max: number },
  number
> = {
  type: "balance_scales",
  generate(input, rng) {
    let puzzle: ScalesPrivate | null = null;
    for (let attempt = 0; attempt < 40; attempt++) {
      const candidate = buildPuzzle(input.difficulty, rng);
      if (!candidate) continue;
      const solved = uniqueAnswer(candidate.emojis, candidate.scales, candidate.askEmoji, candidate.askCount, candidate.unitEmoji);
      if (solved === candidate.answer && pansWithinLimit(candidate.scales)) {
        puzzle = candidate;
        break;
      }
    }
    if (!puzzle) {
      puzzle = buildPuzzle(1, rng) as ScalesPrivate;
    }
    return {
      private: puzzle,
      tv: { prompt: puzzle.prompt, scales: puzzle.scales },
      phone: { kind: "numeric", prompt: puzzle.prompt, min: 1, max: MAX_ANSWER },
      introMs: TIMERS_MS.ROUND_INTRO,
      answerMs: TIMERS_MS.balance_scales,
    };
  },
  validate(_priv, payload) {
    const value = typeof payload === "number" ? payload : Number(payload);
    if (!Number.isInteger(value) || value < 1 || value > 20) return { error: "INVALID_ANSWER" };
    return value;
  },
  score(priv, answer, timing) {
    const accuracy = answer === priv.answer ? 1 : 0;
    return scoreFromAccuracy(accuracy, timing, accuracy ? "Certo" : "Eram " + priv.answer);
  },
  reveal(priv) {
    return {
      answer: priv.answer,
      prompt: priv.prompt,
      askEmoji: priv.askEmoji,
      askCount: priv.askCount,
      unitEmoji: priv.unitEmoji,
      scales: priv.scales,
      solution: {
        left: repeat(priv.askEmoji, priv.askCount),
        right: repeat(priv.unitEmoji, priv.answer),
      },
    };
  },
};
