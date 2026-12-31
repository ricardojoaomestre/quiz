"use client";

import type { PlayerPublic, RoundPublic, ScoreDelta } from "@quiz/protocol";
import { playerRoundLabel } from "@/lib/results";

export function TvReveal({
  round,
  players,
}: {
  round: RoundPublic;
  players: PlayerPublic[];
}) {
  const reveal = (round.reveal || {}) as Record<string, unknown>;
  const tv = (round.tv && round.tv.data ? round.tv.data : {}) as Record<string, unknown>;
  return (
    <div data-testid="tv-reveal">
      <h2>Resposta</h2>
      <div className="row">
        <div style={{ marginRight: "3vw" }}>
      {round.type === "speed_math" ? (
        <p className="code">{String(reveal.expression || "")} = {String(reveal.answer)}</p>
      ) : null}
      {round.type === "count_objects" ? (
        <CountReveal
          shapes={(tv.shapes as Shape[]) || []}
          targets={(reveal.targets as boolean[]) || []}
          count={Number(reveal.count || 0)}
        />
      ) : null}
      {round.type === "balance_scales" ? (
        <p className="prompt">
          {String(reveal.ask)} pesa {String(reveal.answer)}
          {reveal.weights ? " · " + weightsText(reveal.weights as Record<string, number>) : ""}
        </p>
      ) : null}
      {round.type === "odd_colour" ? (
        <ColourReveal
          size={Number(reveal.size || tv.size || 3)}
          cells={(tv.cells as string[]) || []}
          oddIndex={Number(reveal.oddIndex)}
        />
      ) : null}
      {round.type === "estimate_pct" ? (
        <p className="code">{String(reveal.percent)}%</p>
      ) : null}
      {round.type === "memory_sequence" ? (
        <p className="prompt">{((reveal.sequence as string[]) || []).join(" · ")}</p>
      ) : null}
      {round.type === "trivia" ? <TriviaReveal reveal={reveal} /> : null}
      {round.type === "reaction" ? <p className="prompt">Tempos de reacção</p> : null}
        </div>
        <RoundScores players={players} deltas={round.deltas || []} answers={round.answers || []} type={round.type} />
      </div>
    </div>
  );
}

interface Shape {
  kind: string;
  x: number;
  y: number;
  size: number;
  fill: string;
}

function CountReveal({ shapes, targets, count }: { shapes: Shape[]; targets: boolean[]; count: number }) {
  return (
    <div>
      <p className="code">{count}</p>
      <svg viewBox="0 0 100 100" width="42vw" height="32vh" role="img" aria-label="Figuras certas destacadas">
        <rect x="0" y="0" width="100" height="100" fill="#111" />
        {shapes.map(function (s, i) {
          const on = Boolean(targets[i]);
          const stroke = on ? "#ffd54f" : "none";
          if (s.kind === "circle") {
            return <circle key={i} cx={s.x} cy={s.y} r={s.size / 2} fill={s.fill} stroke={stroke} strokeWidth={on ? 1.2 : 0} opacity={on ? 1 : 0.25} />;
          }
          if (s.kind === "square") {
            return <rect key={i} x={s.x} y={s.y} width={s.size} height={s.size} fill={s.fill} stroke={stroke} strokeWidth={on ? 1.2 : 0} opacity={on ? 1 : 0.25} />;
          }
          const p =
            s.x + "," + (s.y + s.size) + " " + (s.x + s.size / 2) + "," + s.y + " " + (s.x + s.size) + "," + (s.y + s.size);
          return <polygon key={i} points={p} fill={s.fill} stroke={stroke} strokeWidth={on ? 1.2 : 0} opacity={on ? 1 : 0.25} />;
        })}
      </svg>
    </div>
  );
}

function ColourReveal({ size, cells, oddIndex }: { size: number; cells: string[]; oddIndex: number }) {
  const cell = Math.floor(60 / size);
  return (
    <svg viewBox={"0 0 " + size * cell + " " + size * cell} width="32vh" height="32vh" role="img" aria-label="Quadrado diferente">
      {cells.map(function (fill, i) {
        const x = (i % size) * cell;
        const y = Math.floor(i / size) * cell;
        return (
          <g key={i}>
            <rect
              x={x + 0.4}
              y={y + 0.4}
              width={cell - 0.8}
              height={cell - 0.8}
              fill={fill}
              stroke={i === oddIndex ? "#ffd54f" : "none"}
              strokeWidth={i === oddIndex ? 1.4 : 0}
            />
            <rect
              x={x + cell / 2 - cell / 5}
              y={y + cell / 2 - cell / 5}
              width={cell / 2.5}
              height={cell / 2.5}
              rx={0.6}
              fill="#fff"
              stroke="#111"
              strokeWidth={0.25}
            />
            <text x={x + cell / 2} y={y + cell / 2 + 1.1} textAnchor="middle" fontSize={Math.max(3, cell / 4)} fill="#111">
              {i + 1}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function TriviaReveal({ reveal }: { reveal: Record<string, unknown> }) {
  const options = (reveal.options as { id: string; text: string }[]) || [];
  const correctId = String(reveal.correctId || "");
  return (
    <div>
      <p className="prompt">{String(reveal.question || "")}</p>
      {options.map(function (opt) {
        return (
          <div key={opt.id} className="prompt" style={{ color: opt.id === correctId ? "#ffd54f" : "#fff" }}>
            {opt.id}. {opt.text}
            {opt.id === correctId ? " ✓" : ""}
          </div>
        );
      })}
    </div>
  );
}

function weightsText(weights: Record<string, number>): string {
  return Object.keys(weights)
    .map(function (key) {
      return key + "=" + weights[key];
    })
    .join(" ");
}

function RoundScores({
  players,
  deltas,
  answers,
  type,
}: {
  players: PlayerPublic[];
  deltas: ScoreDelta[];
  answers: { playerId: string; payload: unknown }[];
  type: string;
}) {
  return (
    <ul className="podium" data-testid="tv-round-scores">
      {players.map(function (player) {
        const delta = deltas.filter(function (d) {
          return d.playerId === player.id;
        })[0];
        const answer = answers.filter(function (a) {
          return a.playerId === player.id;
        })[0];
        const extra =
          type === "reaction" && answer && answer.payload && typeof answer.payload === "object"
            ? " · " + String((answer.payload as { reactionMs?: number }).reactionMs || 0) + " ms"
            : "";
        return (
          <li key={player.id}>
            {player.nickname}: {playerRoundLabel(delta)}
            {extra}
          </li>
        );
      })}
    </ul>
  );
}
