"use client";

import type { PlayerView, ServerEvent } from "@quiz/protocol";
import { REACTION_EMOJIS } from "@quiz/protocol";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PhoneInput } from "@/components/PhoneInput";
import { phoneResultLine } from "@/lib/results";
import { clearStore, emitQuiz, readStore, storageKey } from "@/lib/party";
import { connectRoom, type SocketHandle } from "@/lib/socket";

export default function PlayPage() {
  const params = useParams<{ roomCode: string }>();
  const roomCode = String(params.roomCode || "").toUpperCase();
  const router = useRouter();
  const [view, setView] = useState<PlayerView | null>(null);
  const [status, setStatus] = useState("A ligar…");
  const [error, setError] = useState("");
  const [sock, setSock] = useState<SocketHandle | null>(null);

  useEffect(
    function () {
      const token = readStore(storageKey("session", roomCode));
      if (!token) {
        router.replace("/j/" + roomCode);
        return;
      }
      const box: { handle?: SocketHandle } = {};
      const hello = function () {
        if (box.handle) box.handle.send({ type: "HELLO", role: "player", roomCode: roomCode, sessionToken: token });
      };
      box.handle = connectRoom(
        roomCode,
        function (event: ServerEvent) {
          if (event.type === "STATE") {
            const next = event.view as PlayerView;
            setView(next);
            setError("");
            emitQuiz("phase", next.phase);
          }
          if (event.type === "ERROR") {
            setError(event.message);
            if (event.code === "UNAUTHORIZED") {
              clearStore(storageKey("session", roomCode));
              router.replace("/j/" + roomCode + "?msg=rejoin");
            }
          }
          if (event.type === "KICKED") {
            clearStore(storageKey("session", roomCode));
            router.replace("/j/" + roomCode + "?msg=kicked");
          }
        },
        function (s) {
          setStatus(s === "open" ? "" : "A religar…");
        },
        hello,
      );
      setSock(box.handle);
      return function () {
        if (box.handle) box.handle.close();
      };
    },
    [roomCode, router],
  );

  return (
    <main className="page phone stack" data-testid="play-page">
      {status ? <div className="banner">{status}</div> : null}
      {error ? <div className="banner">{error}</div> : null}
      {view ? (
        <div>
          <h1>
            {view.you.nickname} · {view.you.score}
          </h1>
          <p className="muted">{phaseLabel(view.phase)}</p>
          {view.phase === "PAUSED" ? <div className="banner">Pausa</div> : null}
          {view.phase === "ANSWERING" && view.round && view.round.phone && !view.submitted ? (
            <PhoneInput
              spec={view.round.phone}
              disabled={false}
              playbackEndsAt={view.round.playbackEndsAt}
              goAt={view.round.goAt}
              serverNow={function () {
                return sock ? sock.clock.serverNow() : Date.now();
              }}
              draftKey={"quiz:draft:" + roomCode + ":" + view.round.index}
              onSubmit={function (payload) {
                if (sock) sock.send({ type: "SUBMIT_ANSWER", payload: payload });
              }}
            />
          ) : null}
          {view.submitted ? <p>Já respondeste</p> : null}
          {view.phase === "LOBBY" ? <p>À espera do anfitrião</p> : null}
          {view.phase === "REVEAL" && view.round ? (
            <p data-testid="phone-result">
              {phoneResultLine(
                view.round.type,
                (view.round.deltas || []).filter(function (d) {
                  return d.playerId === view.you.id;
                })[0],
                view.ownPayload,
              )}
            </p>
          ) : null}
          <div className="row">
            {REACTION_EMOJIS.map(function (emoji) {
              return (
                <button
                  key={emoji}
                  className="btn btn-secondary"
                  onClick={function () {
                    if (sock) sock.send({ type: "REACTION", emoji: emoji });
                  }}
                >
                  {emoji}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <p>A carregar…</p>
      )}
    </main>
  );
}

function phaseLabel(phase: string): string {
  const map: Record<string, string> = {
    LOBBY: "À espera do anfitrião",
    ROUND_INTRO: "Nova ronda",
    ANSWERING: "Responde",
    REVEAL: "Resposta",
    LEADERBOARD: "Classificação",
    PODIUM: "Pódio",
    PAUSED: "Pausa",
  };
  return map[phase] || phase;
}
