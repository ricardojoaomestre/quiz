"use client";

import { useEffect, useState } from "react";
import type { TvChallengePayload } from "@quiz/protocol";
import { MEMORY_COLOURS, isMemoryColour } from "@/lib/memoryColours";

export function TvChallenge({
  payload,
  goAt,
  visibleUntil,
  playbackEndsAt,
  serverNow,
  phase,
  roundIndex,
}: {
  payload: TvChallengePayload;
  goAt?: number;
  visibleUntil?: number;
  playbackEndsAt?: number;
  serverNow: number;
  phase?: string;
  roundIndex?: number;
}) {
  const data = payload.data as Record<string, unknown>;
  return (
    <div>
      {payload.type === "trivia" ? null : <p className="prompt">{payload.prompt}</p>}
      {payload.type === "speed_math" ? <div className="tv-hero-num">{String(data.expression || "")}</div> : null}
      {payload.type === "count_objects" ? (
        <CountCrowd
          items={(data.items as CountItem[]) || []}
          visibleUntil={visibleUntil}
          serverNow={serverNow}
          phase={phase}
        />
      ) : null}
      {payload.type === "balance_scales" ? <ScalesList scales={(data.scales as Scale[]) || []} /> : null}
      {payload.type === "odd_colour" ? <ColourGrid size={Number(data.size || 3)} cells={(data.cells as string[]) || []} /> : null}
      {payload.type === "estimate_pct" ? <Dots dots={(data.dots as boolean[]) || []} /> : null}
      {payload.type === "memory_sequence" ? (
        <MemoryPlay
          sequence={(data.sequence as string[]) || []}
          symbolMs={Number(data.symbolMs || 1200)}
          gapMs={Number(data.gapMs || 250)}
          attentionMs={Number(data.attentionMs || 3000)}
          playbackMs={Number(data.playbackMs || 0)}
          playbackEndsAt={playbackEndsAt}
          serverNow={serverNow}
          playing={phase === "ANSWERING"}
          roundIndex={roundIndex || 0}
        />
      ) : null}
      {payload.type === "reaction" ? <ReactionTv goAt={goAt} serverNow={serverNow} /> : null}
      {payload.type === "trivia" ? (
        <TriviaTv question={String(data.question || payload.prompt || "")} options={(data.options as { id: string; text: string }[]) || []} />
      ) : null}
    </div>
  );
}

export interface CountItem {
  emoji: string;
  x: number;
  y: number;
  size: number;
}

export function CountCrowd({
  items,
  visibleUntil,
  serverNow,
  phase,
  forceShow,
}: {
  items: CountItem[];
  visibleUntil?: number;
  serverNow: number;
  phase?: string;
  forceShow?: boolean;
}) {
  const hidden = !forceShow && phase === "ANSWERING" && Boolean(visibleUntil && serverNow >= visibleUntil);
  if (hidden) {
    return <p className="prompt">A imagem desapareceu. Escreve a tua estimativa.</p>;
  }
  return (
    <svg
      className="tv-figure tv-figure-crowd"
      viewBox="0 0 100 100"
      role="img"
      aria-label="Figura para estimar"
    >
      <rect x="0" y="0" width="100" height="100" fill="#F8FAFC" />
      {items.map(function (item, i) {
        return (
          <text key={i} x={item.x} y={item.y} fontSize={item.size} textAnchor="middle">
            {item.emoji}
          </text>
        );
      })}
    </svg>
  );
}

export interface Scale {
  left: string[];
  right: string[];
}

export function ScalesList({ scales, solution }: { scales: Scale[]; solution?: Scale }) {
  const rows = solution ? scales.concat([solution]) : scales;
  return (
    <div className={"tv-scales tv-scales-" + rows.length}>
      {rows.map(function (row, i) {
        const solved = Boolean(solution && i === rows.length - 1);
        return <ScaleSvg key={i} row={row} highlight={solved} />;
      })}
    </div>
  );
}

function ScaleSvg({ row, highlight }: { row: Scale; highlight: boolean }) {
  return (
    <svg className="tv-figure tv-figure-scale" viewBox="0 0 120 46" role="img" aria-label="Balança equilibrada">
      <line x1="16" y1="14" x2="104" y2="14" stroke={highlight ? "#F59F00" : "#94A3B8"} strokeWidth="1.8" />
      <polygon points="60,14 52,30 68,30" fill={highlight ? "#FFD43B" : "#CBD5E1"} />
      <rect x="4" y="16" width="44" height="22" rx="3" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="0.8" />
      <rect x="72" y="16" width="44" height="22" rx="3" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="0.8" />
      <PanItems items={row.left} x={26} />
      <PanItems items={row.right} x={94} />
    </svg>
  );
}

