"use client";

import { type HostView, type ServerEvent } from "@quiz/protocol";
import { CharacterPicker } from "@/components/CharacterPicker";
import { StageBackground } from "@/components/StageBackground";
import { makeAvatar, type MascotAccessory, type MascotColor } from "@/lib/mascot";
import { isMuted, setMuted, unlockAudio } from "@/lib/sound";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { PhoneInput } from "@/components/PhoneInput";
import { phoneResultLine } from "@/lib/results";
import { readStore, storageKey, writeStore } from "@/lib/party";
import { connectRoom, type SocketHandle } from "@/lib/socket";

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
  const avatarId = makeAvatar(color, accessory);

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

  return (
    <main className="page phone stack" data-testid="host-page">
      <StageBackground />
      <h1>Anfitrião · {roomCode}</h1>
      <button
        className="btn btn-secondary"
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
        <div className="stack">
          <p>
            Fase: {view.phase} · Jogadores: {view.players.length}
          </p>
          {view.phase === "LOBBY" ? (
            <div className="stack">
              <button
                className="btn"
                data-testid="host-plays"
                onClick={function () {
                  if (sock) sock.send({ type: "SET_HOST_PLAYS", hostPlays: !view.hostPlays });
                }}
              >
                {view.hostPlays ? "Só controlar" : "Também jogo"}
              </button>
              {view.hostPlays ? (
                <div className="stack">
                  <input className="input" value={nickname} onChange={(e) => setNickname(e.target.value)} />
                  <CharacterPicker color={color} accessory={accessory} onColor={setColor} onAccessory={setAccessory} />
                  <button
                    className="btn"
                    onClick={function () {
                      if (sock) sock.send({ type: "SET_PROFILE", nickname: nickname, avatarId: avatarId });
                    }}
                  >
                    Guardar perfil
                  </button>
                </div>
              ) : null}
              <button className="btn qr-btn" data-testid="host-start" onClick={() => act("START")}>
                Começar
              </button>
            </div>
          ) : null}
          <div className="row">
            <button className="btn" data-testid="host-pause" onClick={() => act(view.phase === "PAUSED" ? "RESUME" : "PAUSE")}>
              {view.phase === "PAUSED" ? "Retomar" : "Pausa"}
            </button>
            <button className="btn" data-testid="host-skip" onClick={() => act("SKIP_ROUND")}>
              Saltar
            </button>
            <button className="btn" data-testid="host-next" onClick={() => act("NEXT")}>
              Seguinte
            </button>
            <button className="btn btn-secondary" data-testid="host-end" onClick={() => act("END_GAME")}>
              Terminar
            </button>
            <button className="btn" data-testid="host-again" onClick={() => act("PLAY_AGAIN")}>
              Jogar outra vez
            </button>
          </div>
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
          {view.hostPlays && view.phase === "ANSWERING" && view.round && view.round.phone && !view.submitted ? (
            <PhoneInput
              spec={view.round.phone}
              disabled={false}
              playbackEndsAt={view.round.playbackEndsAt}
              goAt={view.round.goAt}
              serverNow={function () {
                return sock ? sock.clock.serverNow() : Date.now();
              }}
              draftKey={view.round ? "quiz:draft:" + roomCode + ":" + view.round.index : undefined}
              onSubmit={function (payload) {
                if (sock) sock.send({ type: "SUBMIT_ANSWER", payload: payload });
              }}
            />
          ) : null}
          <ul>
            {view.players.map(function (p) {
              return (
                <li key={p.id}>
                  {p.nickname} ({p.score}){" "}
                  <button className="btn btn-secondary" data-testid={"kick-" + p.id} onClick={() => act("KICK", p.id)}>
                    Expulsar
                  </button>
                </li>
              );
            })}
          </ul>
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
