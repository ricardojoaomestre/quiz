import { AVATAR_IDS, NICKNAME_MAX, NICKNAME_MIN, ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH } from "./constants";
import type { AvatarId } from "./types";

const ROOM_CODE_RE = new RegExp(`^[${ROOM_CODE_ALPHABET}]{${ROOM_CODE_LENGTH}}$`);

export function isRoomCode(value: string): boolean {
  return ROOM_CODE_RE.test(value);
}

export function normalizeRoomCode(value: string): string {
  return value.trim().toUpperCase();
}

export function sanitizeNickname(raw: string): string | null {
  const stripped = raw
    .normalize("NFKC")
    .replace(/<[^>]*>/g, "")
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .trim()
    .replace(/\s+/g, " ");
  if (stripped.length < NICKNAME_MIN || stripped.length > NICKNAME_MAX) return null;
  return stripped;
}

export function isAvatarId(value: unknown): value is AvatarId {
  return typeof value === "string" && (AVATAR_IDS as readonly string[]).includes(value);
}

export function nicknamesEqual(a: string, b: string): boolean {
  return a.localeCompare(b, "pt-PT", { sensitivity: "accent" }) === 0
    ? a.toLowerCase() === b.toLowerCase()
    : a.toLowerCase() === b.toLowerCase();
}
