import { TIMERS_MS } from "@quiz/protocol";
import { reactionAccuracy, scoreFromAccuracy } from "./scoring.js";
import type { ChallengeModule } from "./types.js";

export interface ReactionPrivate {
  waitMs: number;
  windowMs: number;
}

export interface ReactionAnswer {
  reactionMs: number;
  falseStart: boolean;
}

export const reaction: ChallengeModule<
  ReactionPrivate,
  { prompt: string; waitMs: number; windowMs: number },
  { kind: "reaction"; prompt: string; waitMs: number; windowMs: number },
  ReactionAnswer
> = {
  type: "reaction",
  generate(_input, rng) {
    const waitMs = rng.int(2000, 5000);
    return {
      private: { waitMs, windowMs: TIMERS_MS.reaction_window },
      tv: { prompt: "Quando ficar verde…", waitMs, windowMs: TIMERS_MS.reaction_window },
      phone: { kind: "reaction", prompt: "Toca quando ficar verde", waitMs, windowMs: TIMERS_MS.reaction_window },
      introMs: TIMERS_MS.ROUND_INTRO,
      answerMs: waitMs + TIMERS_MS.reaction_window,
    };
  },
  validate(_priv, payload) {
    if (!payload || typeof payload !== "object") return { error: "INVALID_ANSWER" };
    const body = payload as { reactionMs?: unknown; falseStart?: unknown };
    const reactionMs = Number(body.reactionMs);
    let falseStart = Boolean(body.falseStart);
    if (!falseStart && (!Number.isFinite(reactionMs) || reactionMs < 0 || reactionMs > 3000)) {
      return { error: "INVALID_ANSWER" };
    }
    if (!falseStart && reactionMs < 100) falseStart = true;
    return { reactionMs: falseStart ? 0 : reactionMs, falseStart };
  },
  score(_priv, answer, timing) {
    const accuracy = reactionAccuracy(answer.reactionMs, answer.falseStart);
    const detail = answer.falseStart ? "Cedo demais" : `${Math.round(answer.reactionMs)} ms`;
    return scoreFromAccuracy(accuracy, timing, detail);
  },
  reveal(priv) {
    return { waitMs: priv.waitMs, windowMs: priv.windowMs };
  },
};

export function reactionReceiveOk(receivedAt: number, goAt: number): boolean {
  return receivedAt >= goAt - 150 && receivedAt <= goAt + 3500;
}
