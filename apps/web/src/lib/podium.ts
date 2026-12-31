import type { PlayerPublic } from "@quiz/protocol";

export function sortPodium(players: PlayerPublic[]): PlayerPublic[] {
  return players.slice().sort(function (a, b) {
    if (b.score !== a.score) return b.score - a.score;
    if (b.lastRoundPoints !== a.lastRoundPoints) return b.lastRoundPoints - a.lastRoundPoints;
    return a.joinOrder - b.joinOrder;
  });
}
