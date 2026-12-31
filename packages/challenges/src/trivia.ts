import { TIMERS_MS } from "@quiz/protocol";
import { pickTrivia, triviaById, TRIVIA_PACK, type TriviaItem } from "@quiz/trivia";
import { scoreFromAccuracy } from "./scoring.js";
import type { ChallengeModule } from "./types.js";

export interface TriviaPrivate {
  id: string;
  question: string;
  options: { id: string; text: string }[];
  correctId: string;
}

export const trivia: ChallengeModule<
  TriviaPrivate,
  { prompt: string; question: string; options: { id: string; text: string }[] },
  { kind: "choice"; prompt: string; options: { id: string; text: string }[] },
  string
> = {
  type: "trivia",
  generate(input, rng) {
    const picked = pickTrivia(input.usedTriviaIds ?? [], rng, TRIVIA_PACK);
    return buildTrivia(picked.item, rng);
  },
  validate(priv, payload) {
    if (typeof payload !== "string" || !priv.options.some((o) => o.id === payload)) {
      return { error: "INVALID_ANSWER" };
    }
    return payload;
  },
  score(priv, answer, timing) {
    const accuracy = answer === priv.correctId ? 1 : 0;
    return scoreFromAccuracy(accuracy, timing, accuracy ? "Certo" : "Errado");
  },
  reveal(priv) {
    return { correctId: priv.correctId, question: priv.question, options: priv.options };
  },
};

export function buildTrivia(item: TriviaItem, rng: { shuffle<T>(items: T[]): T[] }) {
  const shuffled = rng.shuffle(item.options.map((text, index) => ({ text, index })));
  const options = shuffled.map((entry, i) => ({ id: String.fromCharCode(65 + i), text: entry.text }));
  const correctShuffled = shuffled.findIndex((entry) => entry.index === item.correctIndex);
  const correctId = String.fromCharCode(65 + correctShuffled);
  const priv: TriviaPrivate = { id: item.id, question: item.question, options, correctId };
  return {
    private: priv,
    tv: { prompt: "Trivia", question: item.question, options },
    phone: { kind: "choice" as const, prompt: "Escolhe a resposta", options },
    introMs: TIMERS_MS.ROUND_INTRO,
    answerMs: TIMERS_MS.trivia,
  };
}

export function triviaItem(id: string): TriviaItem | undefined {
  return triviaById(id);
}
