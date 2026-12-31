import { TIMERS_MS } from "@quiz/protocol";
import { scoreFromAccuracy } from "./scoring.js";
import type { ChallengeModule } from "./types.js";

export interface MathPrivate {
  expression: string;
  answer: number;
}

export interface MathTv {
  prompt: string;
  expression: string;
}

export interface MathPhone {
  kind: "numeric";
  prompt: string;
  min: number;
  max: number;
}

function buildExpression(difficulty: 1 | 2 | 3, rng: { int: (a: number, b: number) => number }): MathPrivate {
  if (difficulty === 1) {
    const add = rng.int(0, 1) === 1;
    if (add) {
      const a = rng.int(4, 30);
      const b = rng.int(3, 25);
      return { expression: `${a} + ${b}`, answer: a + b };
    }
    const a = rng.int(12, 40);
    const b = rng.int(2, a - 1);
    return { expression: `${a} − ${b}`, answer: a - b };
  }
  if (difficulty === 2) {
    const a = rng.int(3, 12);
    const b = rng.int(3, 12);
    return { expression: `${a} × ${b}`, answer: a * b };
  }
  const b = rng.int(2, 12);
  const answer = rng.int(2, 12);
  const a = b * answer;
  const mixed = rng.int(0, 1) === 1;
  if (!mixed) return { expression: `${a} ÷ ${b}`, answer };
  const c = rng.int(1, 9);
  return { expression: `${a} ÷ ${b} + ${c}`, answer: answer + c };
}

export const speedMath: ChallengeModule<MathPrivate, MathTv, MathPhone, number> = {
  type: "speed_math",
  generate(input, rng) {
    const priv = buildExpression(input.difficulty, rng);
    return {
      private: priv,
      tv: { prompt: "Quanto é?", expression: priv.expression },
      phone: { kind: "numeric", prompt: "Quanto é " + priv.expression + "?", min: -50, max: 400 },
      introMs: TIMERS_MS.ROUND_INTRO,
      answerMs: TIMERS_MS.speed_math,
    };
  },
  validate(_priv, payload) {
    const value = typeof payload === "number" ? payload : Number(payload);
    if (!Number.isInteger(value)) return { error: "INVALID_ANSWER" };
    return value;
  },
  score(priv, answer, timing) {
    const accuracy = answer === priv.answer ? 1 : 0;
    return scoreFromAccuracy(accuracy, timing, accuracy ? "Certo" : "Errado");
  },
  reveal(priv) {
    return { answer: priv.answer, expression: priv.expression };
  },
};
