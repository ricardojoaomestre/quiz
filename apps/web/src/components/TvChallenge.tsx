"use client";

import { useEffect, useState } from "react";
import type { TvChallengePayload } from "@quiz/protocol";

export function TvChallenge({
  payload,
  goAt,
  visibleUntil,
  serverNow,
  phase,
  roundIndex,
}: {
  payload: TvChallengePayload;
  goAt?: number;
  visibleUntil?: number;
  serverNow: number;
  phase?: string;
  roundIndex?: number;
}) {
  const data = payload.data as Record<string, unknown>;
  return (
    <div>
      <p className="prompt">{payload.prompt}</p>
      {payload.type === "speed_math" ? <div className="code">{String(data.expression || "")}</div> : null}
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
          symbolMs={Number(data.symbolMs || 600)}
          playing={phase === "ANSWERING"}
          roundIndex={roundIndex || 0}
        />
      ) : null}
      {payload.type === "reaction" ? <ReactionTv goAt={goAt} serverNow={serverNow} /> : null}
      {payload.type === "trivia" ? (
        <TriviaTv question={String(data.question || "")} options={(data.options as { id: string; text: string }[]) || []} />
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
      viewBox="0 0 100 100"
      width="70vw"
      height="50vh"
      role="img"
      aria-label="Figura para estimar"
      style={{ display: "block", margin: "0 auto" }}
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
    <div>
      {rows.map(function (row, i) {
        const solved = Boolean(solution && i === rows.length - 1);
        return <ScaleSvg key={i} row={row} highlight={solved} />;
      })}
    </div>
  );
}

function ScaleSvg({ row, highlight }: { row: Scale; highlight: boolean }) {
  return (
    <svg viewBox="0 0 120 46" width="78vh" height="30vh" role="img" aria-label="Balança equilibrada" style={{ display: "block" }}>
      <line x1="16" y1="14" x2="104" y2="14" stroke={highlight ? "#ffd54f" : "#ddd"} strokeWidth="1.8" />
      <polygon points="60,14 52,30 68,30" fill={highlight ? "#ffd54f" : "#bbb"} />
      <rect x="4" y="16" width="44" height="22" rx="2" fill="#1c1c1c" stroke="#888" />
      <rect x="72" y="16" width="44" height="22" rx="2" fill="#1c1c1c" stroke="#888" />
      <PanItems items={row.left} x={26} />
      <PanItems items={row.right} x={94} />
    </svg>
  );
}

function PanItems({ items, x }: { items: string[]; x: number }) {
  const size = items.length > 4 ? 6.2 : 7.4;
  const start = x - ((items.length - 1) * size) / 2;
  return (
    <g>
      {items.map(function (item, i) {
        return (
          <text key={i} x={start + i * size} y="31" textAnchor="middle" fontSize={size}>
            {item}
          </text>
        );
      })}
    </g>
  );
}

function ColourGrid({ size, cells }: { size: number; cells: string[] }) {
  const cell = Math.floor(60 / size);
  return (
    <svg viewBox={"0 0 " + size * cell + " " + size * cell} width="60vh" height="60vh" role="img" aria-label="Grelha de cores">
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
    <svg viewBox="0 0 100 100" width="50vh" height="50vh" role="img" aria-label="Percentagem preenchida">
      {dots.map(function (on, i) {
        const x = (i % 10) * 10 + 5;
        const y = Math.floor(i / 10) * 10 + 5;
        return <circle key={i} cx={x} cy={y} r="3.4" fill={on ? "#ffd54f" : "#333"} />;
      })}
    </svg>
  );
}

function MemoryPlay({
  sequence,
  symbolMs,
  playing,
  roundIndex,
}: {
  sequence: string[];
  symbolMs: number;
  playing: boolean;
  roundIndex: number;
}) {
  const [idx, setIdx] = useState(-1);
  useEffect(
    function () {
      if (!playing) {
        setIdx(-1);
        return;
      }
      setIdx(0);
      let i = 0;
      const timer = window.setInterval(function () {
        i += 1;
        if (i >= sequence.length) {
          window.clearInterval(timer);
          setIdx(-2);
        } else {
          setIdx(i);
        }
      }, symbolMs);
      return function () {
        window.clearInterval(timer);
      };
    },
    [playing, roundIndex, symbolMs, sequence.length],
  );
  const current = !playing ? "Prepara-te" : idx >= 0 ? sequence[idx] : idx === -2 ? "Agora responde!" : "Prepara-te";
  return <div className="code">{current}</div>;
}

function ReactionTv({ goAt, serverNow }: { goAt?: number; serverNow: number }) {
  const green = Boolean(goAt && serverNow >= goAt);
  return (
    <div
      style={{
        width: "40vw",
        height: "40vh",
        background: green ? "#20C997" : "#FF6B6B",
        borderRadius: 24,
        margin: "2vh auto",
      }}
    />
  );
}

function TriviaTv({ question, options }: { question: string; options: { id: string; text: string }[] }) {
  return (
    <div>
      <p className="prompt">{question}</p>
      {options.map(function (opt) {
        return (
          <div key={opt.id} className={"tv-choice tv-choice-" + opt.id}>
            {opt.id}. {opt.text}
          </div>
        );
      })}
    </div>
  );
}
