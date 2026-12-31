import type { AvatarId, ErrorCode, HostAction, ReactionEmoji, Role } from "./types";
import { PROTOCOL_VERSION } from "./constants";

export interface Envelope {
  v: typeof PROTOCOL_VERSION;
}

export type ClientIntent =
  | (Envelope & { type: "CREATE_ROOM"; hostPlays: boolean })
  | (Envelope & {
      type: "HELLO";
      role: Role;
      roomCode: string;
      sessionToken?: string;
      hostKey?: string;
      tvKey?: string;
    })
  | (Envelope & { type: "SET_PROFILE"; nickname: string; avatarId: AvatarId })
  | (Envelope & { type: "HOST_ACTION"; action: HostAction; targetPlayerId?: string })
  | (Envelope & { type: "SUBMIT_ANSWER"; payload: unknown })
  | (Envelope & { type: "REACTION"; emoji: ReactionEmoji })
  | (Envelope & { type: "CLOCK_PING"; t0: number })
  | (Envelope & { type: "REQUEST_HOST_REISSUE" })
  | (Envelope & { type: "SET_HOST_PLAYS"; hostPlays: boolean });

export type ServerEvent =
  | {
      type: "WELCOME";
      role: Role;
      roles: Role[];
      sessionToken?: string;
      tvKey?: string;
      hostKey?: string;
      playerId?: string;
      serverNow: number;
    }
  | { type: "STATE"; view: unknown }
  | { type: "PLAYER_LOCKED_IN"; playerId: string }
  | { type: "REACTION_BURST"; playerId: string; emoji: string }
  | { type: "CLOCK_PONG"; t0: number; serverNow: number }
  | { type: "ERROR"; code: ErrorCode; message: string }
  | { type: "KICKED"; reason: string };

export function isClientIntent(value: unknown): value is ClientIntent {
  if (!value || typeof value !== "object") return false;
  const msg = value as { v?: unknown; type?: unknown };
  return msg.v === PROTOCOL_VERSION && typeof msg.type === "string";
}
