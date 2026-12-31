export function partyHost(): string {
  const fromEnv = process.env.NEXT_PUBLIC_PARTY_HOST;
  if (fromEnv && fromEnv.length > 0) return fromEnv;
  if (typeof window !== "undefined") {
    return window.location.hostname + ":8787";
  }
  return "localhost:8787";
}

export function storageKey(kind: string, roomCode: string): string {
  return "quiz:" + kind + ":" + roomCode;
}

export function readStore(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function clearStore(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

export function writeStore(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Smart TV browsers may block storage; the session still works until refresh.
  }
}

export function makeRoomCode(): string {
  const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  let out = "";
  for (let i = 0; i < 4; i++) {
    out += alphabet.charAt(Math.floor(Math.random() * alphabet.length));
  }
  return out;
}

export function emitQuiz(name: string, detail?: unknown): void {
  if (typeof window === "undefined") return;
  try {
    window.dispatchEvent(new CustomEvent("quiz:" + name, { detail: detail }));
  } catch {
    const event = document.createEvent("CustomEvent");
    event.initCustomEvent("quiz:" + name, false, false, detail);
    window.dispatchEvent(event);
  }
}
