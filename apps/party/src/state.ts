import type {
  AvatarId,
  ChallengeType,
  Difficulty,
  Phase,
  PhoneInputSpec,
  ScoreDelta,
  TvChallengePayload,
} from "@quiz/protocol";

export interface InternalPlayer {
  id: string;
  nickname: string;
  avatarId: AvatarId;
  score: number;
  connected: boolean;
  isHostPlayer: boolean;
  sessionTokenHash: string;
  joinOrder: number;
  lastRoundPoints: number;
  profileSet: boolean;
}

export interface InternalSubmission {
  playerId: string;
  payload: unknown;
  receivedAt: number;
  clientMeta?: { reactionMs?: number; falseStart?: boolean };
}

export interface InternalRound {
  index: number;
  type: ChallengeType;
  seed: string;
  difficulty: Difficulty;
  startedAt: number | null;
  endsAt: number | null;
  submissions: Record<string, InternalSubmission>;
  lockedIn: string[];
  private: unknown;
  tv: TvChallengePayload;
  phone: PhoneInputSpec;
  reveal: unknown;
  deltas: ScoreDelta[];
  introMs: number;
  answerMs: number;
  goAt?: number;
  playbackEndsAt?: number;
  visibleUntil?: number;
}

export interface InternalRoom {
  roomCode: string;
  tvKeyHash: string;
  hostKeyHash: string;
  hostSessionHash?: string;
  hostKeyPlainOnce?: string;
  hostClaimed: boolean;
  hostPlays: boolean;
  hostQrUntil: number;
  phase: Phase;
  pausedFrom: Phase | null;
  phaseEndsAt: number | null;
  remainingMs: number | null;
  pausedAt: number | null;
  players: Record<string, InternalPlayer>;
  gameIndex: number;
  round: InternalRound | null;
  playlist: ChallengeType[];
  usedTriviaIds: string[];
  createdAt: number;
  lastSocketAt: number;
  nextJoinOrder: number;
  shortGame: boolean;
}

export interface ConnSession {
  id: string;
  roles: Array<"tv" | "host" | "player">;
  playerId?: string;
  authed: boolean;
}
