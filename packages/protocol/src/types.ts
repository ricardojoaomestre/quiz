import type { AVATAR_IDS, REACTION_EMOJIS } from "./constants";

export type Role = "tv" | "host" | "player";

export type Phase =
  | "LOBBY"
  | "ROUND_INTRO"
  | "ANSWERING"
  | "REVEAL"
  | "LEADERBOARD"
  | "PODIUM"
  | "PAUSED";

export type ChallengeType =
  | "count_objects"
  | "balance_scales"
  | "speed_math"
  | "reaction"
  | "memory_sequence"
  | "odd_colour"
  | "estimate_pct"
  | "trivia";

export type AvatarId = (typeof AVATAR_IDS)[number];
export type ReactionEmoji = (typeof REACTION_EMOJIS)[number];
export type Difficulty = 1 | 2 | 3;

export type HostAction =
  | "START"
  | "PAUSE"
  | "RESUME"
  | "SKIP_ROUND"
  | "KICK"
  | "END_GAME"
  | "PLAY_AGAIN"
  | "NEXT";

export type ErrorCode =
  | "ROOM_NOT_FOUND"
  | "ROOM_FULL"
  | "ROOM_EXISTS"
  | "NICKNAME_TAKEN"
  | "INVALID_NICKNAME"
  | "INVALID_AVATAR"
  | "NOT_HOST"
  | "BAD_PHASE"
  | "ALREADY_SUBMITTED"
  | "INVALID_ANSWER"
  | "RATE_LIMITED"
  | "UNAUTHORIZED"
  | "HOST_ALREADY_CLAIMED"
  | "UNKNOWN_INTENT"
  | "DUPLICATE_TAB"
  | "PROFILE_REQUIRED"
  | "NOT_ENOUGH_PLAYERS";

export interface PlayerPublic {
  id: string;
  nickname: string;
  avatarId: AvatarId;
  score: number;
  lastRoundPoints: number;
  joinOrder: number;
  connected: boolean;
  isHostPlayer: boolean;
}

export interface ScoreDelta {
  playerId: string;
  points: number;
  accuracy: number;
  detail: string;
}

export interface RevealAnswer {
  playerId: string;
  payload: unknown;
}

export interface TvChallengePayload {
  type: ChallengeType;
  prompt: string;
  data: unknown;
}

export interface PhoneInputSpec {
  kind: "numeric" | "choice" | "sequence" | "grid" | "reaction" | "slider";
  prompt: string;
  data: unknown;
}

export interface RoundPublic {
  index: number;
  total: number;
  type: ChallengeType;
  difficulty: Difficulty;
  lockedIn: string[];
  tv?: TvChallengePayload;
  phone?: PhoneInputSpec;
  reveal?: unknown;
  deltas?: ScoreDelta[];
  answers?: RevealAnswer[];
  goAt?: number;
  playbackEndsAt?: number;
  visibleUntil?: number;
}

export interface BaseView {
  roomCode: string;
  phase: Phase;
  pausedFrom: Phase | null;
  phaseEndsAt: number | null;
  remainingMs: number | null;
  serverNow: number;
  players: PlayerPublic[];
  hostClaimed: boolean;
  hostPlays: boolean;
  gameIndex: number;
  round: RoundPublic | null;
}

export interface TvView extends BaseView {
  role: "tv";
  hostQrVisible: boolean;
  hostKey?: string;
  joinPath: string;
  /** Commit the party server was deployed from. */
  serverCommit?: string;
}

export interface PlayerView extends BaseView {
  role: "player";
  you: PlayerPublic;
  submitted: boolean;
  ownPayload?: unknown;
}

export interface HostView extends BaseView {
  role: "host";
  roles: Role[];
  you?: PlayerPublic;
  submitted?: boolean;
  ownPayload?: unknown;
}

export type RoleView = TvView | PlayerView | HostView;
