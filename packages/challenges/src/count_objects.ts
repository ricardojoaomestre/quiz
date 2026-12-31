import { TIMERS_MS } from "@quiz/protocol";
import { relativeEstimateAccuracy, scoreFromAccuracy } from "./scoring.js";
import type { ChallengeModule } from "./types.js";

export interface CountItem {
  emoji: string;
  x: number;
  y: number;
  size: number;
}

export interface CountPrivate {
  emoji: string;
  count: number;
  items: CountItem[];
  visibleMs: number;
}

const TARGETS = ["🎈", "⭐", "🍀", "🍪", "🌸", "🐟", "🍄", "🎁"];
const DISTRACTORS = ["🔵", "🟢", "🟣", "⚫", "🟤"];
const MAX_ITEMS = 420;

export type CountTvItem = CountItem;

export const countObjects: ChallengeModule<
  CountPrivate,
  { prompt: string; items: CountTvItem[]; emoji: string; visibleMs: number },
  { kind: "numeric"; prompt: string; min: number; max: number },
  number
> = {
  type: "count_objects",
  generate(input, rng) {
    const count =
      input.difficulty === 1 ? rng.int(60, 120) : input.difficulty === 2 ? rng.int(140, 240) : rng.int(260, 400);
    const distractors = input.difficulty === 1 ? rng.int(6, 12) : input.difficulty === 2 ? rng.int(12, 24) : rng.int(18, 36);
    const emoji = rng.pick(TARGETS);
    const items: CountItem[] = [];
    const size = count > 240 ? 2.1 : count > 140 ? 2.5 : 3.0;
    for (let i = 0; i < count; i++) {
      items.push({
        emoji,
        x: rng.int(3, 97),
        y: rng.int(6, 94),
        size: size + rng.int(0, 10) / 10,
      });
    }
    for (let i = 0; i < distractors && items.length < MAX_ITEMS; i++) {
      items.push({
        emoji: rng.pick(DISTRACTORS),
        x: rng.int(3, 97),
        y: rng.int(6, 94),
        size: size,
      });
    }
    const shuffled = rng.shuffle(items);
    const visibleMs = input.difficulty === 1 ? 8000 : input.difficulty === 2 ? 7000 : 6000;
    const prompt = "Quantos " + emoji + " estão no ecrã?";
    return {
      private: { emoji, count, items: shuffled, visibleMs },
      tv: { prompt, items: shuffled, emoji, visibleMs },
      phone: { kind: "numeric", prompt: "A tua estimativa", min: 0, max: 999 },
      introMs: TIMERS_MS.ROUND_INTRO,
      answerMs: TIMERS_MS.count_objects,
    };
  },
  validate(_priv, payload) {
    const value = typeof payload === "number" ? payload : Number(payload);
    if (!Number.isInteger(value) || value < 0 || value > 999) return { error: "INVALID_ANSWER" };
    return value;
  },
  score(priv, answer, timing) {
    const accuracy = relativeEstimateAccuracy(answer, priv.count);
    const detail = answer === priv.count ? "Estimativa exacta" : "Havia " + priv.count;
    return scoreFromAccuracy(accuracy, timing, detail, 100);
  },
  reveal(priv) {
    return { count: priv.count, emoji: priv.emoji, items: priv.items };
  },
};