function PanItems({ items, x }: { items: string[]; x: number }) {
  const perRow = items.length > 6 ? 6 : Math.max(items.length, 1);
  const rows: string[][] = [];
  for (let i = 0; i < items.length; i += perRow) rows.push(items.slice(i, i + perRow));
  const size = perRow > 4 ? 5.2 : perRow > 2 ? 6.2 : 7.6;
  return (
    <g>
      {rows.map(function (row, rowIndex) {
        const start = x - ((row.length - 1) * size) / 2;
        const y = rows.length === 1 ? 31 : 26.5 + rowIndex * 7.2;
        return row.map(function (item, i) {
          return (
            <text key={rowIndex + "-" + i} x={start + i * size} y={y} textAnchor="middle" fontSize={size}>
              {item}
            </text>
          );
        });
      })}
    </g>
  );
}

function ColourGrid({ size, cells }: { size: number; cells: string[] }) {
  const cell = Math.floor(60 / size);
  return (
    <svg className="tv-figure tv-figure-square" viewBox={"0 0 " + size * cell + " " + size * cell} role="img" aria-label="Grelha de cores">
      {cells.map(function (fill, i) {
        const x = (i % size) * cell;
        const y = Math.floor(i / size) * cell;
        return (
          <g key={i}>
            <rect x={x + 0.4} y={y + 0.4} width={cell - 0.8} height={cell - 0.8} fill={fill} />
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

function Dots({ dots }: { dots: boolean[] }) {
  return (
    <svg className="tv-figure tv-figure-square" viewBox="0 0 100 100" role="img" aria-label="Percentagem preenchida">
      {dots.map(function (on, i) {
        const x = (i % 10) * 10 + 5;
        const y = Math.floor(i / 10) * 10 + 5;
        return <circle key={i} cx={x} cy={y} r="3.4" fill={on ? "#3B5BDB" : "#CBD5E1"} />;
      })}
    </svg>
  );
}

function MemoryPlay({
  sequence,
  symbolMs,
  gapMs,
  attentionMs,
  playbackMs,
  playbackEndsAt,
  serverNow,
  playing,
  roundIndex,
}: {
  sequence: string[];
  symbolMs: number;
  gapMs: number;
  attentionMs: number;
  playbackMs: number;
  playbackEndsAt?: number;
  serverNow: number;
  playing: boolean;
  roundIndex: number;
}) {
  const [now, setNow] = useState(serverNow);
  useEffect(
    function () {
      setNow(serverNow);
      const captured = Date.now();
      const timer = window.setInterval(function () {
        setNow(serverNow + (Date.now() - captured));
      }, 50);
      return function () {
        window.clearInterval(timer);
      };
    },
    [serverNow, playing, roundIndex],
  );

  const colours = sequence.length > 0 && sequence.every(isMemoryColour);
  if (!playing) {
    return <div className="tv-hero-num">Prepara-te</div>;
  }

  const totalMs = playbackMs || attentionMs + sequence.length * (symbolMs + gapMs);
  const start = playbackEndsAt ? playbackEndsAt - totalMs : now;
  const elapsed = Math.max(0, now - start);

  if (elapsed < attentionMs) {
    const count = Math.max(1, Math.ceil((attentionMs - elapsed) / 1000));
    return (
      <div className="memory-attention" data-testid="memory-attention">
        <p className="memory-attention-title">Olhem para a TV! 👀</p>
        <p className="memory-attention-count">{count}</p>
      </div>
    );
  }

  const playElapsed = elapsed - attentionMs;
  const step = symbolMs + gapMs;
  const idx = Math.floor(playElapsed / step);
  if (idx >= sequence.length) {
    return <div className="tv-hero-num">Agora responde!</div>;
  }
  const inStep = playElapsed - idx * step;
  const showing = inStep < symbolMs;
  const current = sequence[idx] || "";

  if (colours) {
    const fill = showing ? MEMORY_COLOURS[current] : "#0f172a";
    return (
      <div
        className="memory-colour-stage"
        data-testid="memory-colour"
        style={{ background: fill }}
      >
        <p className="memory-colour-label">{showing ? current : "\u00a0"}</p>
      </div>
    );
  }

  return <div className="tv-hero-num memory-symbol">{showing ? current : "\u00a0"}</div>;
}

function ReactionTv({ goAt, serverNow }: { goAt?: number; serverNow: number }) {
  const green = Boolean(goAt && serverNow >= goAt);
  return (
    <div
      style={{
        width: "36vw",
        height: "32vh",
        background: green ? "#20C997" : "#FF6B6B",
        borderRadius: 24,
        margin: "1.2vh auto",
      }}
    />
  );
}

function TriviaTv({ question, options }: { question: string; options: { id: string; text: string }[] }) {
  return (
    <div>
      <p className="prompt">{question}</p>
      <div className="tv-choices">
        {options.map(function (opt) {
          return (
            <div key={opt.id} className={"tv-choice tv-choice-" + opt.id}>
              {opt.id}. {opt.text}
            </div>
          );
        })}
      </div>
    </div>
  );
}
