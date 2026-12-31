import type { ChallengeType, ScoreDelta } from "@quiz/protocol";

export function phoneResultLine(
  type: ChallengeType | undefined,
  delta: ScoreDelta | undefined,
  ownPayload: unknown,
): string {
  if (!delta) return "Sem resposta · +0";
  if (type === "reaction") {
    return delta.detail + " · +" + delta.points;
  }
  if (delta.accuracy >= 1) {
    return "Acertaste! +" + delta.points;
  }
  if (type === "count_objects" || type === "estimate_pct" || type === "memory_sequence") {
    const guess = ownPayload === undefined || ownPayload === null ? "?" : String(ownPayload);
    return "A tua resposta: " + guess + " · " + delta.detail + " · +" + delta.points;
  }
  return "Falhaste · +" + delta.points + (delta.detail ? " · " + delta.detail : "");
}

export function playerRoundLabel(delta: ScoreDelta | undefined): string {
  if (!delta) return "Sem resposta · +0";
  if (delta.accuracy >= 1) return "Certo · +" + delta.points;
  if (delta.points > 0) return "Perto · +" + delta.points + " · " + delta.detail;
  return "Falhou · +0 · " + delta.detail;
}
