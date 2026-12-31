import { TRIVIA_PACK } from "./pack.js";
import type { TriviaItem } from "./types.js";

export interface PickResult {
  item: TriviaItem;
  recycled: boolean;
}

export function pickTrivia(
  usedIds: readonly string[],
  rng: { pick<T>(items: T[]): T },
  pack: readonly TriviaItem[] = TRIVIA_PACK,
): PickResult {
  const unused = pack.filter((item) => !usedIds.includes(item.id));
  if (unused.length > 0) {
    return { item: rng.pick(unused), recycled: false };
  }
  return { item: rng.pick([...pack]), recycled: true };
}

export function triviaById(id: string, pack: readonly TriviaItem[] = TRIVIA_PACK): TriviaItem | undefined {
  return pack.find((item) => item.id === id);
}
