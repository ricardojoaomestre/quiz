"use client";

import type { PlayerPublic, RoundPublic, ScoreDelta } from "@quiz/protocol";
import { CountCrowd, ScalesList, type CountItem, type Scale } from "@/components/TvChallenge";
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
          items={(reveal.items as CountItem[]) || (tv.items as CountItem[]) || []}
          count={Number(reveal.count || 0)}
          emoji={String(reveal.emoji || "")}
          answers={round.answers || []}
          players={players}
        />
      ) : null}
      {round.type === "balance_scales" ? (
        <div>
          <p className="prompt">
            {String(reveal.askCount || "")} {String(reveal.askEmoji || "")} = {String(reveal.answer)} {String(reveal.unitEmoji || "")}
          </p>
          <ScalesList
            scales={(reveal.scales as Scale[]) || (tv.scales as Scale[]) || []}
            solution={reveal.solution as Scale | undefined}
          />
        </div>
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
      {round.type === "trivia" ? <TriviaReveal reveal={reveal} answers={round.answers || []} /> : null}
      {round.type === "count_objects" || round.type === "estimate_pct" || round.type === "speed_math" || round.type === "balance_scales" ? (
        <NumberLine
          answers={round.answers || []}
          players={players}
          truth={Number(reveal.count || reveal.percent || reveal.answer || 0)}
        />
      ) : null}
      {round.type === "reaction" ? <p className="prompt">Tempos de reacção</p> : null}
        </div>
        <RoundScores players={players} deltas={round.deltas || []} answers={round.answers || []} type={round.type} />
      </div>
    </div>
  );
}

function CountReveal({
  items,
  count,
  emoji,
  answers,
  players,
}: {
  items: CountItem[];
  count: number;
  emoji: string;
  answers: { playerId: string; payload: unknown }[];
  players: PlayerPublic[];
}) {
  const closest = closestGuesses(answers, count);
  return (
    <div>
      <p className="code">
        {count} {emoji}
      </p>
      {closest.length ? <p className="prompt">Mais perto: {closest.map((row) => nicknameOf(players, row.playerId) + " (" + row.guess + ")").join(", ")}</p> : null}
      <CountCrowd items={items} serverNow={0} forceShow />
    </div>
  );
}

function closestGuesses(answers: { playerId: string; payload: unknown }[], count: number) {
  const rows = answers
    .map(function (answer) {
      const guess = typeof answer.payload === "number" ? answer.payload : Number(answer.payload);
      return { playerId: answer.playerId, guess: guess, dist: Math.abs(guess - count) };
    })
    .filter(function (row) {
      return Number.isFinite(row.guess);
    });
  if (!rows.length) return [];
  const best = Math.min.apply(
    null,
    rows.map(function (row) {
      return row.dist;
    }),
  );
  return rows.filter(function (row) {
    return row.dist === best;
  });
}

function nicknameOf(players: PlayerPublic[], playerId: string): string {
  const player = players.filter(function (p) {
    return p.id === playerId;
  })[0];
  return player ? player.nickname : playerId;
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

function TriviaReveal({
  reveal,
  answers,
}: {
  reveal: Record<string, unknown>;
  answers: { playerId: string; payload: unknown }[];
}) {
  const options = (reveal.options as { id: string; text: string }[]) || [];
  const correctId = String(reveal.correctId || "");
  const colors: Record<string, string> = { A: "#FF6B6B", B: "#3B5BDB", C: "#FFD43B", D: "#20C997" };
  const total = Math.max(1, answers.length);
  return (
    <div>
      <p className="prompt">{String(reveal.question || "")}</p>
      {options.map(function (opt) {
        const votes = answers.filter(function (a) {
          return a.payload === opt.id;
        }).length;
        return (
          <div key={opt.id} className="vote-row">
            <div className="prompt" style={{ color: opt.id === correctId ? "#0F766E" : "#0F172A" }}>
              {opt.id}. {opt.text}
              {opt.id === correctId ? " ✓" : ""}
            </div>
            <div className="vote-track">
              <div className="vote-fill" style={{ width: (votes / total) * 100 + "%", background: colors[opt.id] || "#3B5BDB" }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function NumberLine({
  answers,
  players,
  truth,
}: {
  answers: { playerId: string; payload: unknown }[];
  players: PlayerPublic[];
  truth: number;
}) {
  const guesses = answers
    .map(function (answer) {
      const guess = typeof answer.payload === "number" ? answer.payload : Number(answer.payload);
      return { playerId: answer.playerId, guess: guess };
    })
    .filter(function (row) {
      return Number.isFinite(row.guess);
    });
  const values = guesses.map(function (g) {
    return g.guess;
  }).concat([truth]);
  const min = Math.min.apply(null, values.concat([0]));
  const max = Math.max.apply(null, values.concat([min + 1]));
  let best = Infinity;
  guesses.forEach(function (g) {
    best = Math.min(best, Math.abs(g.guess - truth));
  });
  return (
    <div className="number-line" data-testid="number-line">
      <div className="number-mark" style={{ left: ((truth - min) / (max - min)) * 100 + "%" }}>
        <strong className="num">{truth}</strong>
      </div>
      {guesses.map(function (g) {
        const left = ((g.guess - min) / (max - min)) * 100;
        const close = Math.abs(g.guess - truth) === best;
        const player = players.filter(function (p) {
          return p.id === g.playerId;
        })[0];
        return (
          <div key={g.playerId} className="number-mark" style={{ left: left + "%" }}>
            {close ? "👑" : ""}
            <div>{player ? player.nickname : ""}</div>
          </div>
        );
      })}
    </div>
  );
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
