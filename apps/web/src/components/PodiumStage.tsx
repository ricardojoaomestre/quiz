"use client";

import type { PlayerPublic } from "@quiz/protocol";
import { Mascot } from "@/components/Mascot";
import { sortPodium } from "@/lib/podium";

export function PodiumStage({ players, personalId }: { players: PlayerPublic[]; personalId?: string }) {
  const ranked = sortPodium(players);
  const first = ranked[0];
  const second = ranked[1];
  const third = ranked[2];
  const me = personalId ? ranked.find((p) => p.id === personalId) : undefined;
  const place = personalId ? ranked.findIndex((p) => p.id === personalId) + 1 : 0;
  return (
    <div className="podium" data-testid="podium-stage">
      <h2>Pódio</h2>
      <div className="confetti" aria-hidden="true">
        {Array.from({ length: 18 }).map(function (_, i) {
          return (
            <i
              key={i}
              style={{
                left: (i * 5.4) % 100 + "%",
                background: ["#3B5BDB", "#FF6B6B", "#FFD43B", "#20C997", "#845EF7"][i % 5],
                animationDelay: (i % 6) * 0.15 + "s",
              }}
            />
          );
        })}
      </div>
      <div className="podium-stage">
        <div className="starburst" />
        {second ? <Pedestal player={second} place={2} /> : null}
        {first ? <Pedestal player={first} place={1} /> : null}
        {third ? <Pedestal player={third} place={3} /> : null}
      </div>
      {me ? (
        <div className="qr-card" data-testid="champion-stats">
          <h2>
            {place}.º · {me.nickname}
          </h2>
          <p className="num">{me.score} pontos</p>
          <p className="muted">Última ronda: +{me.lastRoundPoints}</p>
        </div>
      ) : null}
    </div>
  );
}

function Pedestal({ player, place }: { player: PlayerPublic; place: number }) {
  return (
    <div className={"pedestal pedestal-" + place}>
      {place === 1 ? <div className="crown-spin">👑</div> : null}
      <Mascot avatarId={player.avatarId} size={place === 1 ? 110 : 84} />
      <strong>{player.nickname}</strong>
      <div className="num">{player.score}</div>
    </div>
  );
}
