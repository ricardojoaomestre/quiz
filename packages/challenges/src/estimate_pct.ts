import { TIMERS_MS } from "@quiz/protocol";
import { estimateAccuracy, scoreFromAccuracy } from "./scoring.js";
import type { ChallengeModule } from "./types.js";

export interface EstimatePrivate {
  percent: number;
  filled: number;
  total: number;
}

export const estimatePct: ChallengeModule<
  EstimatePrivate,
  { prompt: string; filled: number; total: number; dots: boolean[] },
  { kind: "slider"; prompt: string; min: number; max: number },
  number
> = {
  type: "estimate_pct",
  generate(input, rng) {
    const raw = rng.int(10, 90);
    const percent = input.difficulty === 1 ? Math.round(raw / 10) * 10 : raw;
    const total = 100;
    const filled = percent;
    const dots = Array.from({ length: total }, (_, i) => i < filled);
    return {
      private: { percent, filled, total },
      tv: { prompt: "Que percentagem está preenchida?", filled, total, dots: rng.shuffle(dots) },
      phone: { kind: "slider", prompt: "A tua estimativa (%)", min: 0, max: 100 },
      introMs: TIMERS_MS.ROUND_INTRO,
      answerMs: TIMERS_MS.estimate_pct,
    };
  },
  validate(_priv, payload) {
    const value = typeof payload === "number" ? payload : Number(payload);
    if (!Number.isInteger(value) || value < 0 || value > 100) return { error: "INVALID_ANSWER" };
    return value;
  },
  score(priv, answer, timing) {
    const accuracy = estimateAccuracy(answer, priv.percent);
    return scoreFromAccuracy(accuracy, timing, `Era ${priv.percent}%`);
  },
  reveal(priv) {
    return { percent: priv.percent };
  },
};
