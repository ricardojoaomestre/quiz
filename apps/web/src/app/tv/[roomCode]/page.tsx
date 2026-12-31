"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { ServerEvent, TvView } from "@quiz/protocol";
import { Qr } from "@/components/Qr";
import { TvChallenge } from "@/components/TvChallenge";
import { TvReveal } from "@/components/TvReveal";
import { emitQuiz, readStore, storageKey } from "@/lib/party";
import { sortPodium } from "@/lib/podium";
import { connectRoom, type SocketHandle } from "@/lib/socket";

export default function TvRoomPage() {
  const params = useParams<{ roomCode: string }>();
  const roomCode = String(params.roomCode || "").toUpperCase();
  const [view, setView] = useState<TvView | null>(null);
  const [status, setStatus] = useState<"connecting" | "open" | "reconnecting">("connecting");
  const [error, setError] = useState("");
  const [reactions, setReactions] = useState<string[]>([]);
  const [sock, setSock] = useState<SocketHandle | null>(null);
  const [now, setNow] = useState(Date.now());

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

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const joinUrl = origin + "/j/" + roomCode;
  const hostUrl = view && view.hostKey ? origin + "/h/" + roomCode + "?k=" + view.hostKey : "";
  const remaining =
    view && view.phaseEndsAt && sock
      ? Math.max(0, Math.ceil((view.phaseEndsAt - sock.clock.serverNow()) / 1000))
      : null;
  void now;

  if (error && !view) {
    return (
      <main className="tv">
        <h1>TV</h1>
        <p className="prompt">{error}</p>
      </main>
    );
  }

  return (
    <main className={view && view.round && view.phase !== "LOBBY" && view.phase !== "PODIUM" ? "tv tv-round" : "tv"} data-testid="tv-room">
      {status !== "open" ? <div className="banner">A religar…</div> : null}
      {view && view.phase === "PAUSED" ? <div className="banner">Pausa</div> : null}
      <div className="row">
        <div>
          <div className="muted">Sala</div>
          <div className={view && view.phase === "REVEAL" ? "prompt" : "code"} data-testid="room-code">
            {roomCode}
          </div>
        </div>
        {remaining !== null ? <div className="timer">{remaining}s</div> : null}
      </div>

      {!view || view.phase === "LOBBY" ? (
        <div className="row">
          <Qr value={joinUrl} label="Jogadores" />
          {view && view.hostQrVisible && hostUrl ? <Qr value={hostUrl} label="Anfitrião (uma vez)" /> : null}
          <div>
            <h2>À espera do anfitrião</h2>
            <p className="prompt">Entra em {joinUrl.replace(/^https?:\/\//, "")}</p>
          </div>
        </div>
      ) : null}
      <p>
        <button
          className="btn btn-secondary"
          data-testid="tv-reissue"
          onClick={function () {
            if (sock) sock.send({ type: "REQUEST_HOST_REISSUE" });
          }}
        >
          Novo QR do anfitrião
        </button>
      </p>
      {view && view.hostQrVisible && hostUrl && view.phase !== "LOBBY" ? (
        <Qr value={hostUrl} label="Anfitrião (uma vez)" />
      ) : null}

      {view && view.round && view.phase !== "LOBBY" && view.phase !== "PODIUM" ? (
        <div>
          <p className="muted">
            Ronda {view.round.index + 1}/{view.round.total} · {labelType(view.round.type)}
          </p>
          {view.phase === "ROUND_INTRO" ? <h2>{labelType(view.round.type)}</h2> : null}
          {view.round.tv && (view.phase === "ANSWERING" || view.phase === "ROUND_INTRO") ? (
            <TvChallenge
              payload={view.round.tv}
              goAt={view.round.goAt}
              visibleUntil={view.round.visibleUntil}
              serverNow={sock ? sock.clock.serverNow() : now}
              phase={view.phase}
              roundIndex={view.round.index}
            />
          ) : null}
          {view.phase === "REVEAL" ? <TvReveal round={view.round} players={view.players} /> : null}
        </div>
      ) : null}

      {view && (view.phase === "LEADERBOARD" || view.phase === "PODIUM") ? (
        <ol className="podium">
          {sortPodium(view.players)
            .map(function (p) {
              return (
                <li key={p.id}>
                  {p.nickname} — {p.score}
                </li>
              );
            })}
        </ol>
      ) : null}

      <div className="tv-players">
        {(view ? view.players : []).map(function (p) {
          const locked = view && view.round && view.round.lockedIn.indexOf(p.id) >= 0;
          return (
            <div key={p.id} className={"tv-player" + (locked ? " locked" : "") + (p.connected ? "" : " off")}>
              <div>{p.avatarId}</div>
              <div>{p.nickname || "…"}</div>
              <div>{p.score}</div>
            </div>
          );
        })}
      </div>
      <div className="reaction-layer">{reactions.join(" ")}</div>
    </main>
  );
}

function labelType(type: string): string {
  const map: Record<string, string> = {
    count_objects: "Estima a quantidade",
    balance_scales: "Balanças",
    speed_math: "Contas rápidas",
    reaction: "Reflexos",
    memory_sequence: "Memória",
    odd_colour: "Cor diferente",
    estimate_pct: "Estima a percentagem",
    trivia: "Trivia",
  };
  return map[type] || type;
}
