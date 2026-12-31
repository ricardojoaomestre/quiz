"use client";

import { useEffect, useState } from "react";
import type { TvChallengePayload } from "@quiz/protocol";

export function TvChallenge({
  payload,
  goAt,
  serverNow,
  phase,
  roundIndex,
}: {
  payload: TvChallengePayload;
  goAt?: number;
  serverNow: number;
  phase?: string;
  roundIndex?: number;
}) {
  const data = payload.data as Record<string, unknown>;
  return (
    <div>
      <p className="prompt">{payload.prompt}</p>
      {payload.type === "speed_math" ? <div className="code">{String(data.expression || "")}</div> : null}
      {payload.type === "count_objects" ? <CountSvg shapes={(data.shapes as Shape[]) || []} /> : null}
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

interface Shape {
  kind: string;
  x: number;
  y: number;
  size: number;
  fill: string;
}

function CountSvg({ shapes }: { shapes: Shape[] }) {
  return (
    <svg viewBox="0 0 100 100" width="70vw" height="62vh" role="img" aria-label="Figuras para contar">
      <rect x="0" y="0" width="100" height="100" fill="#111" />
      {shapes.map(function (s, i) {
        if (s.kind === "circle") return <circle key={i} cx={s.x} cy={s.y} r={s.size / 2} fill={s.fill} />;
        if (s.kind === "square") return <rect key={i} x={s.x} y={s.y} width={s.size} height={s.size} fill={s.fill} />;
        const p =
          s.x +
          "," +
          (s.y + s.size) +
          " " +
          (s.x + s.size / 2) +
          "," +
          s.y +
          " " +
          (s.x + s.size) +
          "," +
          (s.y + s.size);
        return <polygon key={i} points={p} fill={s.fill} />;
      })}
    </svg>
  );
}

interface Scale {
  left: { items: string[]; grams: number };
  right: { items: string[]; grams: number };
}

function ScalesList({ scales }: { scales: Scale[] }) {
  return (
    <div>
      {scales.map(function (row, i) {
        return (
          <div key={i} className="prompt" style={{ marginBottom: "1.2vh" }}>
            {sideText(row.left)} = {sideText(row.right)}
          </div>
        );
      })}
    </div>
  );
}

function sideText(side: { items: string[]; grams: number }): string {
  const bits = side.items.slice();
  if (side.grams) bits.push(side.grams + "g");
  return bits.join(" + ") || "0";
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
        background: green ? "#2e7d32" : "#b71c1c",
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
          <div key={opt.id} className="prompt">
            {opt.id}. {opt.text}
          </div>
        );
      })}
    </div>
  );
}
