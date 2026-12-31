"use client";

import { type HostView, type ServerEvent } from "@quiz/protocol";
import { CharacterPicker } from "@/components/CharacterPicker";
import { StageBackground } from "@/components/StageBackground";
import { makeAvatar, type MascotAccessory, type MascotColor } from "@/lib/mascot";
import { isMuted, setMuted, unlockAudio } from "@/lib/sound";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { NextUpSplash } from "@/components/NextUpSplash";
import { PhoneInput } from "@/components/PhoneInput";
import { RoundHeader } from "@/components/RoundHeader";
import { phoneResultLine } from "@/lib/results";
import { draftStorageKey } from "@/lib/drafts";
import { readStore, storageKey, writeStore } from "@/lib/party";
import { connectRoom, type SocketHandle } from "@/lib/socket";

function HostActions({
  view,
  act,
}: {
  view: HostView;
  act: (action: string, targetPlayerId?: string) => void;
}) {
  return (
    <div className="host-actions">
      {view.phase === "PODIUM" ? null : (
        <>
          <button className="btn" data-testid="host-pause" onClick={() => act(view.phase === "PAUSED" ? "RESUME" : "PAUSE")}>
            {view.phase === "PAUSED" ? "Retomar" : "Pausa"}
          </button>
          <button className="btn" data-testid="host-skip" onClick={() => act("SKIP_ROUND")}>
            Saltar
          </button>
          <button className="btn" data-testid="host-next" onClick={() => act("NEXT")}>
            Seguinte
          </button>
        </>
      )}
      <button className="btn btn-secondary" data-testid="host-end" onClick={() => act("END_GAME")}>
        Terminar
      </button>
      {view.phase === "PODIUM" ? (
        <button className="btn" data-testid="host-again" onClick={() => act("PLAY_AGAIN")}>
          Jogar outra vez
        </button>
      ) : null}
    </div>
  );
}

function phaseLabel(phase: string): string {
  const map: Record<string, string> = {
    LOBBY: "Sala de espera",
    ROUND_INTRO: "Nova ronda",
    ANSWERING: "A responder",
    REVEAL: "Resposta",
    LEADERBOARD: "Classificação",
    PODIUM: "Pódio",
    PAUSED: "Pausa",
  };
  return map[phase] || phase;
}

