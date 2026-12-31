"use client";

import { useEffect, useState, type FormEvent } from "react";
import type { PhoneInputSpec } from "@quiz/protocol";
import {
  browserDraftStore,
  clearLegacyDraft,
  numericSubmitValue,
  readDraft,
  writeDraft,
} from "@/lib/drafts";
import { MEMORY_COLOURS, isMemoryColour, memoryColourInk } from "@/lib/memoryColours";

export function PhoneInput({
  spec,
  disabled,
  playbackEndsAt,
  goAt,
  serverNow,
  draftKey,
  roomCode,
  roundIndex,
  onSubmit,
}: {
  spec: PhoneInputSpec;
  disabled: boolean;
  playbackEndsAt?: number;
  goAt?: number;
  serverNow: () => number;
  draftKey?: string;
  roomCode?: string;
  roundIndex?: number;
  onSubmit: (payload: unknown) => void;
}) {
  useEffect(
    function () {
      if (roomCode == null || roundIndex == null) return;
      clearLegacyDraft(browserDraftStore(), roomCode, roundIndex);
    },
    [roomCode, roundIndex],
  );
  const data = spec.data as Record<string, unknown>;
  if (spec.kind === "numeric") {
    return (
      <div>
        <p className="phone-prompt">{spec.prompt}</p>
        <Numeric
          disabled={disabled}
          draftKey={draftKey}
          min={Number(data.min ?? 0)}
          max={Number(data.max ?? 999)}
          onSubmit={onSubmit}
        />
      </div>
    );
  }
  if (spec.kind === "choice") {
    const options = (data.options as { id: string; text: string }[]) || [];
    return (
      <div>
        {spec.prompt ? <p className="phone-prompt">{spec.prompt}</p> : null}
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
      <div>
        {spec.prompt ? <p className="phone-prompt">{spec.prompt}</p> : null}
        <div className={"grid" + (size >= 4 ? " four" : "")}>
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
      </div>
    );
  }
  if (spec.kind === "slider") {
    return (
      <div>
        {spec.prompt ? <p className="phone-prompt">{spec.prompt}</p> : null}
        <Slider disabled={disabled} draftKey={draftKey} onSubmit={onSubmit} />
      </div>
    );
  }
  if (spec.kind === "sequence") {
    return (
      <SequencePad
        prompt={spec.prompt || "Repete a sequência"}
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

function useDraft(
  draftKey: string | undefined,
  kind: "numeric" | "slider",
  fallback: string,
): [string, (value: string) => void] {
  const [value, setValue] = useState(function () {
    if (!draftKey) return fallback;
    const stored = readDraft(browserDraftStore(), draftKey, kind);
    return typeof stored === "string" ? stored : fallback;
  });
  return [
    value,
    function (next: string) {
      setValue(next);
      if (draftKey) writeDraft(browserDraftStore(), draftKey, next);
    },
  ];
}

// No programmatic focus here: phones only reliably open the keyboard when the
// player taps the field, and focusing it from code can leave it stuck closed.
function Numeric({
  disabled,
  draftKey,
  min,
  max,
  onSubmit,
}: {
  disabled: boolean;
  draftKey?: string;
  min: number;
  max: number;
  onSubmit: (payload: unknown) => void;
}) {
  const [value, setValue] = useDraft(draftKey, "numeric", "");
  const parsed = numericSubmitValue(value);
  const valid = parsed !== null && Number.isInteger(parsed) && parsed >= min && parsed <= max;
  // Answers are never negative, and the digit keypad has no minus key.
  const lowest = Math.max(0, min);

  function onForm(e: FormEvent) {
    e.preventDefault();
    if (disabled || !valid) return;
    onSubmit(parsed);
  }

  return (
    <form data-testid="numeric-answer" onSubmit={onForm}>
      <div className="numeric-answer">
        <input
          className="input"
          data-testid="numeric-input"
          value={value}
          onChange={(e) => setValue(e.target.value.replace(/\D/g, ""))}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={3}
          enterKeyHint="send"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          aria-label="A tua resposta"
          disabled={disabled}
        />
        <button className="btn" data-testid="submit-answer" disabled={disabled || !valid} type="submit">
          Enviar
        </button>
      </div>
      {value !== "" && !valid ? (
        <p role="alert">
          Escolhe um número entre {lowest} e {max}.
        </p>
      ) : null}
    </form>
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
  const [raw, setRaw] = useDraft(draftKey, "slider", "50");
  const parsed = Number(raw);
  const value = Number.isFinite(parsed) ? parsed : 50;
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
      <div className="phone-prompt num">{value}%</div>
      <div className="thumb-bar">
        <button className="btn" data-testid="submit-answer" disabled={disabled} onClick={() => onSubmit(value)}>
          Enviar
        </button>
      </div>
    </div>
  );
}

function SequencePad({
  prompt,
  alphabet,
  length,
  disabled,
  playbackEndsAt,
  serverNow,
  draftKey,
  onSubmit,
}: {
  prompt: string;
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
      const stored = readDraft(browserDraftStore(), draftKey, "sequence");
      return Array.isArray(stored) ? stored : [];
    } catch {
      return [];
    }
  });
  const shown = Array.isArray(seq) ? seq : [];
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
  const colours = alphabet.length > 0 && alphabet.every(isMemoryColour);
  return (
    <div>
      <p className="phone-prompt">{locked ? "Olha para a TV!" : prompt}</p>
      <div className={"pad" + (colours ? " colour-pad" : "")}>
        {alphabet.map(function (sym) {
          const colour = MEMORY_COLOURS[sym];
          return (
            <button
              key={sym}
              className={"btn" + (colour ? " colour-swatch" : "")}
              data-testid={"seq-" + sym}
              aria-label={sym}
              disabled={disabled || locked}
              style={colour ? { background: colour, color: memoryColourInk(sym), borderColor: colour } : undefined}
              onClick={function () {
                setSeq(function (prev) {
                  const base = Array.isArray(prev) ? prev : [];
                  const next = base.concat([sym]).slice(0, length);
                  if (draftKey) writeDraft(browserDraftStore(), draftKey, JSON.stringify(next));
                  return next;
                });
              }}
            >
              {colour ? <span className="sr-only">{sym}</span> : sym}
            </button>
          );
        })}
      </div>
      {colours ? (
        <div className="seq-swatches" aria-label={shown.join(", ")}>
          {shown.map(function (sym, i) {
            return <span key={sym + i} className="seq-swatch" style={{ background: MEMORY_COLOURS[sym] }} title={sym} />;
          })}
        </div>
      ) : (
        <p className="phone-prompt">{shown.join(" · ")}</p>
      )}
      <div className="thumb-bar">
        <button
          className="btn"
          data-testid="submit-answer"
          disabled={disabled || locked || shown.length === 0}
          onClick={() => onSubmit(shown)}
        >
          Enviar
        </button>
      </div>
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
      style={{ width: "100%", minHeight: "46vh", background: green ? "#20C997" : "#FF6B6B", color: "#0F172A", fontSize: 28 }}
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
