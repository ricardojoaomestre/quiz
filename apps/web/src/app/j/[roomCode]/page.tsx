"use client";

import { AVATAR_IDS, type AvatarId, type PlayerView, type ServerEvent } from "@quiz/protocol";
import { useParams, useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { readStore, storageKey, writeStore } from "@/lib/party";
import { connectRoom } from "@/lib/socket";

export default function JoinRoomPage() {
  const params = useParams<{ roomCode: string }>();
  const roomCode = String(params.roomCode || "").toUpperCase();
  const router = useRouter();
  const [nickname, setNickname] = useState("");
  const [avatarId, setAvatarId] = useState<AvatarId>("raposa");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("A ligar…");

  useEffect(
    function () {
      const token = readStore(storageKey("session", roomCode));
      if (!token) return;
      const sock = connectRoom(
        roomCode,
        function (event: ServerEvent) {
          if (event.type === "WELCOME") {
            router.replace("/play/" + roomCode);
          }
          if (event.type === "ERROR") setError(event.message);
        },
        function (s) {
          setStatus(s === "open" ? "Ligado" : "A religar…");
        },
      );
      window.setTimeout(function () {
        sock.send({ type: "HELLO", role: "player", roomCode: roomCode, sessionToken: token });
      }, 250);
      return function () {
        sock.close();
      };
    },
    [roomCode, router],
  );

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const sock = connectRoom(
      roomCode,
      function (event: ServerEvent) {
        if (event.type === "WELCOME" && event.sessionToken) {
          writeStore(storageKey("session", roomCode), event.sessionToken);
          sock.send({ type: "SET_PROFILE", nickname: nickname, avatarId: avatarId });
        }
        if (event.type === "STATE") {
          const view = event.view as PlayerView;
          if (view.you && view.you.nickname) {
            sock.close();
            router.replace("/play/" + roomCode);
          }
        }
        if (event.type === "ERROR") setError(event.message);
      },
      function () {},
    );
    window.setTimeout(function () {
      sock.send({ type: "HELLO", role: "player", roomCode: roomCode });
    }, 250);
  }

  return (
    <main className="page phone stack">
      <h1>Entrar na sala {roomCode}</h1>
      <p className="muted">{status}</p>
      {error ? <div className="banner">{error}</div> : null}
      <form className="stack" onSubmit={onSubmit}>
        <input
          className="input"
          data-testid="nickname"
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          placeholder="O teu nome"
          maxLength={14}
        />
        <div className="row">
          {AVATAR_IDS.map(function (id) {
            return (
              <button
                key={id}
                type="button"
                className={"btn" + (avatarId === id ? "" : " btn-secondary")}
                data-testid={"avatar-" + id}
                onClick={function () {
                  setAvatarId(id);
                }}
              >
                {id}
              </button>
            );
          })}
        </div>
        <button className="btn" data-testid="join-submit" type="submit">
          Entrar
        </button>
      </form>
    </main>
  );
}
