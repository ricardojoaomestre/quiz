import { SCORE_ACCURACY_WEIGHT, SCORE_SPEED_WEIGHT } from "@quiz/protocol";
import type { ScoreResult, ScoreTiming } from "./types.js";

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function scoreFromAccuracy(accuracy: number, timing: ScoreTiming, detail: string): ScoreResult {
  const safeAccuracy = clamp(accuracy, 0, 1);
  const speed = timing.durationMs <= 0 ? 0 : clamp(timing.remainingMs / timing.durationMs, 0, 1);
  const points = Math.round(SCORE_ACCURACY_WEIGHT * safeAccuracy + SCORE_SPEED_WEIGHT * safeAccuracy * speed);
  return { accuracy: safeAccuracy, points, detail };
}

export function closenessAccuracy(guess: number, truth: number): number {
  return Math.max(0, 1 - Math.abs(guess - truth) / Math.max(truth, 1));
}

export function estimateAccuracy(guess: number, truth: number): number {
  return Math.max(0, 1 - Math.abs(guess - truth) / 25);
}

export function reactionAccuracy(reactionMs: number, falseStart: boolean): number {
  if (falseStart || reactionMs < 100) return 0;
  return clamp(1 - (reactionMs - 150) / 850, 0, 1);
}
