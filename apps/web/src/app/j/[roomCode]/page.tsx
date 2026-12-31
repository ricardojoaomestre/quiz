"use client";

import { type PlayerView, type ServerEvent } from "@quiz/protocol";
import { CharacterPicker } from "@/components/CharacterPicker";
import { StageBackground } from "@/components/StageBackground";
import { makeAvatar, type MascotAccessory, type MascotColor } from "@/lib/mascot";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { FormEvent, useEffect, useRef, useState } from "react";
import { clearPlayerSession, readPlayerSession, writePlayerSession } from "@/lib/playerSession";
import { connectRoom } from "@/lib/socket";

function JoinRoomInner() {
  const params = useParams<{ roomCode: string }>();
  const search = useSearchParams();
  const roomCode = String(params.roomCode || "").toUpperCase();
  const router = useRouter();
  const [nickname, setNickname] = useState("");
  const [color, setColor] = useState<MascotColor>("cobalt");
  const [accessory, setAccessory] = useState<MascotAccessory>("none");
  const avatarId = makeAvatar(color, accessory);
  const [error, setError] = useState(
    search.get("msg") === "kicked"
      ? "Foste expulso. Podes entrar outra vez com um nome."
      : search.get("msg") === "rejoin"
        ? "A sessão anterior já não é válida. Entra outra vez."
        : "",
  );
  const [status, setStatus] = useState("");
  const [resuming, setResuming] = useState(true);
  const joining = useRef(false);
  const joinSock = useRef<ReturnType<typeof connectRoom> | null>(null);

  useEffect(
    function () {
      const token = readPlayerSession(roomCode);
      if (!token) {
        setResuming(false);
        return;
      }
      setResuming(true);
      const sock = connectRoom(
        roomCode,
        function (event: ServerEvent) {
          if (event.type === "WELCOME") {
            if (event.sessionToken) writePlayerSession(roomCode, event.sessionToken);
            router.replace("/play/" + roomCode);
          }
          if (event.type === "ERROR") {
            setError(event.message);
            if (event.code === "UNAUTHORIZED") {
              clearPlayerSession(roomCode);
              setResuming(false);
            }
          }
        },
        function (s) {
          setStatus(s === "open" ? "Ligado" : "A religar…");
        },
        function () {
          const current = readPlayerSession(roomCode) || token;
          sock.send({ type: "HELLO", role: "player", roomCode: roomCode, sessionToken: current });
        },
      );
      return function () {
        sock.close();
      };
    },
    [roomCode, router],
  );

  useEffect(function () {
    return function () {
      if (joinSock.current) joinSock.current.close();
    };
  }, []);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (joining.current || resuming) return;
    const existing = readPlayerSession(roomCode);
    if (existing) {
      setResuming(true);
      return;
    }
    joining.current = true;
    const sock = connectRoom(
      roomCode,
      function (event: ServerEvent) {
        if (event.type === "WELCOME" && event.sessionToken) {
          writePlayerSession(roomCode, event.sessionToken);
          sock.send({ type: "SET_PROFILE", nickname: nickname, avatarId: avatarId });
        }
        if (event.type === "STATE") {
          const view = event.view as PlayerView;
          if (view.you && view.you.nickname) {
            sock.close();
            router.replace("/play/" + roomCode);
          }
        }
        if (event.type === "ERROR") {
          joining.current = false;
          setError(event.message);
        }
        if (event.type === "KICKED") {
          joining.current = false;
          clearPlayerSession(roomCode);
          setError(event.reason);
        }
      },
      function () {},
      function () {
        sock.send({ type: "HELLO", role: "player", roomCode: roomCode });
      },
    );
    joinSock.current = sock;
  }

  return (
    <main className="page phone">
      <StageBackground />
      <p className="phone-kicker">Sala {roomCode}</p>
      <h1>{resuming ? "A voltar à sala…" : "Escolhe a tua personagem"}</h1>
      {status ? <p className="phone-kicker">{status}</p> : null}
      {error ? <div className="banner">{error}</div> : null}
      {resuming ? (
        <p className="phone-prompt">A retomar o teu lugar.</p>
      ) : (
      <form onSubmit={onSubmit} className="join-form">
        <input
          className="input"
          data-testid="nickname"
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          placeholder="O teu nome"
          maxLength={14}
        />
        <div style={{ height: 12 }} />
        <CharacterPicker color={color} accessory={accessory} onColor={setColor} onAccessory={setAccessory} />
        <div className="thumb-bar">
          <button className="btn qr-btn" data-testid="join-submit" type="submit">
            Entrar
          </button>
        </div>
      </form>
      )}
    </main>
  );
}

export default function JoinRoomPage() {
  return (
    <Suspense fallback={<main className="page">A carregar…</main>}>
      <JoinRoomInner />
    </Suspense>
  );
}
