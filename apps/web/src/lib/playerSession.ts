import { storageKey } from "./party";

export interface SessionStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function playerSessionKey(roomCode: string): string {
  return storageKey("session", roomCode.toUpperCase());
}

export function browserSessionStore(): SessionStore {
  return {
    getItem: function (key: string) {
      try {
        return window.localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    setItem: function (key: string, value: string) {
      try {
        window.localStorage.setItem(key, value);
      } catch {
        /* storage may be blocked */
      }
    },
    removeItem: function (key: string) {
      try {
        window.localStorage.removeItem(key);
      } catch {
        /* storage may be blocked */
      }
    },
  };
}

export function readPlayerSession(roomCode: string, store: SessionStore = browserSessionStore()): string | null {
  const token = store.getItem(playerSessionKey(roomCode));
  return token && token.length > 0 ? token : null;
}

export function writePlayerSession(roomCode: string, token: string, store: SessionStore = browserSessionStore()): void {
  if (!token) return;
  store.setItem(playerSessionKey(roomCode), token);
}

export function clearPlayerSession(roomCode: string, store: SessionStore = browserSessionStore()): void {
  store.removeItem(playerSessionKey(roomCode));
}
