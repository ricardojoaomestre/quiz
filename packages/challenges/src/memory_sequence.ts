import { TIMERS_MS } from "@quiz/protocol";
import { scoreFromAccuracy } from "./scoring.js";
import type { ChallengeModule } from "./types.js";

export const MEMORY_ALPHABET = ["vermelho", "azul", "verde", "amarelo"] as const;
export type MemorySymbol = (typeof MEMORY_ALPHABET)[number];

export interface MemoryPrivate {
  sequence: MemorySymbol[];
  playbackMs: number;
}

export function memoryPlaybackMs(length: number): number {
  return TIMERS_MS.memory_attention + length * TIMERS_MS.memory_symbol + length * TIMERS_MS.memory_gap;
}

export const memorySequence: ChallengeModule<
  MemoryPrivate,
  {
    prompt: string;
    sequence: MemorySymbol[];
    symbolMs: number;
    gapMs: number;
    attentionMs: number;
    playbackMs: number;
  },
  {
    kind: "sequence";
    prompt: string;
    alphabet: MemorySymbol[];
    length: number;
    playbackMs: number;
  },
  MemorySymbol[]
> = {
  type: "memory_sequence",
  generate(input, rng) {
    const length = input.difficulty === 1 ? 3 : input.difficulty === 2 ? 4 : 6;
    const sequence = Array.from({ length }, () => rng.pick([...MEMORY_ALPHABET]));
    const playbackMs = memoryPlaybackMs(length);
    return {
      private: { sequence, playbackMs },
      tv: {
        prompt: "Memoriza a sequência",
        sequence,
        symbolMs: TIMERS_MS.memory_symbol,
        gapMs: TIMERS_MS.memory_gap,
        attentionMs: TIMERS_MS.memory_attention,
        playbackMs,
      },
      phone: {
        kind: "sequence",
        prompt: "Repete a sequência",
        alphabet: [...MEMORY_ALPHABET],
        length,
        playbackMs,
      },
      introMs: TIMERS_MS.ROUND_INTRO,
      answerMs: playbackMs + TIMERS_MS.memory_input,
    };
  },
  validate(priv, payload) {
    if (!Array.isArray(payload) || payload.length === 0 || payload.length > priv.sequence.length) {
      return { error: "INVALID_ANSWER" };
    }
    if (!payload.every((item) => (MEMORY_ALPHABET as readonly string[]).includes(String(item)))) {
      return { error: "INVALID_ANSWER" };
    }
    return payload as MemorySymbol[];
  },
  score(priv, answer, timing) {
    let prefix = 0;
    while (prefix < answer.length && prefix < priv.sequence.length && answer[prefix] === priv.sequence[prefix]) {
      prefix += 1;
    }
    const accuracy = prefix / priv.sequence.length;
    return scoreFromAccuracy(accuracy, timing, `${prefix}/${priv.sequence.length}`);
  },
  reveal(priv) {
    return { sequence: priv.sequence };
  },
};
