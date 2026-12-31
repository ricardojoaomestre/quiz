"use client";

import type { PlayerPublic, RoundPublic, ScoreDelta } from "@quiz/protocol";
import { Mascot } from "@/components/Mascot";
import { ScalesList, type Scale } from "@/components/TvChallenge";
import { MEMORY_COLOURS, isMemoryColour, memoryColourInk } from "@/lib/memoryColours";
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
  const numeric =
    round.type === "count_objects" ||
    round.type === "estimate_pct" ||
    round.type === "speed_math" ||
    round.type === "balance_scales";
  return (
    <div data-testid="tv-reveal" data-reveal={round.type}>
      <h2>Resposta</h2>
      {round.type === "speed_math" ? (
        <p className="tv-hero-num">
          {String(reveal.expression || "")} = {String(reveal.answer)}
        </p>
      ) : null}
      {round.type === "count_objects" ? (
        <CountReveal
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
      {round.type === "estimate_pct" ? <p className="tv-hero-num">{String(reveal.percent)}%</p> : null}
      {round.type === "memory_sequence" ? <MemoryReveal sequence={(reveal.sequence as string[]) || []} /> : null}
      {round.type === "trivia" ? <TriviaReveal reveal={reveal} answers={round.answers || []} /> : null}
      {numeric ? (
        <div className="number-stage">
          <NumberLine
            answers={round.answers || []}
            players={players}
            truth={Number(reveal.count || reveal.percent || reveal.answer || 0)}
          />
        </div>
      ) : null}
      {round.type === "reaction" ? <p className="prompt">Tempos de reacção</p> : null}
      <RoundScores players={players} deltas={round.deltas || []} />
    </div>
  );
}

function CountReveal({
  count,
  emoji,
  answers,
  players,
}: {
  count: number;
  emoji: string;
  answers: { playerId: string; payload: unknown }[];
  players: PlayerPublic[];
}) {
  const closest = closestGuesses(answers, count);
  return (
    <div>
      <p className="tv-hero-num">
        {count} {emoji}
      </p>
      {closest.length ? (
        <p className="prompt">Mais perto: {closest.map((row) => nicknameOf(players, row.playerId) + " (" + row.guess + ")").join(", ")}</p>
      ) : null}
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
    <div>
      <p className="tv-hero-num">{oddIndex + 1}</p>
      <p className="prompt">A casa {oddIndex + 1} é a diferente</p>
    <svg className="tv-figure tv-figure-square tv-figure-reveal" viewBox={"0 0 " + size * cell + " " + size * cell} role="img" aria-label="Quadrado diferente">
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
              stroke={i === oddIndex ? "#3B5BDB" : "none"}
              strokeWidth={i === oddIndex ? 1.4 : 0}
            />
            <rect
              x={x + cell / 2 - cell / 5}
              y={y + cell / 2 - cell / 5}
              width={cell / 2.5}
              height={cell / 2.5}
              rx={0.6}
              fill="#fff"
              stroke="#0F172A"
              strokeWidth={0.25}
            />
            <text x={x + cell / 2} y={y + cell / 2 + 1.1} textAnchor="middle" fontSize={Math.max(3, cell / 4)} fill="#0F172A">
              {i + 1}
            </text>
          </g>
        );
      })}
    </svg>
    </div>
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
          <div key={opt.id} className={"vote-row" + (opt.id === correctId ? " is-correct" : "")}>
            <div className="vote-label">
              {opt.id}. {opt.text}
              {opt.id === correctId ? " · certa" : ""} · {votes}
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
    })
    .sort(function (a, b) {
      return a.guess - b.guess;
    });
  const values = guesses
    .map(function (g) {
      return g.guess;
    })
    .concat([truth]);
  const rawMin = Math.min.apply(null, values);
  const rawMax = Math.max.apply(null, values);
  const pad = Math.max(1, (rawMax - rawMin) * 0.18);
  const min = rawMin - pad;
  const max = rawMax + pad;
  let best = Infinity;
  guesses.forEach(function (g) {
    best = Math.min(best, Math.abs(g.guess - truth));
  });
  const placed = guesses.map(function (g) {
    const raw = ((g.guess - min) / (max - min)) * 100;
    return { playerId: g.playerId, guess: g.guess, left: Math.max(8, Math.min(92, raw)), lift: 0 };
  });
  for (let i = 1; i < placed.length; i++) {
    const prev = placed[i - 1];
    const cur = placed[i];
    if (!prev || !cur) continue;
    if (cur.left - prev.left < 11) {
      cur.left = prev.left + 11;
      cur.lift = prev.lift ? 0 : 1;
    }
  }
  const last = placed[placed.length - 1];
  const overflow = last ? Math.max(0, last.left - 92) : 0;
  if (overflow > 0) {
    for (let i = 0; i < placed.length; i++) {
      const cur = placed[i];
      if (!cur) continue;
      cur.left = Math.max(8, cur.left - overflow);
    }
    for (let i = 1; i < placed.length; i++) {
      const prev = placed[i - 1];
      const cur = placed[i];
      if (!prev || !cur) continue;
      if (cur.left - prev.left < 11) {
        cur.left = Math.min(92, prev.left + 11);
      }
    }
  }
  return (
    <div className="number-line" data-testid="number-line">
      <div className="number-truth" style={{ left: ((truth - min) / (max - min)) * 100 + "%" }}>
        <span className="num">{truth}</span>
      </div>
      {placed.map(function (g) {
        const close = Math.abs(g.guess - truth) === best;
        const player = players.filter(function (p) {
          return p.id === g.playerId;
        })[0];
        return (
          <div key={g.playerId} className={"number-mark" + (g.lift ? " is-lifted" : "")} style={{ left: g.left + "%" }}>
            {close ? <CrownMark /> : null}
            {player ? <Mascot avatarId={player.avatarId} size={54} title={player.nickname} /> : null}
            <div>{player ? player.nickname : ""}</div>
            <div className="num">{g.guess}</div>
          </div>
        );
      })}
    </div>
  );
}

