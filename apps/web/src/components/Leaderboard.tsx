"use client";

import type { PlayerPublic } from "@quiz/protocol";
import { Mascot } from "@/components/Mascot";
import { sortPodium } from "@/lib/podium";

export function Leaderboard({
  players,
  previousRanks,
  personalId,
}: {
  players: PlayerPublic[];
  previousRanks: Record<string, number>;
  personalId?: string;
}) {
  const ranked = sortPodium(players);
  const top = Math.max(1, ranked[0]?.score || 1);
  const me = personalId ? ranked.findIndex((p) => p.id === personalId) : -1;
  return (
    <div className="drumroll" data-testid="leaderboard">
      {personalId && me >= 0 ? (
        <div className="qr-card" data-testid="personal-rank">
          <p className="muted">A tua posição</p>
          <h2>
            {me + 1}.º · {ranked[me]?.score} pts
          </h2>
        </div>
      ) : null}
      <ol className="podium">
        {ranked.map(function (player, index) {
          const prev = previousRanks[player.id];
          const delta = prev ? prev - (index + 1) : 0;
          return (
            <li key={player.id} className="lb-row">
              <strong className="num" style={{ width: 36 }}>
                {index + 1}
              </strong>
              <Mascot avatarId={player.avatarId} size={52} />
              <div style={{ flex: 1, marginLeft: 10 }}>
                <div>
                  {player.nickname}{" "}
                  {delta > 0 ? <span className="delta-up">+{delta} ↑</span> : null}
                  {delta < 0 ? <span className="delta-down">{delta} ↓</span> : null}
                </div>
                <div className="vote-track">
                  <div className="lb-bar" style={{ width: Math.max(8, (player.score / top) * 100) + "%" }} />
                </div>
              </div>
              <strong className="num">{player.score}</strong>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
