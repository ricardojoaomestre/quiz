import type { ChallengeType } from "@quiz/protocol";
import { DEFAULT_ROUND_COUNT, TRIVIA_ROUNDS_PER_GAME } from "@quiz/protocol";
import type { Rng } from "./types.js";

const GENERATED: ChallengeType[] = [
  "count_objects",
  "balance_scales",
  "speed_math",
  "reaction",
  "memory_sequence",
  "odd_colour",
  "estimate_pct",
];

export function difficultyForRound(index: number, total: number): 1 | 2 | 3 {
  if (total <= 3) return (Math.min(3, index + 1) as 1 | 2 | 3);
  if (index < 4) return 1;
  if (index < 10) return 2;
  return 3;
}

export function buildPlaylist(rng: Rng, rounds = DEFAULT_ROUND_COUNT): ChallengeType[] {
  if (rounds <= 3) {
    return rng.shuffle(["speed_math", "trivia", "count_objects"]).slice(0, rounds) as ChallengeType[];
  }
  for (let attempt = 0; attempt < 80; attempt++) {
    const list = tryBuild(rng, rounds);
    if (list) return list;
  }
  return fallbackPlaylist(rounds);
}

function tryBuild(rng: Rng, rounds: number): ChallengeType[] | null {
  const counts = new Map<ChallengeType, number>();
  const list: ChallengeType[] = [];
  const pool: ChallengeType[] = [...GENERATED, "trivia", "trivia", "trivia"];
  const extrasNeeded = rounds - GENERATED.length - TRIVIA_ROUNDS_PER_GAME;
  for (let i = 0; i < extrasNeeded; i++) pool.push(rng.pick(GENERATED));
  const shuffled = rng.shuffle(pool);
  for (const type of shuffled) {
    if (list.length === 0 && type === "trivia") continue;
    if (list[list.length - 1] === type) continue;
    const used = counts.get(type) ?? 0;
    const max = type === "trivia" ? TRIVIA_ROUNDS_PER_GAME : 2;
    if (used >= max) continue;
    if (type !== "trivia" && GENERATED.every((g) => (counts.get(g) ?? 0) > 0) === false) {
      // keep going
    }
    list.push(type);
    counts.set(type, used + 1);
    if (list.length === rounds) break;
  }
  if (list.length !== rounds) return null;
  if (list[0] === "trivia") return null;
  if (!GENERATED.every((g) => list.includes(g))) return null;
  if ((counts.get("trivia") ?? 0) !== TRIVIA_ROUNDS_PER_GAME) return null;
  for (let i = 1; i < list.length; i++) {
    if (list[i] === list[i - 1]) return null;
  }
  return list;
}

function fallbackPlaylist(rounds: number): ChallengeType[] {
  const base: ChallengeType[] = [
    "speed_math",
    "count_objects",
    "trivia",
    "odd_colour",
    "balance_scales",
    "trivia",
    "memory_sequence",
    "estimate_pct",
    "reaction",
    "trivia",
    "speed_math",
    "count_objects",
    "odd_colour",
    "estimate_pct",
  ];
  return base.slice(0, rounds);
}