function HostInner() {
  const params = useParams<{ roomCode: string }>();
  const search = useSearchParams();
  const roomCode = String(params.roomCode || "").toUpperCase();
  const [view, setView] = useState<HostView | null>(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("A ligar…");
  const [sock, setSock] = useState<SocketHandle | null>(null);
  const [nickname, setNickname] = useState("Anfitrião");
  const [color, setColor] = useState<MascotColor>("sunshine");
  const [accessory, setAccessory] = useState<MascotAccessory>("crown");
  const [muted, setMutedState] = useState(false);
  const [now, setNow] = useState(Date.now());
  const avatarId = makeAvatar(color, accessory);
  void now;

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
      const fromUrl = search.get("k");
      if (fromUrl) writeStore(storageKey("host", roomCode), fromUrl);
      const hostKey = fromUrl || readStore(storageKey("host", roomCode));
      const sessionToken = readStore(storageKey("host-session", roomCode)) || readStore(storageKey("session", roomCode));
      if (!hostKey) {
        setError("Falta a chave do anfitrião. Lê o QR da TV.");
        return;
      }
      const box: { handle?: SocketHandle } = {};
      const hello = function () {
        if (box.handle) {
          box.handle.send({
            type: "HELLO",
            role: "host",
            roomCode: roomCode,
            hostKey: hostKey,
            sessionToken: sessionToken || undefined,
          });
        }
      };
      box.handle = connectRoom(
        roomCode,
        function (event: ServerEvent) {
          if (event.type === "WELCOME" && event.sessionToken) {
            writeStore(storageKey("host-session", roomCode), event.sessionToken);
            if (event.roles && event.roles.indexOf("player") >= 0) {
              writeStore(storageKey("session", roomCode), event.sessionToken);
            }
          }
          if (event.type === "STATE") setView(event.view as HostView);
          if (event.type === "ERROR") setError(event.message);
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
    [roomCode, search],
  );

  function act(action: string, targetPlayerId?: string) {
    if (sock) sock.send({ type: "HOST_ACTION", action: action, targetPlayerId: targetPlayerId });
  }

  const answering = Boolean(
    view && view.hostPlays && view.phase === "ANSWERING" && view.round && view.round.phone && !view.submitted,
  );
  const showHostThumb = Boolean(view && view.phase !== "LOBBY" && !answering);

  return (
    <main className={"page phone host" + (showHostThumb ? " host-game" : "")} data-testid="host-page">
      <StageBackground />
      <p className="phone-kicker">Comando da sala</p>
      {view && view.phase !== "LOBBY" ? (
        <div className="host-title-row">
          <h1>Anfitrião</h1>
          <p className="phone-code-badge">{roomCode}</p>
        </div>
      ) : (
        <h1>Anfitrião · {roomCode}</h1>
      )}
      <button
        className="btn btn-secondary"
        style={{ marginBottom: 10 }}
        data-testid="host-mute"
        onClick={function () {
          unlockAudio();
          const next = !isMuted();
          setMuted(next);
          setMutedState(next);
        }}
      >
        {muted ? "Som desligado" : "Som ligado"}
      </button>
      {status ? <div className="banner">{status}</div> : null}
      {error ? <div className="banner">{error}</div> : null}
      {view ? (
        <div>
          {view.round && view.phase !== "LOBBY" && view.phase !== "PODIUM" && view.phase !== "ROUND_INTRO" ? (
            <RoundHeader index={view.round.index} total={view.round.total} type={view.round.type} variant="phone" />
          ) : view.phase === "ROUND_INTRO" ? null : (
            <p className="phone-kicker">
              {phaseLabel(view.phase)} · {view.players.length} jogadores
            </p>
          )}
          {view.phase === "ROUND_INTRO" && view.round ? (
            <NextUpSplash
              index={view.round.index}
              total={view.round.total}
              type={view.round.type}
              remaining={
                view.phaseEndsAt && sock
                  ? Math.max(0, Math.ceil((view.phaseEndsAt - sock.clock.serverNow()) / 1000))
                  : null
              }
              budget={5}
              variant="phone"
            />
          ) : null}
          {view.phase === "LOBBY" ? (
            <div>
              <button
                className="btn btn-secondary"
                data-testid="host-plays"
                style={{ width: "100%", marginBottom: 10 }}
                onClick={function () {
                  if (sock) sock.send({ type: "SET_HOST_PLAYS", hostPlays: !view.hostPlays });
                }}
              >
                {view.hostPlays ? "Só controlar" : "Também jogo"}
              </button>
              {view.hostPlays ? (
                <div>
                  <input className="input" value={nickname} onChange={(e) => setNickname(e.target.value)} />
                  <div style={{ height: 12 }} />
                  <CharacterPicker color={color} accessory={accessory} onColor={setColor} onAccessory={setAccessory} />
                  <button
                    className="btn"
                    style={{ width: "100%", margin: "12px 0" }}
                    onClick={function () {
                      if (sock) sock.send({ type: "SET_PROFILE", nickname: nickname, avatarId: avatarId });
                    }}
                  >
                    Guardar perfil
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}
          {view.phase === "LOBBY" || !answering ? null : (
            <HostActions view={view} act={act} />
          )}
          {view.hostPlays && view.phase === "REVEAL" && view.round && view.you ? (
            <p data-testid="phone-result">
              {phoneResultLine(
                view.round.type,
                (view.round.deltas || []).filter(function (d) {
                  return d.playerId === view.you!.id;
                })[0],
                view.ownPayload,
              )}
            </p>
          ) : null}
          {answering && view.round && view.round.phone ? (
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
          <div style={{ marginTop: 12 }}>
            {view.players.map(function (p) {
              return (
                <div key={p.id} className="host-player">
                  <span>
                    {p.nickname} · <span className="num">{p.score}</span>
                  </span>
                  <button className="btn btn-secondary" data-testid={"kick-" + p.id} onClick={() => act("KICK", p.id)}>
                    Expulsar
                  </button>
                </div>
              );
            })}
          </div>
          {view.phase === "LOBBY" ? (
            <div className="thumb-bar">
              <button className="btn qr-btn" data-testid="host-start" onClick={() => act("START")}>
                Começar
              </button>
            </div>
          ) : null}
          {showHostThumb ? (
            <div className="thumb-bar host-thumb">
              <HostActions view={view} act={act} />
            </div>
          ) : null}
        </div>
      ) : (
        <p>A carregar…</p>
      )}
    </main>
  );
}

export default function HostPage() {
  return (
    <Suspense fallback={<main className="page">A carregar…</main>}>
      <HostInner />
    </Suspense>
  );
}
