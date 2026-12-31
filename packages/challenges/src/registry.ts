import type { ChallengeType } from "@quiz/protocol";
import { balanceScales } from "./balance_scales.js";
import { countObjects } from "./count_objects.js";
import { estimatePct } from "./estimate_pct.js";
import { memorySequence } from "./memory_sequence.js";
import { oddColour } from "./odd_colour.js";
import { reaction } from "./reaction.js";
import { speedMath } from "./speed_math.js";
import { trivia } from "./trivia.js";
import type { ChallengeModule } from "./types.js";

export const registry: Record<ChallengeType, ChallengeModule> = {
  count_objects: countObjects as ChallengeModule,
  balance_scales: balanceScales as ChallengeModule,
  speed_math: speedMath as ChallengeModule,
  reaction: reaction as ChallengeModule,
  memory_sequence: memorySequence as ChallengeModule,
  odd_colour: oddColour as ChallengeModule,
  estimate_pct: estimatePct as ChallengeModule,
  trivia: trivia as ChallengeModule,
};

export function getModule(type: ChallengeType): ChallengeModule {
  return registry[type];
}
