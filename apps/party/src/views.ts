import type {
  HostView,
  PlayerPublic,
  PlayerView,
  Role,
  RoundPublic,
  TvView,
} from "@quiz/protocol";
import type { InternalPlayer, InternalRoom } from "./state.js";

export function publicPlayers(room: InternalRoom): PlayerPublic[] {
  return Object.values(room.players)
    .sort((a, b) => a.joinOrder - b.joinOrder)
    .map(toPublic);
}

export function toPublic(player: InternalPlayer): PlayerPublic {
  return {
    id: player.id,
    nickname: player.nickname,
    avatarId: player.avatarId,
    score: player.score,
    lastRoundPoints: player.lastRoundPoints,
    joinOrder: player.joinOrder,
    connected: player.connected,
    isHostPlayer: player.isHostPlayer,
  };
}

function roundPublic(room: InternalRoom, role: Role, playerId?: string): RoundPublic | null {
  if (!room.round) return null;
  const shownPhase = room.phase === "PAUSED" ? room.pausedFrom : room.phase;
  const revealPhase = shownPhase === "REVEAL" || shownPhase === "LEADERBOARD" || shownPhase === "PODIUM";
  const base: RoundPublic = {
    index: room.round.index,
    total: room.playlist.length,
    type: room.round.type,
    difficulty: room.round.difficulty,
    lockedIn: room.round.lockedIn.slice(),
  };
  if (role === "tv" || role === "host") {
    base.tv = room.round.tv;
  }
  if (role === "player" || (role === "host" && room.hostPlays)) {
    base.phone = room.round.phone;
  }
  if (room.round.type === "reaction" && room.round.goAt) base.goAt = room.round.goAt;
  if (room.round.playbackEndsAt) base.playbackEndsAt = room.round.playbackEndsAt;
  if (room.round.visibleUntil) base.visibleUntil = room.round.visibleUntil;
  if (revealPhase) {
    base.reveal = room.round.reveal;
    base.deltas = room.round.deltas;
    base.answers = Object.keys(room.round.submissions).map(function (playerId) {
      return { playerId: playerId, payload: room.round!.submissions[playerId]!.payload };
    });
  }
  if (playerId && room.round.submissions[playerId] && (room.phase === "ANSWERING" || revealPhase)) {
    // own payload is attached on player/host views, not here
  }
  return base;
}

export function tvView(room: InternalRoom, now: number, includeHostKey: boolean): TvView {
  return {
    role: "tv",
    roomCode: room.roomCode,
    phase: room.phase,
    pausedFrom: room.pausedFrom,
    phaseEndsAt: room.phaseEndsAt,
    remainingMs: room.remainingMs,
    serverNow: now,
    players: publicPlayers(room),
    hostClaimed: room.hostClaimed,
    hostPlays: room.hostPlays,
    gameIndex: room.gameIndex,
    round: roundPublic(room, "tv"),
    hostQrVisible: includeHostKey,
    hostKey: includeHostKey ? room.hostKeyPlainOnce : undefined,
    joinPath: `/j/${room.roomCode}`,
  };
}

export function playerView(room: InternalRoom, player: InternalPlayer, now: number): PlayerView {
  const view: PlayerView = {
    role: "player",
    roomCode: room.roomCode,
    phase: room.phase,
    pausedFrom: room.pausedFrom,
    phaseEndsAt: room.phaseEndsAt,
    remainingMs: room.remainingMs,
    serverNow: now,
    players: publicPlayers(room),
    hostClaimed: room.hostClaimed,
    hostPlays: room.hostPlays,
    gameIndex: room.gameIndex,
    round: roundPublic(room, "player", player.id),
    you: toPublic(player),
    submitted: Boolean(room.round?.submissions[player.id]),
  };
  const own = room.round?.submissions[player.id];
  if (own) view.ownPayload = own.payload;
  return view;
}

export function hostView(room: InternalRoom, now: number, player?: InternalPlayer): HostView {
  const roles: Role[] = player ? ["host", "player"] : ["host"];
  const view: HostView = {
    role: "host",
    roles,
    roomCode: room.roomCode,
    phase: room.phase,
    pausedFrom: room.pausedFrom,
    phaseEndsAt: room.phaseEndsAt,
    remainingMs: room.remainingMs,
    serverNow: now,
    players: publicPlayers(room),
    hostClaimed: room.hostClaimed,
    hostPlays: room.hostPlays,
    gameIndex: room.gameIndex,
    round: roundPublic(room, "host", player?.id),
  };
  if (player) {
    view.you = toPublic(player);
    view.submitted = Boolean(room.round?.submissions[player.id]);
    const own = room.round?.submissions[player.id];
    if (own) view.ownPayload = own.payload;
  }
  return view;
}
