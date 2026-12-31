"use client";

import type { PlayerView, ServerEvent } from "@quiz/protocol";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Leaderboard } from "@/components/Leaderboard";
import { Mascot } from "@/components/Mascot";
import { NextUpSplash } from "@/components/NextUpSplash";
import { PhoneInput } from "@/components/PhoneInput";
import { PodiumStage } from "@/components/PodiumStage";
import { ReactionFan } from "@/components/ReactionFan";
import { RoundHeader } from "@/components/RoundHeader";
import { StageBackground } from "@/components/StageBackground";
import { phoneResultLine } from "@/lib/results";
import { setMuted } from "@/lib/sound";
import { draftStorageKey } from "@/lib/drafts";
import { emitQuiz } from "@/lib/party";
import { clearPlayerSession, readPlayerSession, writePlayerSession } from "@/lib/playerSession";
import { connectRoom, type SocketHandle } from "@/lib/socket";

export default function PlayPage() {
  const params = useParams<{ roomCode: string }>();
  const roomCode = String(params.roomCode || "").toUpperCase();
  const router = useRouter();
  const [view, setView] = useState<PlayerView | null>(null);
  const [status, setStatus] = useState("A ligar…");
  const [error, setError] = useState("");
  const [sock, setSock] = useState<SocketHandle | null>(null);
  const [now, setNow] = useState(Date.now());
  const shownPhase = view ? (view.phase === "PAUSED" && view.pausedFrom ? view.pausedFrom : view.phase) : "";
  const introBudget = 5;
  void now;

  useEffect(function () {
    setMuted(true);
  }, []);

  useEffect(function () {
    const t = window.setInterval(function () {
      setNow(Date.now());
    }, 200);
    return function () {
      window.clearInterval(t);
    };
  }, []);

  useEffect(
    function () {
      const token = readPlayerSession(roomCode);
      if (!token) {
        router.replace("/j/" + roomCode);
        return;
      }
      const box: { handle?: SocketHandle } = {};
      const hello = function () {
        const current = readPlayerSession(roomCode);
        if (box.handle && current) box.handle.send({ type: "HELLO", role: "player", roomCode: roomCode, sessionToken: current });
      };
      box.handle = connectRoom(
        roomCode,
        function (event: ServerEvent) {
          if (event.type === "WELCOME" && event.sessionToken) {
            writePlayerSession(roomCode, event.sessionToken);
          }
          if (event.type === "STATE") {
            const next = event.view as PlayerView;
            setView(next);
            setError("");
            emitQuiz("phase", next.phase);
          }
          if (event.type === "ERROR") {
            setError(event.message);
            if (event.code === "UNAUTHORIZED") {
              clearPlayerSession(roomCode);
              router.replace("/j/" + roomCode + "?msg=rejoin");
            }
          }
          if (event.type === "KICKED") {
            clearPlayerSession(roomCode);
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
    <main className="page phone" data-testid="play-page">
      <StageBackground />
      {status ? <div className="banner">{status}</div> : null}
      {error ? <div className="banner">{error}</div> : null}
      {view ? (
        <div>
          <div className="phone-id">
            <Mascot avatarId={view.you.avatarId} size={64} title={view.you.nickname} />
            <div>
              <h1>{view.you.nickname}</h1>
              <div className="score num">{view.you.score} pts</div>
            </div>
            {shownPhase === "LOBBY" ? (
              <p className="phone-code-lobby" data-testid="phone-room-code">
                {roomCode}
              </p>
            ) : (
              <p className="phone-code-badge" data-testid="phone-room-code">
                {roomCode}
              </p>
            )}
            {shownPhase === "PODIUM" || shownPhase === "LEADERBOARD" ? null : (
              <ReactionFan
                onReact={function (emoji) {
                  if (sock) sock.send({ type: "REACTION", emoji: emoji });
                }}
              />
            )}
          </div>
          {view.phase === "PAUSED" ? <div className="banner">Pausa</div> : null}
          {view.round && shownPhase !== "LOBBY" && shownPhase !== "PODIUM" && shownPhase !== "ROUND_INTRO" ? (
            <RoundHeader index={view.round.index} total={view.round.total} type={view.round.type} variant="phone" />
          ) : shownPhase === "ROUND_INTRO" ? null : (
            <p className="phone-kicker">{phaseLabel(shownPhase)}</p>
          )}
          {shownPhase === "ANSWERING" ? (
            <p className="phone-kicker" data-testid="phase-answering">
              Responde
            </p>
          ) : null}
          {shownPhase === "LOBBY" ? (
            <div className="qr-card phone-wait">
              <p className="phone-prompt">Olha para a TV</p>
              <p>O anfitrião ainda não começou.</p>
            </div>
          ) : null}
          {shownPhase === "ROUND_INTRO" && view.round ? (
            <NextUpSplash
              index={view.round.index}
              total={view.round.total}
              type={view.round.type}
              remaining={
                view.phase === "PAUSED" && view.remainingMs != null
                  ? Math.max(0, Math.ceil(view.remainingMs / 1000))
                  : view.phaseEndsAt && sock
                    ? Math.max(0, Math.ceil((view.phaseEndsAt - sock.clock.serverNow()) / 1000))
                    : null
              }
              budget={introBudget}
              variant="phone"
            />
          ) : null}
          {shownPhase === "ANSWERING" && view.round && view.round.phone && !view.submitted ? (
            <PhoneInput
              key={draftStorageKey(roomCode, view.gameIndex, view.round.index, view.round.type)}
              spec={view.round.phone}
              disabled={false}
              playbackEndsAt={view.round.playbackEndsAt}
              goAt={view.round.goAt}
              serverNow={function () {
                return sock ? sock.clock.serverNow() : Date.now();
              }}
              draftKey={draftStorageKey(roomCode, view.gameIndex, view.round.index, view.round.type)}
              roomCode={roomCode}
              roundIndex={view.round.index}
              onSubmit={function (payload) {
                if (sock) sock.send({ type: "SUBMIT_ANSWER", payload: payload });
              }}
            />
          ) : null}
          {view.submitted && shownPhase === "ANSWERING" ? <div className="qr-card">Já respondeste. Olha para a TV.</div> : null}
          {shownPhase === "LEADERBOARD" ? <Leaderboard players={view.players} previousRanks={{}} personalId={view.you.id} /> : null}
          {shownPhase === "PODIUM" ? <PodiumStage players={view.players} personalId={view.you.id} /> : null}
          {shownPhase === "REVEAL" && view.round ? (
            <div className="qr-card" data-testid="phone-result">
              {phoneResultLine(
                view.round.type,
                (view.round.deltas || []).filter(function (d) {
                  return d.playerId === view.you.id;
                })[0],
                view.ownPayload,
              )}
            </div>
          ) : null}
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