function CrownMark() {
  return (
    <svg className="mark-crown" viewBox="0 0 64 40" width="34" height="22" aria-hidden="true">
      <path d="M6 28 L12 12 L22 22 L32 8 L42 22 L52 12 L58 28 Z" fill="#FFD43B" stroke="#0F172A" strokeWidth="2.2" strokeLinejoin="round" />
      <rect x="6" y="27" width="52" height="7" rx="2" fill="#F59F00" stroke="#0F172A" strokeWidth="2" />
      <circle cx="32" cy="8" r="2.4" fill="#FF6B6B" />
    </svg>
  );
}

function MemoryReveal({ sequence }: { sequence: string[] }) {
  if (sequence.length > 0 && sequence.every(isMemoryColour)) {
    return (
      <div className="memory-reveal-row" data-testid="memory-reveal">
        {sequence.map(function (sym, i) {
          return (
            <div
              key={sym + i}
              className="memory-reveal-chip"
              style={{ background: MEMORY_COLOURS[sym], color: memoryColourInk(sym) }}
            >
              <span>{sym}</span>
            </div>
          );
        })}
      </div>
    );
  }
  return <p className="tv-hero-num tv-memory-answer">{sequence.join(" · ")}</p>;
}

function RoundScores({
  players,
  deltas,
}: {
  players: PlayerPublic[];
  deltas: ScoreDelta[];
}) {
  return (
    <ul className="podium round-scores" data-testid="tv-round-scores">
      {players.map(function (player) {
        const delta = deltas.filter(function (d) {
          return d.playerId === player.id;
        })[0];
        return (
          <li key={player.id}>
            {player.nickname}: {playerRoundLabel(delta)}
          </li>
        );
      })}
    </ul>
  );
}
