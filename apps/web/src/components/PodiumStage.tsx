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
  const bits = [];
  for (let i = 0; i < 18; i++) bits.push(i);
  return (
    <div data-testid="podium-stage">
      <h2>Pódio</h2>
      <div className="confetti" aria-hidden="true">
        {bits.map(function (i) {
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
        {second ? <Pedestal player={second} place={2} /> : <div className="pedestal pedestal-2" />}
        {first ? <Pedestal player={first} place={1} /> : null}
        {third ? <Pedestal player={third} place={3} /> : <div className="pedestal pedestal-3" />}
      </div>
      {me ? (
        <div className="qr-card champion-stats" data-testid="champion-stats">
          <h2>
            {place}.º · {me.nickname}
          </h2>
          <p className="num">{me.score} pontos</p>
          <p>Última ronda: +{me.lastRoundPoints}</p>
        </div>
      ) : null}
    </div>
  );
}

function Pedestal({ player, place }: { player: PlayerPublic; place: number }) {
  return (
    <div className={"pedestal pedestal-" + place}>
      <div className="place-tag">{place}.º</div>
      {place === 1 ? (
        <svg className="crown-spin" viewBox="0 0 64 40" width="64" height="40" aria-hidden="true">
          <path d="M6 28 L12 12 L22 22 L32 8 L42 22 L52 12 L58 28 Z" fill="#FFD43B" stroke="#0F172A" strokeWidth="2.2" strokeLinejoin="round" />
          <rect x="6" y="27" width="52" height="7" rx="2" fill="#F59F00" stroke="#0F172A" strokeWidth="2" />
          <circle cx="32" cy="8" r="2.4" fill="#FF6B6B" />
        </svg>
      ) : null}
      <Mascot avatarId={player.avatarId} size={place === 1 ? 120 : 92} title={player.nickname} />
      <strong>{player.nickname}</strong>
      <div className="num">{player.score}</div>
    </div>
  );
}
