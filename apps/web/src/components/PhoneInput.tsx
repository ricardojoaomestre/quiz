"use client";

import { useEffect, useState } from "react";
import type { PhoneInputSpec } from "@quiz/protocol";
import { readStore, writeStore } from "@/lib/party";

export function PhoneInput({
  spec,
  disabled,
  playbackEndsAt,
  goAt,
  serverNow,
  draftKey,
  onSubmit,
}: {
  spec: PhoneInputSpec;
  disabled: boolean;
  playbackEndsAt?: number;
  goAt?: number;
  serverNow: () => number;
  draftKey?: string;
  onSubmit: (payload: unknown) => void;
}) {
  const data = spec.data as Record<string, unknown>;
  if (spec.kind === "numeric") {
    return (
      <div>
        <p>{spec.prompt}</p>
        <Numeric disabled={disabled} draftKey={draftKey} onSubmit={onSubmit} />
      </div>
    );
  }
  if (spec.kind === "choice") {
    const options = (data.options as { id: string; text: string }[]) || [];
    return (
      <div>
        {options.map(function (opt) {
          return (
            <button
              key={opt.id}
              className={"btn choice choice-" + opt.id}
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
              data-testid={"grid-" + (i + 1)}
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
    return <Slider disabled={disabled} draftKey={draftKey} onSubmit={onSubmit} />;
  }
  if (spec.kind === "sequence") {
    return (
      <SequencePad
        alphabet={(data.alphabet as string[]) || []}
        length={Number(data.length || 3)}
        disabled={disabled}
        playbackEndsAt={playbackEndsAt}
        serverNow={serverNow}
        draftKey={draftKey}
        onSubmit={onSubmit}
      />
    );
  }
  if (spec.kind === "reaction") {
    return <ReactionPad disabled={disabled} goAt={goAt} serverNow={serverNow} onSubmit={onSubmit} />;
  }
  return <p>Desafio desconhecido.</p>;
}

function useDraft(draftKey: string | undefined, fallback: string): [string, (value: string) => void] {
  const [value, setValue] = useState(function () {
    if (!draftKey) return fallback;
    return readStore(draftKey) || fallback;
  });
  return [
    value,
    function (next: string) {
      setValue(next);
      if (draftKey) writeStore(draftKey, next);
    },
  ];
}

function Numeric({
  disabled,
  draftKey,
  onSubmit,
}: {
  disabled: boolean;
  draftKey?: string;
  onSubmit: (payload: unknown) => void;
}) {
  const [value, setValue] = useDraft(draftKey, "0");
  return (
    <div className="stack">
      <input
        className="input"
        data-testid="numeric-input"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        inputMode="numeric"
      />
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

function Slider({
  disabled,
  draftKey,
  onSubmit,
}: {
  disabled: boolean;
  draftKey?: string;
  onSubmit: (payload: unknown) => void;
}) {
  const [raw, setRaw] = useDraft(draftKey, "50");
  const value = Number(raw);
  return (
    <div className="stack">
      <input
        type="range"
        min={0}
        max={100}
        data-testid="slider-input"
        value={value}
        onChange={(e) => setRaw(e.target.value)}
      />
      <div>{value}%</div>
      <button className="btn" data-testid="submit-answer" disabled={disabled} onClick={() => onSubmit(value)}>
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
  draftKey,
  onSubmit,
}: {
  alphabet: string[];
  length: number;
  disabled: boolean;
  playbackEndsAt?: number;
  serverNow: () => number;
  draftKey?: string;
  onSubmit: (payload: unknown) => void;
}) {
  const [seq, setSeq] = useState<string[]>(function () {
    if (!draftKey) return [];
    try {
      const raw = readStore(draftKey);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [now, setNow] = useState(function () {
    return serverNow();
  });
  useEffect(function () {
    const timer = window.setInterval(function () {
      setNow(serverNow());
    }, 80);
    return function () {
      window.clearInterval(timer);
    };
  }, [serverNow]);
  const locked = Boolean(playbackEndsAt && now < playbackEndsAt);
  return (
    <div>
      <p>{locked ? "Olha para a TV…" : "Repete a sequência"}</p>
      <div className="pad">
        {alphabet.map(function (sym) {
          return (
            <button
              key={sym}
              className="btn"
              data-testid={"seq-" + sym}
              disabled={disabled || locked}
              onClick={function () {
                setSeq(function (prev) {
                  const next = prev.concat([sym]).slice(0, length);
                  if (draftKey) writeStore(draftKey, JSON.stringify(next));
                  return next;
                });
              }}
            >
              {sym}
            </button>
          );
        })}
      </div>
      <p>{seq.join(" · ")}</p>
      <button
        className="btn"
        data-testid="submit-answer"
        disabled={disabled || locked || seq.length === 0}
        onClick={() => onSubmit(seq)}
      >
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
  const [now, setNow] = useState(function () {
    return serverNow();
  });
  useEffect(function () {
    const timer = window.setInterval(function () {
      setNow(serverNow());
    }, 50);
    return function () {
      window.clearInterval(timer);
    };
  }, [serverNow]);
  const green = Boolean(goAt && now >= goAt);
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
        onSubmit({ reactionMs: reactionMs, falseStart: reactionMs < 100 });
      }}
    >
      {green ? "TOCA!" : "Espera pelo verde"}
    </button>
  );
}
