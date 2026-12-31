"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { connectRoom } from "@/lib/socket";
import { makeRoomCode, storageKey, writeStore } from "@/lib/party";
import type { ServerEvent } from "@quiz/protocol";

export default function TvCreatePage() {
  const router = useRouter();
  const [status, setStatus] = useState("Pronto");
  const started = useRef(false);

  function start() {
    if (started.current) return;
    started.current = true;
    tryCreate(0);
  }

  function tryCreate(attempt: number) {
    if (attempt > 8) {
      setStatus("Não foi possível criar a sala.");
      started.current = false;
      return;
    }
    const code = makeRoomCode();
    setStatus("A criar sala…");
    const sock = connectRoom(
      code,
      function (event: ServerEvent) {
        if (event.type === "WELCOME" && event.tvKey) {
          writeStore(storageKey("tv", code), event.tvKey);
          if (event.hostKey) writeStore(storageKey("host-preview", code), event.hostKey);
          sock.close();
          router.replace("/tv/" + code);
        }
        if (event.type === "ERROR") {
          sock.close();
          tryCreate(attempt + 1);
        }
      },
      function () {},
      function () {
        sock.send({ type: "CREATE_ROOM", hostPlays: false });
      },
    );
  }

  return (
    <main className="tv">
      <h1>Quiz de festa</h1>
      <p className="prompt">Carrega em OK no comando para ligar o ecrã.</p>
      <p>
        <button className="btn tv-ok" autoFocus data-testid="tv-start" onClick={start}>
          Ligar o ecrã
        </button>
      </p>
      <p className="muted">{status}</p>
      <p className="muted">
        Se este ecrã falhar no browser da TV, abre <a href="/tv-lite.html">/tv-lite.html</a>.
      </p>
    </main>
  );
}
