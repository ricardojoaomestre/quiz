import type { ChallengeType } from "@quiz/protocol";

export interface ChallengeMeta {
  label: string;
  icon: string;
  tone: "coral" | "cobalt" | "sunshine" | "mint" | "grape" | "sky";
}

const META: Record<ChallengeType, ChallengeMeta> = {
  count_objects: { label: "Estima a quantidade", icon: "🎈", tone: "sky" },
  balance_scales: { label: "Balanças", icon: "⚖️", tone: "grape" },
  speed_math: { label: "Contas rápidas", icon: "➕", tone: "sunshine" },
  reaction: { label: "Reflexos", icon: "⚡", tone: "coral" },
  memory_sequence: { label: "Memória", icon: "🧠", tone: "mint" },
  odd_colour: { label: "Cor diferente", icon: "🎨", tone: "sky" },
  estimate_pct: { label: "Estima a percentagem", icon: "%", tone: "cobalt" },
  trivia: { label: "Trivia", icon: "❓", tone: "grape" },
};

export function challengeMeta(type: string): ChallengeMeta {
  return META[type as ChallengeType] || { label: type, icon: "★", tone: "cobalt" };
}

export function challengeLabel(type: string): string {
  return challengeMeta(type).label;
}
