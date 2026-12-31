import type { PhoneInputSpec } from "@quiz/protocol";

export type DraftKind = PhoneInputSpec["kind"];

export interface DraftStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function draftStorageKey(
  roomCode: string,
  gameIndex: number,
  roundIndex: number,
  type: string,
): string {
  return "quiz:draft:" + roomCode + ":" + gameIndex + ":" + roundIndex + ":" + type;
}

export function legacyDraftStorageKey(roomCode: string, roundIndex: number): string {
  return "quiz:draft:" + roomCode + ":" + roundIndex;
}

export function numericSubmitValue(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (!/^-?(?:\d+\.?\d*|\.\d+)$/.test(trimmed)) return null;
  const value = Number(trimmed);
  if (!Number.isFinite(value)) return null;
  return value;
}

export function parseDraft(kind: DraftKind, raw: string | null): string | string[] | null {
  if (raw == null) return null;
  try {
    if (kind === "sequence") {
      const parsed = JSON.parse(raw) as unknown;
      if (!Array.isArray(parsed)) return null;
      if (!parsed.every(function (item) {
        return typeof item === "string";
      })) {
        return null;
      }
      return parsed;
    }
    if (kind === "numeric") {
      if (typeof raw !== "string") return null;
      if (raw.trim() === "") return "";
      if (numericSubmitValue(raw) === null && !/^-?\d*\.?\d*$/.test(raw.trim())) return null;
      if (raw.trim().charAt(0) === "[" || raw.trim().charAt(0) === "{") return null;
      return raw;
    }
    if (kind === "slider") {
      const value = Number(raw);
      if (!Number.isFinite(value)) return null;
      return String(value);
    }
    return null;
  } catch {
    return null;
  }
}

export function readDraft(store: DraftStore, key: string, kind: DraftKind): string | string[] | null {
  try {
    const raw = store.getItem(key);
    const parsed = parseDraft(kind, raw);
    if (raw != null && parsed == null) store.removeItem(key);
    return parsed;
  } catch {
    try {
      store.removeItem(key);
    } catch {
      /* storage may be blocked */
    }
    return null;
  }
}

export function writeDraft(store: DraftStore, key: string, value: string): void {
  try {
    store.setItem(key, value);
  } catch {
    /* storage may be blocked */
  }
}

export function clearDraft(store: DraftStore, key: string): void {
  try {
    store.removeItem(key);
  } catch {
    /* storage may be blocked */
  }
}

export function clearLegacyDraft(store: DraftStore, roomCode: string, roundIndex: number): void {
  clearDraft(store, legacyDraftStorageKey(roomCode, roundIndex));
}

export function browserDraftStore(): DraftStore {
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
