"use client";

import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { ServerEvent, TvView } from "@quiz/protocol";
import { Qr } from "@/components/Qr";
import { TvChallenge } from "@/components/TvChallenge";
import { TvReveal } from "@/components/TvReveal";
import { Leaderboard } from "@/components/Leaderboard";
import { Mascot } from "@/components/Mascot";
import { PodiumStage } from "@/components/PodiumStage";
import { NextUpSplash } from "@/components/NextUpSplash";
import { RoundHeader } from "@/components/RoundHeader";
import { StageBackground } from "@/components/StageBackground";
import { TimerRing } from "@/components/TimerRing";
import { emitQuiz, readStore, storageKey } from "@/lib/party";
import { sortPodium } from "@/lib/podium";
import { connectRoom, type SocketHandle } from "@/lib/socket";
import { isMuted, playSound, setMuted, startLobbyMusic, stopLobbyMusic, unlockAudio } from "@/lib/sound";

export default function TvRoomPage() {
  const params = useParams<{ roomCode: string }>();
  const roomCode = String(params.roomCode || "").toUpperCase();
  const [view, setView] = useState<TvView | null>(null);
  const [status, setStatus] = useState<"connecting" | "open" | "reconnecting">("connecting");
  const [error, setError] = useState("");
  const [reactions, setReactions] = useState<string[]>([]);
  const [sock, setSock] = useState<SocketHandle | null>(null);
  const [now, setNow] = useState(Date.now());
  const [muted, setMutedState] = useState(false);
  const [origin, setOrigin] = useState("");
  const [prevRanks, setPrevRanks] = useState<Record<string, number>>({});
  const lastTick = useRef(-1);
  const [timerBudget, setTimerBudget] = useState(1);
  const timerKey = useRef("");
  const lastPhase = useRef("");
  const phaseName = view ? (view.phase === "PAUSED" && view.pausedFrom ? view.pausedFrom : view.phase) : "";
  const roundIndex = view && view.round ? view.round.index : -1;

  useEffect(function () {
    setOrigin(window.location.origin);
  }, []);

  useEffect(
    function () {
      const tvKey = readStore(storageKey("tv", roomCode));
      if (!tvKey) {
        setError("Este ecrã não tem a chave da TV. Abre /tv para criar a sala.");
        return;
      }
      const box: { handle?: SocketHandle } = {};
      const hello = function () {
        if (box.handle) box.handle.send({ type: "HELLO", role: "tv", roomCode: roomCode, tvKey: tvKey });
      };
      box.handle = connectRoom(
        roomCode,
        function (event: ServerEvent) {
          if (event.type === "STATE") {
            const next = event.view as TvView;
            setView(next);
            emitQuiz("phase", next.phase);
            if (next.phase === "REVEAL") emitQuiz("reveal", next.round);
            if (next.phase === "LEADERBOARD") emitQuiz("leaderboard", next.players);
            if (next.phase === "PODIUM") emitQuiz("podium", next.players);
            if (next.phase === "PAUSED") emitQuiz("pause", next);
          }
          if (event.type === "PLAYER_LOCKED_IN") {
            emitQuiz("lockin", event.playerId);
            playSound("lock");
            setView(function (prev) {
              if (!prev || !prev.round) return prev;
              if (prev.round.lockedIn.indexOf(event.playerId) >= 0) return prev;
              return {
                ...prev,
                round: { ...prev.round, lockedIn: prev.round.lockedIn.concat([event.playerId]) },
              };
            });
          }
          if (event.type === "REACTION_BURST") {
            emitQuiz("reaction", event);
            setReactions(function (prev) {
              return prev.concat([event.emoji]).slice(-30);
            });
          }
          if (event.type === "ERROR") setError(event.message);
        },
        setStatus,
        hello,
      );
      setSock(box.handle);
      return function () {
        if (box.handle) box.handle.close();
      };
    },
    [roomCode],
  );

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
      function onKey(e: KeyboardEvent) {
        if (!sock) return;
        if (e.key === " " || e.code === "Space") {
          e.preventDefault();
          sock.send({
            type: "HOST_ACTION",
            action: view && view.phase === "PAUSED" ? "RESUME" : "PAUSE",
          });
        }
        if (e.key === "n" || e.key === "N") sock.send({ type: "HOST_ACTION", action: "SKIP_ROUND" });
        if (e.key === "s" || e.key === "S") sock.send({ type: "HOST_ACTION", action: "START" });
        if (e.key === "e" || e.key === "E") sock.send({ type: "HOST_ACTION", action: "END_GAME" });
      }
      window.addEventListener("keydown", onKey);
      return function () {
        window.removeEventListener("keydown", onKey);
      };
    },
    [sock, view],
  );

  const joinUrl = origin ? origin + "/j/" + roomCode : "";
  const hostUrl = origin && view && view.hostKey ? origin + "/h/" + roomCode + "?k=" + view.hostKey : "";
  const remaining =
    view && view.phase === "PAUSED" && view.remainingMs != null
      ? Math.max(0, Math.ceil(view.remainingMs / 1000))
      : view && view.phaseEndsAt && sock
        ? Math.max(0, Math.ceil((view.phaseEndsAt - sock.clock.serverNow()) / 1000))
        : null;
  void now;

  useEffect(
    function () {
      if (!view) return;
      if (view.phase === "LOBBY") startLobbyMusic();
      else stopLobbyMusic();
      if (view.phase === "REVEAL") playSound("reveal");
      if (view.phase === "LEADERBOARD") playSound("drumroll");
      if (view.phase === "PODIUM") playSound("fanfare");
    },
    [phaseName, roundIndex, view],
  );

  useEffect(
    function () {
      if (remaining === null || phaseName !== "ANSWERING") return;
      if (lastTick.current === remaining) return;
      lastTick.current = remaining;
      if (remaining <= 5) playSound("warn");
      else if (remaining <= 10) playSound("tick");
    },
    [remaining, phaseName],
  );

  const inLobby = !view || phaseName === "LOBBY";
  const showCast = Boolean(
    view && phaseName !== "PODIUM" && phaseName !== "LEADERBOARD" && phaseName !== "REVEAL" && phaseName !== "ROUND_INTRO",
  );

  useEffect(
    function () {
      if (remaining === null) return;
      const budgetKey = phaseName + ":" + String(roundIndex);
      if (timerKey.current !== budgetKey) {
        timerKey.current = budgetKey;
        setTimerBudget(Math.max(remaining, 1));
        return;
      }
      if (remaining > timerBudget) setTimerBudget(remaining);
    },
    [remaining, phaseName, roundIndex, timerBudget],
  );

  useEffect(
    function () {
      if (!view) return;
      if (lastPhase.current === "LEADERBOARD" && phaseName !== "LEADERBOARD") {
        const ranks: Record<string, number> = {};
        sortPodium(view.players).forEach(function (p, i) {
          ranks[p.id] = i + 1;
        });
        setPrevRanks(ranks);
      }
      lastPhase.current = phaseName;
    },
    [phaseName, view],
  );

  if (error && !view) {
    return (
      <main className="tv">
        <StageBackground />
        <h1>TV</h1>
        <p className="prompt">{error}</p>
      </main>
    );
  }

  return (
    <main className={inLobby ? "tv tv-lobby" : "tv tv-game"} data-testid="tv-room">
      <StageBackground />
      {status !== "open" ? <div className="banner">A religar…</div> : null}
      {view && view.phase === "PAUSED" ? <div className="banner">Pausa</div> : null}
      <div className="tv-bar">
        {inLobby ? (
          <div>
            <p className="tv-kicker">Sala</p>
            <p className="tv-code" data-testid="room-code">
              {roomCode}
            </p>
          </div>
        ) : view && view.round && phaseName !== "ROUND_INTRO" ? (
          <RoundHeader index={view.round.index} total={view.round.total} type={view.round.type} variant="tv" />
        ) : (
          <div />
        )}
        <div className="tv-tools">
          {remaining !== null && phaseName === "ANSWERING" ? (
            <TimerRing remaining={remaining} total={timerBudget} />
          ) : null}
          <button
            className="btn btn-secondary tv-quiet"
            data-testid="tv-mute"
            onClick={function () {
              unlockAudio();
              const next = !isMuted();
              setMuted(next);
              setMutedState(next);
              if (!next && view && view.phase === "LOBBY") startLobbyMusic();
            }}
          >
            {muted ? "Som desligado" : "Som ligado"}
          </button>
          <button
            className="btn btn-secondary tv-quiet"
            data-testid="tv-reissue"
            onClick={function () {
              if (sock) sock.send({ type: "REQUEST_HOST_REISSUE" });
            }}
          >
            Novo QR do anfitrião
          </button>
          {inLobby ? null : (
            <p className="tv-code-badge" data-testid="room-code">
              {roomCode}
            </p>
          )}
        </div>
      </div>

      <div className="tv-stage">
        {inLobby ? (
          <div className="tv-lobby-main">
            <div className="tv-qr-row">
              {joinUrl ? <Qr value={joinUrl} label="Jogadores" glow /> : null}
              {view && view.hostQrVisible && hostUrl ? <Qr value={hostUrl} label="Anfitrião (uma vez)" /> : null}
            </div>
            <div className="tv-lobby-copy">
              <h2>À espera do anfitrião</h2>
              <p className="tv-join">{joinUrl ? "Entra em " + joinUrl.replace(/^https?:\/\//, "") : "A preparar o código…"}</p>
              {view ? (
                <p className="tv-version" data-testid="tv-version">
                  web {process.env.NEXT_PUBLIC_COMMIT_SHA || "desconhecido"} · servidor {view.serverCommit || "desconhecido"}
                </p>
              ) : null}
            </div>
          </div>
        ) : null}

        {view && view.hostQrVisible && hostUrl && phaseName !== "LOBBY" ? (
          <Qr value={hostUrl} label="Anfitrião (uma vez)" />
        ) : null}

        {view && view.round && phaseName === "ROUND_INTRO" ? (
          <NextUpSplash
            index={view.round.index}
            total={view.round.total}
            type={view.round.type}
            remaining={remaining}
            budget={timerBudget}
            variant="tv"
          />
        ) : null}

        {view && view.round && phaseName !== "LOBBY" && phaseName !== "PODIUM" && phaseName !== "LEADERBOARD" && phaseName !== "ROUND_INTRO" ? (
          <div className="tv-challenge">
            {view.round.tv && phaseName === "ANSWERING" ? (
              <TvChallenge
                payload={view.round.tv}
                goAt={view.round.goAt}
                visibleUntil={view.round.visibleUntil}
                playbackEndsAt={view.round.playbackEndsAt}
                serverNow={sock ? sock.clock.serverNow() : now}
                phase={phaseName}
                roundIndex={view.round.index}
              />
            ) : null}
            {phaseName === "REVEAL" ? <TvReveal round={view.round} players={view.players} /> : null}
          </div>
        ) : null}

        {view && phaseName === "LEADERBOARD" ? (
          <div>
            <h2>Classificação</h2>
            <Leaderboard players={view.players} previousRanks={prevRanks} />
          </div>
        ) : null}
        {view && phaseName === "PODIUM" ? <PodiumStage players={view.players} /> : null}

        {showCast ? (
          <div className="tv-cast">
            {view && view.players.length === 0 ? <p className="tv-empty">À espera dos jogadores</p> : null}
            {(view ? view.players : []).map(function (p) {
              const locked = Boolean(view && view.round && view.round.lockedIn.indexOf(p.id) >= 0);
              return (
                <div key={p.id} className={"tv-player" + (locked ? " locked" : "") + (p.connected ? "" : " off")}>
                  <Mascot avatarId={p.avatarId} size={92} locked={locked} dim={!p.connected} title={p.nickname} />
                  <div className="who">{p.nickname || "…"}</div>
                  <div className="score num">{p.score}</div>
                </div>
              );
            })}
          </div>
        ) : null}
      </div>
      <div className="reaction-layer">
        {reactions.map(function (emoji, i) {
          return (
            <span key={i} className="reaction-float" style={{ right: (i % 5) * 36 }}>
              {emoji}
            </span>
          );
        })}
      </div>
    </main>
  );
}
