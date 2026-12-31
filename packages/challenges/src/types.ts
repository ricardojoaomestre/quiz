import type { ChallengeType, Difficulty } from "@quiz/protocol";

export interface Rng {
  next(): number;
  int(min: number, max: number): number;
  pick<T>(items: T[]): T;
  shuffle<T>(items: T[]): T[];
}

export interface GenerateInput {
  seed: string;
  difficulty: Difficulty;
  locale: "pt-PT";
  playerCount: number;
  usedTriviaIds?: string[];
}

export interface GeneratedChallenge<TPrivate = unknown, TTv = unknown, TPhone = unknown> {
  private: TPrivate;
  tv: TTv;
  phone: TPhone;
  introMs: number;
  answerMs: number;
}

export interface ScoreTiming {
  remainingMs: number;
  durationMs: number;
  receivedAt: number;
}

export interface ScoreResult {
  accuracy: number;
  points: number;
  detail: string;
}

export interface ChallengeModule<TPrivate = unknown, TTv = unknown, TPhone = unknown, TAnswer = unknown> {
  type: ChallengeType;
  generate(input: GenerateInput, rng: Rng): GeneratedChallenge<TPrivate, TTv, TPhone>;
  validate(priv: TPrivate, payload: unknown): TAnswer | { error: string };
  score(priv: TPrivate, answer: TAnswer, timing: ScoreTiming): ScoreResult;
  reveal(priv: TPrivate): unknown;
}

export function isValidateError(value: unknown): value is { error: string } {
  return Boolean(value && typeof value === "object" && "error" in value);
}
