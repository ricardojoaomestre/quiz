"use client";

import { REACTION_EMOJIS } from "@quiz/protocol";
import { useEffect, useRef, useState } from "react";

export function ReactionFan({ onReact }: { onReact: (emoji: string) => void }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement | null>(null);

  useEffect(
    function () {
      if (!open) return;
      function onDoc(e: MouseEvent | TouchEvent) {
        if (!root.current) return;
        if (e.target instanceof Node && root.current.contains(e.target)) return;
        setOpen(false);
      }
      document.addEventListener("mousedown", onDoc);
      document.addEventListener("touchstart", onDoc);
      return function () {
        document.removeEventListener("mousedown", onDoc);
        document.removeEventListener("touchstart", onDoc);
      };
    },
    [open],
  );

  return (
    <div className={"react-fan" + (open ? " is-open" : "")} ref={root}>
      {open ? (
        <div className="react-fan-bubble" role="menu" aria-label="Reações">
          {REACTION_EMOJIS.map(function (emoji, i) {
            return (
              <button
                key={emoji}
                type="button"
                className="react-fan-emoji"
                role="menuitem"
                style={{ animationDelay: i * 35 + "ms" }}
                onClick={function () {
                  onReact(emoji);
                  setOpen(false);
                }}
              >
                {emoji}
              </button>
            );
          })}
        </div>
      ) : null}
      <button
        type="button"
        className="react-fan-toggle"
        data-testid="react-toggle"
        aria-expanded={open}
        aria-label="Reações"
        onClick={function () {
          setOpen(function (prev) {
            return !prev;
          });
        }}
      >
        😊
      </button>
    </div>
  );
}
