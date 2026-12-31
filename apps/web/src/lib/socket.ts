import { PartySocket } from "partysocket";
import { PROTOCOL_VERSION, type ClientIntent, type ServerEvent } from "@quiz/protocol";
import { ClockSync } from "./clock";
import { partyHost } from "./party";

export interface SocketHandle {
  send: (intent: Omit<ClientIntent, "v"> | Record<string, unknown>) => void;
  close: () => void;
  clock: ClockSync;
}

export function connectRoom(
  roomCode: string,
  onEvent: (event: ServerEvent) => void,
  onStatus: (status: "connecting" | "open" | "reconnecting") => void,
  onOpen?: () => void,
): SocketHandle {
  const clock = new ClockSync();
  let closed = false;
  onStatus("connecting");

  const socket = new PartySocket({
    host: partyHost(),
    party: "main",
    room: roomCode,
    maxRetries: Infinity,
    minReconnectionDelay: 500,
    maxReconnectionDelay: 8000,
  });

  const pingTimeouts: number[] = [];

  function send(intent: Record<string, unknown>) {
    if (closed) return;
    const payload = Object.assign({ v: PROTOCOL_VERSION }, intent);
    socket.send(JSON.stringify(payload));
  }

  function pingBurst() {
    if (closed) return;
    for (let i = 0; i < 5; i++) {
      pingTimeouts.push(
        window.setTimeout(function () {
          send({ type: "CLOCK_PING", t0: Date.now() });
        }, i * 120),
      );
    }
  }

  socket.addEventListener("open", function () {
    onStatus("open");
    pingBurst();
    if (onOpen) onOpen();
  });
  socket.addEventListener("close", function () {
    if (!closed) onStatus("reconnecting");
  });
  socket.addEventListener("message", function (ev) {
    let data: ServerEvent;
    try {
      data = JSON.parse(String(ev.data)) as ServerEvent;
    } catch {
      return;
    }
    if (data.type === "CLOCK_PONG") {
      clock.addSample(data.t0, data.serverNow, Date.now());
    }
    if (data.type === "WELCOME") {
      clock.offset = data.serverNow - Date.now();
      pingBurst();
    }
    onEvent(data);
  });

  const pingTimer = window.setInterval(pingBurst, 20000);

  function onOnline() {
    socket.reconnect();
  }
  window.addEventListener("online", onOnline);

  return {
    send: send,
    clock: clock,
    close: function () {
      closed = true;
      window.clearInterval(pingTimer);
      for (let i = 0; i < pingTimeouts.length; i++) window.clearTimeout(pingTimeouts[i]);
      window.removeEventListener("online", onOnline);
      socket.close();
    },
  };
}
