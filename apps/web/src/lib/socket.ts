import { PartySocket } from "partysocket";
import { PROTOCOL_VERSION, type ClientIntent, type ServerEvent } from "@quiz/protocol";
import { ClockSync } from "./clock";
import { partyHost } from "./party";

export interface SocketHandle {
  send: (intent: Omit<ClientIntent, "v"> | Record<string, unknown>) => void;
  close: () => void;
  clock: ClockSync;
}

type Status = "connecting" | "open" | "reconnecting";

interface Listener {
  onEvent: (event: ServerEvent) => void;
  onStatus: (status: Status) => void;
  onOpen?: () => void;
}

interface SharedSocket {
  roomCode: string;
  socket: PartySocket;
  clock: ClockSync;
  refs: number;
  closed: boolean;
  listeners: Set<Listener>;
  pingTimeouts: number[];
  pingTimer: number;
  closeTimer: number | null;
  onOnline: () => void;
  onWake: () => void;
}

const sharedByRoom = new Map<string, SharedSocket>();
const CLOSE_GRACE_MS = 1000;

function sendOn(shared: SharedSocket, intent: Record<string, unknown>) {
  if (shared.closed) return;
  const payload = Object.assign({ v: PROTOCOL_VERSION }, intent);
  shared.socket.send(JSON.stringify(payload));
}

function pingBurst(shared: SharedSocket) {
  if (shared.closed) return;
  for (let i = 0; i < shared.pingTimeouts.length; i++) {
    window.clearTimeout(shared.pingTimeouts[i]);
  }
  shared.pingTimeouts = [];
  for (let i = 0; i < 5; i++) {
    shared.pingTimeouts.push(
      window.setTimeout(function () {
        sendOn(shared, { type: "CLOCK_PING", t0: Date.now() });
      }, i * 120),
    );
  }
}

function destroy(shared: SharedSocket) {
  if (shared.closed) return;
  shared.closed = true;
  window.clearInterval(shared.pingTimer);
  for (let i = 0; i < shared.pingTimeouts.length; i++) window.clearTimeout(shared.pingTimeouts[i]);
  window.removeEventListener("online", shared.onOnline);
  window.removeEventListener("pageshow", shared.onWake);
  document.removeEventListener("visibilitychange", shared.onWake);
  shared.socket.close();
  if (sharedByRoom.get(shared.roomCode) === shared) sharedByRoom.delete(shared.roomCode);
}

function createShared(roomCode: string): SharedSocket {
  const clock = new ClockSync();
  const socket = new PartySocket({
    host: partyHost(),
    party: "main",
    room: roomCode,
    maxRetries: Infinity,
    minReconnectionDelay: 500,
    maxReconnectionDelay: 8000,
  });

  const shared: SharedSocket = {
    roomCode: roomCode,
    socket: socket,
    clock: clock,
    refs: 0,
    closed: false,
    listeners: new Set(),
    pingTimeouts: [],
    pingTimer: 0,
    closeTimer: null,
    onOnline: function () {},
    onWake: function () {},
  };

  shared.onOnline = function () {
    if (shared.closed) return;
    if (socket.readyState === socket.OPEN) return;
    socket.reconnect();
  };
  shared.onWake = function () {
    if (shared.closed) return;
    if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
    if (socket.readyState !== socket.OPEN) {
      socket.reconnect();
      return;
    }
    shared.listeners.forEach(function (listener) {
      if (listener.onOpen) listener.onOpen();
    });
  };
  window.addEventListener("online", shared.onOnline);
  window.addEventListener("pageshow", shared.onWake);
  document.addEventListener("visibilitychange", shared.onWake);

  socket.addEventListener("open", function () {
    shared.listeners.forEach(function (listener) {
      listener.onStatus("open");
      if (listener.onOpen) listener.onOpen();
    });
  });
  socket.addEventListener("close", function () {
    if (shared.closed) return;
    shared.listeners.forEach(function (listener) {
      listener.onStatus("reconnecting");
    });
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
      pingBurst(shared);
    }
    shared.listeners.forEach(function (listener) {
      listener.onEvent(data);
    });
  });

  shared.pingTimer = window.setInterval(function () {
    pingBurst(shared);
  }, 20000);

  return shared;
}

export function connectRoom(
  roomCode: string,
  onEvent: (event: ServerEvent) => void,
  onStatus: (status: Status) => void,
  onOpen?: () => void,
): SocketHandle {
  const code = String(roomCode || "").toUpperCase();
  onStatus("connecting");
  if (!code) {
    return {
      send: function () {},
      close: function () {},
      clock: new ClockSync(),
    };
  }

  let shared = sharedByRoom.get(code);
  if (!shared || shared.closed) {
    shared = createShared(code);
    sharedByRoom.set(code, shared);
  } else if (shared.closeTimer !== null) {
    window.clearTimeout(shared.closeTimer);
    shared.closeTimer = null;
  }

  const listener: Listener = { onEvent: onEvent, onStatus: onStatus, onOpen: onOpen };
  shared.listeners.add(listener);
  shared.refs += 1;

  const handleShared = shared;
  if (handleShared.socket.readyState === handleShared.socket.OPEN) {
    window.setTimeout(function () {
      if (!handleShared.listeners.has(listener) || handleShared.closed) return;
      onStatus("open");
      if (onOpen) onOpen();
    }, 0);
  }
  return {
    send: function (intent) {
      sendOn(handleShared, intent as Record<string, unknown>);
    },
    clock: handleShared.clock,
    close: function () {
      if (!handleShared.listeners.has(listener)) return;
      handleShared.listeners.delete(listener);
      handleShared.refs -= 1;
      if (handleShared.refs > 0 || handleShared.closed) return;
      if (handleShared.closeTimer !== null) window.clearTimeout(handleShared.closeTimer);
      handleShared.closeTimer = window.setTimeout(function () {
        handleShared.closeTimer = null;
        if (handleShared.refs <= 0) destroy(handleShared);
      }, CLOSE_GRACE_MS);
    },
  };
}
