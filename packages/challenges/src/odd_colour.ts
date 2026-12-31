import { TIMERS_MS } from "@quiz/protocol";
import { scoreFromAccuracy } from "./scoring.js";
import type { ChallengeModule } from "./types.js";

export interface OddPrivate {
  size: number;
  oddIndex: number;
  base: { h: number; s: number; l: number };
  odd: { h: number; s: number; l: number };
}

function hsl(c: { h: number; s: number; l: number }): string {
  return `hsl(${c.h} ${c.s}% ${c.l}%)`;
}

export const oddColour: ChallengeModule<
  OddPrivate,
  { prompt: string; size: number; cells: string[] },
  { kind: "grid"; prompt: string; size: number },
  number
> = {
  type: "odd_colour",
  generate(input, rng) {
    const size = input.difficulty === 1 ? 3 : input.difficulty === 2 ? 4 : 5;
    const delta = input.difficulty === 1 ? 18 : input.difficulty === 2 ? 12 : 7;
    const base = { h: rng.int(0, 359), s: rng.int(45, 70), l: rng.int(38, 58) };
    const odd = { ...base, l: Math.min(78, base.l + delta) };
    const oddIndex = rng.int(0, size * size - 1);
    const cells = Array.from({ length: size * size }, (_, i) => hsl(i === oddIndex ? odd : base));
    return {
      private: { size, oddIndex, base, odd },
      tv: { prompt: "Qual é a cor diferente?", size, cells },
      phone: { kind: "grid", prompt: "Toca no quadrado diferente", size },
      introMs: TIMERS_MS.ROUND_INTRO,
      answerMs: TIMERS_MS.odd_colour,
    };
  },
  validate(priv, payload) {
    const value = typeof payload === "number" ? payload : Number(payload);
    if (!Number.isInteger(value) || value < 0 || value >= priv.size * priv.size) return { error: "INVALID_ANSWER" };
    return value;
  },
  score(priv, answer, timing) {
    const accuracy = answer === priv.oddIndex ? 1 : 0;
    return scoreFromAccuracy(accuracy, timing, accuracy ? "Certo" : "Errado");
  },
  reveal(priv) {
    return { oddIndex: priv.oddIndex, size: priv.size };
  },
};
