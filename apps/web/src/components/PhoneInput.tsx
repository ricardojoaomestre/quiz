"use client";

import { useEffect, useState } from "react";
import type { PhoneInputSpec } from "@quiz/protocol";

export function PhoneInput({
  spec,
  disabled,
  playbackEndsAt,
  goAt,
  serverNow,
  onSubmit,
}: {
  spec: PhoneInputSpec;
  disabled: boolean;
  playbackEndsAt?: number;
  goAt?: number;
  serverNow: () => number;
  onSubmit: (payload: unknown) => void;
}) {
  const data = spec.data as Record<string, unknown>;
  if (spec.kind === "numeric") {
    return <Numeric disabled={disabled} onSubmit={onSubmit} />;
  }
  if (spec.kind === "choice") {
    const options = (data.options as { id: string; text: string }[]) || [];
    return (
      <div>
        {options.map(function (opt) {
          return (
            <button
              key={opt.id}
              className="btn choice"
              disabled={disabled}
              data-testid={"choice-" + opt.id}
              onClick={function () {
                onSubmit(opt.id);
              }}
            >
              {opt.id}. {opt.text}
            </button>
          );
        })}
      </div>
    );
  }
  if (spec.kind === "grid") {
    const size = Number(data.size || 3);
    return (
      <div className="grid">
        {Array.from({ length: size * size }).map(function (_, i) {
          return (
            <button
              key={i}
              className="btn"
              disabled={disabled}
              onClick={function () {
                onSubmit(i);
              }}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
    );
  }
  if (spec.kind === "slider") {
    return <Slider disabled={disabled} onSubmit={onSubmit} />;
  }
  if (spec.kind === "sequence") {
    return <SequencePad alphabet={(data.alphabet as string[]) || []} length={Number(data.length || 3)} disabled={disabled} playbackEndsAt={playbackEndsAt} serverNow={serverNow} onSubmit={onSubmit} />;
  }
  if (spec.kind === "reaction") {
    return <ReactionPad disabled={disabled} goAt={goAt} serverNow={serverNow} onSubmit={onSubmit} />;
  }
  return <p>Desafio desconhecido.</p>;
}

function Numeric({ disabled, onSubmit }: { disabled: boolean; onSubmit: (payload: unknown) => void }) {
  const [value, setValue] = useState("0");
  return (
    <div className="stack">
      <input className="input" data-testid="numeric-input" value={value} onChange={(e) => setValue(e.target.value)} inputMode="numeric" />
      <button
        className="btn"
        data-testid="submit-answer"
        disabled={disabled}
        onClick={function () {
          onSubmit(Number(value));
        }}
      >
        Enviar
      </button>
    </div>
  );
}

function Slider({ disabled, onSubmit }: { disabled: boolean; onSubmit: (payload: unknown) => void }) {
  const [value, setValue] = useState(50);
  return (
    <div className="stack">
      <input type="range" min={0} max={100} value={value} onChange={(e) => setValue(Number(e.target.value))} />
      <div>{value}%</div>
      <button className="btn" disabled={disabled} onClick={() => onSubmit(value)}>
        Enviar
      </button>
    </div>
  );
}

function SequencePad({
  alphabet,
  length,
  disabled,
  playbackEndsAt,
  serverNow,
  onSubmit,
}: {
  alphabet: string[];
  length: number;
  disabled: boolean;
  playbackEndsAt?: number;
  serverNow: () => number;
  onSubmit: (payload: unknown) => void;
}) {
  const [seq, setSeq] = useState<string[]>([]);
  const locked = Boolean(playbackEndsAt && serverNow() < playbackEndsAt);
  return (
    <div>
      <p>{locked ? "Olha para a TV…" : "Repete a sequência"}</p>
      <div className="pad">
        {alphabet.map(function (sym) {
          return (
            <button
              key={sym}
              className="btn"
              disabled={disabled || locked}
              onClick={function () {
                setSeq(function (prev) {
                  return prev.concat([sym]).slice(0, length);
                });
              }}
            >
              {sym}
            </button>
          );
        })}
      </div>
      <p>{seq.join(" · ")}</p>
      <button className="btn" disabled={disabled || locked || seq.length === 0} onClick={() => onSubmit(seq)}>
        Enviar
      </button>
    </div>
  );
}

function ReactionPad({
  disabled,
  goAt,
  serverNow,
  onSubmit,
}: {
  disabled: boolean;
  goAt?: number;
  serverNow: () => number;
  onSubmit: (payload: unknown) => void;
}) {
  const [greenAt, setGreenAt] = useState<number | null>(null);
  const green = Boolean(goAt && serverNow() >= goAt);
  useEffect(
    function () {
      if (green && greenAt === null) setGreenAt(Date.now());
    },
    [green, greenAt],
  );
  return (
    <button
      className="btn"
      data-testid="reaction-pad"
      disabled={disabled}
      style={{ width: "100%", minHeight: "50vh", background: green ? "#2e7d32" : "#b71c1c", color: "#fff" }}
      onClick={function () {
        if (!green) {
          onSubmit({ reactionMs: 0, falseStart: true });
          return;
        }
        const reactionMs = greenAt ? Date.now() - greenAt : 0;
        onSubmit({ reactionMs: reactionMs, falseStart: false });
      }}
    >
      {green ? "TOCA!" : "Espera pelo verde"}
    </button>
  );
}
