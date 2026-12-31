import {
  buildPlaylist,
  createRng,
  difficultyForRound,
  getModule,
  isValidateError,
  reactionReceiveOk,
} from "@quiz/challenges";
import {
  AVATAR_IDS,
  DEFAULT_ROUND_COUNT,
  ERROR_MESSAGES_PT,
  HOST_QR_VISIBLE_MS,
  CLOCK_PING_RATE_LIMIT,
  INTENT_RATE_LIMIT,
  MAX_PLAYERS,
  REACTION_EMOJIS,
  REACTION_RATE_LIMIT,
  ROOM_IDLE_TTL_MS,
  TIMERS_MS,
  isAvatarId,
  isClientIntent,
  sanitizeNickname,
  type AvatarId,
  type ClientIntent,
  type ErrorCode,
  type HostAction,
  type ServerEvent,
} from "@quiz/protocol";
import { triviaById } from "@quiz/trivia";
import { buildTrivia } from "@quiz/challenges";
import { randomId, randomToken, sha256Hex, timingSafeEqual } from "./crypto.js";
import { SlidingWindow } from "./rate-limit.js";
import type { ConnSession, InternalPlayer, InternalRoom } from "./state.js";
import { hostView, playerView, tvView } from "./views.js";

export interface RoomOptions {
  now?: () => number;
  shortGame?: boolean;
  commit?: string;
}

export interface HandleResult {
  events: Array<{ to: string | "all"; event: ServerEvent }>;
  alarmAt: number | null;
  snapshot: boolean;
  close?: string[];
  keepAlarm?: boolean;
}

const emptyResult = (): HandleResult => ({ events: [], alarmAt: null, snapshot: false });

export class Room {
  room: InternalRoom | null = null;
  sessions = new Map<string, ConnSession>();
  private limits = new SlidingWindow();
  private now: () => number;
  shortGame: boolean;
  private commit?: string;

  constructor(
    readonly roomCode: string,
    options: RoomOptions = {},
  ) {
    this.now = options.now ?? (() => Date.now());
    this.shortGame = Boolean(options.shortGame);
    this.commit = options.commit || undefined;
  }

  restore(snapshot: InternalRoom) {
    this.room = snapshot;
    this.room.hostKeyPlainOnce = undefined;
    if (this.room.pausedAt === undefined) this.room.pausedAt = null;
    for (const player of Object.values(this.room.players)) {
      player.connected = false;
    }
  }

  restoreAlarmAt(): number | null {
    return this.currentAlarmAt();
  }

  private currentAlarmAt(): number | null {
    if (!this.room) return null;
    if (this.room.phase === "PAUSED") return this.now() + 60_000;
    if (this.room.phaseEndsAt) return this.room.phaseEndsAt;
    return null;
  }

  snapshot(): InternalRoom | null {
    if (!this.room) return null;
    const copy = structuredClone(this.room);
    copy.hostKeyPlainOnce = undefined;
    return copy;
  }

  connect(connId: string) {
    this.sessions.set(connId, { id: connId, roles: [], authed: false });
    if (this.room) this.room.lastSocketAt = this.now();
  }

  disconnect(connId: string): HandleResult {
    const session = this.sessions.get(connId);
    this.sessions.delete(connId);
    const result = emptyResult();
    if (!this.room || !session) return result;
    this.room.lastSocketAt = this.now();
    if (session.playerId && this.room.players[session.playerId]) {
      const still = [...this.sessions.values()].some((s) => s.playerId === session.playerId);
      if (!still) this.room.players[session.playerId]!.connected = false;
    }
    result.events.push(...this.stateEvents());
    result.snapshot = true;
    return result;
  }

  private chain: Promise<unknown> = Promise.resolve();

  async handle(connId: string, raw: unknown): Promise<HandleResult> {
    const run = this.chain.then(() => this.handleNow(connId, raw));
    this.chain = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  private async handleNow(connId: string, raw: unknown): Promise<HandleResult> {
    const now = this.now();
    if (!isClientIntent(raw)) return this.error(connId, "UNKNOWN_INTENT");
    const intent = raw as ClientIntent;
    if (intent.type === "CLOCK_PING") {
      if (!this.limits.allow(`c:${connId}`, CLOCK_PING_RATE_LIMIT, 1000, now)) {
        return this.error(connId, "RATE_LIMITED");
      }
    } else if (!this.limits.allow(`i:${connId}`, INTENT_RATE_LIMIT, 1000, now)) {
      return this.error(connId, "RATE_LIMITED");
    }
    try {
      switch (intent.type) {
        case "CREATE_ROOM":
          return await this.createRoom(connId, intent.hostPlays);
        case "HELLO":
          return await this.hello(connId, intent);
        case "SET_PROFILE":
          return this.setProfile(connId, intent.nickname, intent.avatarId);
        case "HOST_ACTION":
          return this.hostAction(connId, intent.action, intent.targetPlayerId);
        case "SUBMIT_ANSWER":
          return this.submit(connId, intent.payload);
        case "REACTION":
          return this.reaction(connId, intent.emoji);
        case "CLOCK_PING":
          return {
            events: [{ to: connId, event: { type: "CLOCK_PONG", t0: intent.t0, serverNow: now } }],
            alarmAt: null,
            snapshot: false,
            keepAlarm: true,
          };
        case "REQUEST_HOST_REISSUE":
          return await this.reissue(connId);
        case "SET_HOST_PLAYS":
          return await this.setHostPlays(connId, intent.hostPlays);
        default:
          return this.error(connId, "UNKNOWN_INTENT");
      }
    } catch (err) {
      console.log(JSON.stringify({ roomCode: this.roomCode, intent: intent.type, err: String(err) }));
      return this.error(connId, "UNKNOWN_INTENT");
    }
  }

  onAlarm(): HandleResult {
    const result = emptyResult();
    if (!this.room) return result;
    const now = this.now();
    if (this.sessions.size === 0 && now - this.room.lastSocketAt > ROOM_IDLE_TTL_MS) {
      this.room = null;
      result.snapshot = true;
      return result;
    }
    if (this.room.phase === "PAUSED") {
      result.alarmAt = now + 60_000;
      return result;
    }
    if (this.room.phaseEndsAt && now + 25 < this.room.phaseEndsAt) {
      result.alarmAt = this.room.phaseEndsAt;
      return result;
    }
    this.advanceByTimer();
    result.events.push(...this.stateEvents());
    result.alarmAt = this.room?.phaseEndsAt ?? (this.sessions.size === 0 ? now + ROOM_IDLE_TTL_MS : null);
    result.snapshot = true;
    return result;
  }

  private async createRoom(connId: string, hostPlays: boolean): Promise<HandleResult> {
    if (this.room) return this.error(connId, "ROOM_EXISTS");
    const now = this.now();
    const tvKey = randomToken();
    const hostKey = randomToken();
    this.room = {
      roomCode: this.roomCode,
      tvKeyHash: await sha256Hex(tvKey),
      hostKeyHash: await sha256Hex(hostKey),
      hostKeyPlainOnce: hostKey,
      hostClaimed: false,
      hostPlays,
      hostQrUntil: now + HOST_QR_VISIBLE_MS,
      phase: "LOBBY",
      pausedFrom: null,
      phaseEndsAt: null,
      remainingMs: null,
      pausedAt: null,
      players: {},
      gameIndex: 0,
      round: null,
      playlist: [],
      usedTriviaIds: [],
      createdAt: now,
      lastSocketAt: now,
      nextJoinOrder: 0,
      shortGame: this.shortGame,
    };
    const session = this.sessions.get(connId);
    if (session) {
      session.roles = ["tv"];
      session.authed = true;
    }
    return {
      events: [
        {
          to: connId,
          event: { type: "WELCOME", role: "tv", roles: ["tv"], tvKey, hostKey, serverNow: now },
        },
        ...this.stateEvents(),
      ],
      alarmAt: null,
      snapshot: true,
    };
  }

  private async hello(connId: string, intent: Extract<ClientIntent, { type: "HELLO" }>): Promise<HandleResult> {
    if (!this.room) return this.error(connId, "ROOM_NOT_FOUND");
    const now = this.now();
    if (intent.role === "tv") {
      if (!intent.tvKey || !timingSafeEqual(await sha256Hex(intent.tvKey), this.room.tvKeyHash)) {
        return this.error(connId, "UNAUTHORIZED");
      }
      this.kickDuplicate("tv", connId);
      const session = this.sessions.get(connId)!;
      session.roles = ["tv"];
      session.authed = true;
      return {
        events: [
          { to: connId, event: { type: "WELCOME", role: "tv", roles: ["tv"], serverNow: now } },
          ...this.stateEvents(),
        ],
        alarmAt: this.currentAlarmAt(),
        snapshot: false,
      };
    }
    if (intent.role === "host") {
      if (!intent.hostKey || !timingSafeEqual(await sha256Hex(intent.hostKey), this.room.hostKeyHash)) {
        return this.error(connId, "UNAUTHORIZED");
      }
      const liveHost = [...this.sessions.values()].find((s) => s.roles.includes("host") && s.id !== connId);
      const sameHostSession =
        Boolean(intent.sessionToken) &&
        Boolean(this.room.hostSessionHash) &&
        timingSafeEqual(await sha256Hex(intent.sessionToken!), this.room.hostSessionHash!);
      if (this.room.hostClaimed && liveHost && !sameHostSession) {
        return this.error(connId, "HOST_ALREADY_CLAIMED");
      }
      this.room.hostClaimed = true;
      this.room.hostKeyPlainOnce = undefined;
      if (liveHost && sameHostSession) {
        liveHost.roles = liveHost.roles.filter((r) => r !== "host");
        liveHost.authed = liveHost.roles.length > 0;
      } else {
        this.kickDuplicate("host", connId);
      }
      const session = this.sessions.get(connId)!;
      session.roles = ["host"];
      session.authed = true;
      let player: InternalPlayer | undefined;
      let sessionToken: string | undefined;
      if (intent.sessionToken) {
        player = await this.findByToken(intent.sessionToken);
        if (player) {
          player.connected = true;
          session.playerId = player.id;
          session.roles = this.room.hostPlays ? ["host", "player"] : ["host"];
        }
      }
      if (this.room.hostPlays && !player) {
        player = Object.values(this.room.players).find((p) => p.isHostPlayer);
        if (player) {
          player.connected = true;
          session.playerId = player.id;
          session.roles = ["host", "player"];
        } else {
          sessionToken = randomToken();
          player = this.addPlayer(sessionToken, true);
          session.playerId = player.id;
          session.roles = ["host", "player"];
          player.sessionTokenHash = await sha256Hex(sessionToken);
        }
      }
      const hostSessionToken =
        intent.sessionToken && sameHostSession ? intent.sessionToken : (sessionToken ?? randomToken());
      this.room.hostSessionHash = await sha256Hex(hostSessionToken);
      if (this.room.hostPlays && player) {
        player.sessionTokenHash = this.room.hostSessionHash;
        player.connected = true;
        session.playerId = player.id;
        session.roles = ["host", "player"];
      }
      return {
        events: [
          {
            to: connId,
            event: {
              type: "WELCOME",
              role: "host",
              roles: session.roles,
              sessionToken: hostSessionToken,
              playerId: player?.id,
              serverNow: now,
            },
          },
          ...(liveHost && sameHostSession
            ? [{ to: liveHost.id, event: { type: "ERROR" as const, code: "UNAUTHORIZED" as const, message: "Aberto noutro separador." } }]
            : []),
          ...this.stateEvents(),
        ],
        alarmAt: this.currentAlarmAt(),
        snapshot: true,
        close: liveHost && sameHostSession ? [liveHost.id] : undefined,
      };
    }
    // player
    let player: InternalPlayer | undefined;
    let sessionToken = intent.sessionToken;
    if (sessionToken) {
      player = await this.findByToken(sessionToken);
      if (!player) return this.error(connId, "UNAUTHORIZED");
    } else {
      if (Object.keys(this.room.players).length >= MAX_PLAYERS) return this.error(connId, "ROOM_FULL");
      sessionToken = randomToken();
      player = this.addPlayer(sessionToken, false);
      player.sessionTokenHash = await sha256Hex(sessionToken);
      if (Object.keys(this.room.players).length > MAX_PLAYERS) {
        delete this.room.players[player.id];
        return this.error(connId, "ROOM_FULL");
      }
    }
    this.kickDuplicatePlayer(player.id, connId);
    player.connected = true;
    const session = this.sessions.get(connId)!;
    session.roles = ["player"];
    session.playerId = player.id;
    session.authed = true;
    return {
      events: [
        {
          to: connId,
          event: {
            type: "WELCOME",
            role: "player",
            roles: ["player"],
            sessionToken,
            playerId: player.id,
            serverNow: now,
          },
        },
        ...this.stateEvents(),
      ],
      alarmAt: this.currentAlarmAt(),
      snapshot: true,
    };
  }

  private setProfile(connId: string, nicknameRaw: string, avatarId: AvatarId): HandleResult {
    if (!this.room) return this.error(connId, "ROOM_NOT_FOUND");
    const session = this.sessions.get(connId);
    const player = this.answeringPlayer(session);
    if (!player) return this.error(connId, "UNAUTHORIZED");
    const nickname = sanitizeNickname(nicknameRaw);
    if (!nickname) return this.error(connId, "INVALID_NICKNAME");
    if (!isAvatarId(avatarId)) return this.error(connId, "INVALID_AVATAR");
    const taken = Object.values(this.room.players).some(
      (p) => p.id !== player.id && p.profileSet && p.nickname.toLowerCase() === nickname.toLowerCase(),
    );
    if (taken) return this.error(connId, "NICKNAME_TAKEN");
    player.nickname = nickname;
    player.avatarId = avatarId;
    player.profileSet = true;
    return { events: this.stateEvents(), alarmAt: this.currentAlarmAt(), snapshot: true };
  }

  private hostAction(connId: string, action: HostAction, targetPlayerId?: string): HandleResult {
    if (!this.room) return this.error(connId, "ROOM_NOT_FOUND");
    const session = this.sessions.get(connId);
    if (!session) return this.error(connId, "UNAUTHORIZED");
    const isHost = session.roles.includes("host");
    const isTv = session.roles.includes("tv");
    const tvAllowed: HostAction[] = ["START", "PAUSE", "RESUME", "SKIP_ROUND", "END_GAME", "NEXT", "PLAY_AGAIN"];
    if (!isHost && !(isTv && tvAllowed.includes(action))) {
      if (!(isTv && action === "KICK" && !this.room.hostClaimed)) return this.error(connId, "NOT_HOST");
    }
    switch (action) {
      case "START":
        return this.startGame();
      case "PAUSE":
        return this.pause();
      case "RESUME":
        return this.resume();
      case "SKIP_ROUND":
      case "NEXT":
        return this.skipOrNext();
      case "KICK":
        return this.kick(targetPlayerId);
      case "END_GAME":
        return this.endGame();
      case "PLAY_AGAIN":
        return this.playAgain();
      default:
        return this.error(connId, "UNKNOWN_INTENT");
    }
  }

  private async setHostPlays(connId: string, hostPlays: boolean): Promise<HandleResult> {
    if (!this.room) return this.error(connId, "ROOM_NOT_FOUND");
    const session = this.sessions.get(connId);
    if (!session?.roles.includes("host")) return this.error(connId, "NOT_HOST");
    if (this.room.phase !== "LOBBY") return this.error(connId, "BAD_PHASE");
    this.room.hostPlays = hostPlays;
    if (hostPlays && !session.playerId) {
      const existing = Object.values(this.room.players).find((p) => p.isHostPlayer);
      const sessionToken = randomToken();
      const player = existing ?? this.addPlayer(sessionToken, true);
      player.connected = true;
      player.sessionTokenHash = await sha256Hex(sessionToken);
      session.playerId = player.id;
      session.roles = ["host", "player"];
      this.room.hostSessionHash = player.sessionTokenHash;
      return {
        events: [
          {
            to: connId,
            event: {
              type: "WELCOME",
              role: "host",
              roles: session.roles,
              sessionToken,
              playerId: player.id,
              serverNow: this.now(),
            },
          },
          ...this.stateEvents(),
        ],
        alarmAt: null,
        snapshot: true,
      };
    }
    if (!hostPlays && session.playerId) {
      const player = this.room.players[session.playerId];
      if (player?.isHostPlayer) delete this.room.players[session.playerId];
      session.playerId = undefined;
      session.roles = ["host"];
    }
    return { events: this.stateEvents(), alarmAt: null, snapshot: true };
  }

  private startGame(): HandleResult {
    if (!this.room || this.room.phase !== "LOBBY") return this.errorAll("BAD_PHASE");
    this.ensureHostReady();
    const ready = Object.values(this.room.players).filter((p) => p.connected && p.profileSet);
    if (ready.length < 1) return this.errorAll("NOT_ENOUGH_PLAYERS");
    const rounds = this.room.shortGame ? 3 : DEFAULT_ROUND_COUNT;
    this.room.playlist = buildPlaylist(createRng(`${this.room.roomCode}-${this.room.gameIndex}-${this.now()}`), rounds);
    this.beginRound(0);
    return this.syncAlarm();
  }

  private pause(): HandleResult {
    if (!this.room) return this.errorAll("ROOM_NOT_FOUND");
    if (this.room.phase === "PAUSED" || this.room.phase === "LOBBY" || this.room.phase === "PODIUM") {
      return this.errorAll("BAD_PHASE");
    }
    const now = this.now();
    this.room.pausedFrom = this.room.phase;
    this.room.remainingMs = this.room.phaseEndsAt ? Math.max(0, this.room.phaseEndsAt - now) : 0;
    this.room.phase = "PAUSED";
    this.room.phaseEndsAt = null;
    this.room.pausedAt = now;
    return { events: this.stateEvents(), alarmAt: now + 60_000, snapshot: true };
  }

  private resume(): HandleResult {
    if (!this.room || this.room.phase !== "PAUSED" || !this.room.pausedFrom) return this.errorAll("BAD_PHASE");
    const now = this.now();
    const pausedFor = this.room.pausedAt ? Math.max(0, now - this.room.pausedAt) : 0;
    this.room.phase = this.room.pausedFrom;
    this.room.pausedFrom = null;
    this.room.phaseEndsAt = now + (this.room.remainingMs ?? 0);
    this.room.remainingMs = null;
    this.room.pausedAt = null;
    if (this.room.round) {
      if (this.room.round.goAt) this.room.round.goAt += pausedFor;
      if (this.room.round.playbackEndsAt) this.room.round.playbackEndsAt += pausedFor;
      if (this.room.round.visibleUntil) this.room.round.visibleUntil += pausedFor;
      if (this.room.round.endsAt) this.room.round.endsAt += pausedFor;
    }
    return this.syncAlarm();
  }

  private skipOrNext(): HandleResult {
    if (!this.room) return this.errorAll("ROOM_NOT_FOUND");
    const phase = this.room.phase === "PAUSED" ? this.room.pausedFrom : this.room.phase;
    if (phase === "ROUND_INTRO" || phase === "ANSWERING") {
      if (this.room.phase === "PAUSED") this.room.phase = phase;
      this.enterReveal();
      return this.syncAlarm();
    }
    if (phase === "REVEAL") {
      this.room.phase = "LEADERBOARD";
      this.room.phaseEndsAt = this.now() + this.timer("LEADERBOARD");
      return this.syncAlarm();
    }
    if (phase === "LEADERBOARD") {
      this.afterLeaderboard();
      return this.syncAlarm();
    }
    return this.errorAll("BAD_PHASE");
  }

  private kick(targetPlayerId?: string): HandleResult {
    if (!this.room || !targetPlayerId || !this.room.players[targetPlayerId]) return this.errorAll("BAD_PHASE");
    delete this.room.players[targetPlayerId];
    const close: string[] = [];
    const events: HandleResult["events"] = [];
    for (const session of this.sessions.values()) {
      if (session.playerId === targetPlayerId) {
        events.push({ to: session.id, event: { type: "KICKED", reason: "Foste expulso da sala." } });
        close.push(session.id);
        session.playerId = undefined;
        session.roles = session.roles.filter((r) => r !== "player");
      }
    }
    events.push(...this.stateEvents());
    return { events, alarmAt: this.currentAlarmAt(), snapshot: true, close };
  }

  private endGame(): HandleResult {
    if (!this.room) return this.errorAll("ROOM_NOT_FOUND");
    this.room.phase = "PODIUM";
    this.room.phaseEndsAt = null;
    this.room.pausedFrom = null;
    return { events: this.stateEvents(), alarmAt: null, snapshot: true };
  }

  private playAgain(): HandleResult {
    if (!this.room || (this.room.phase !== "PODIUM" && this.room.phase !== "LOBBY")) return this.errorAll("BAD_PHASE");
    this.room.gameIndex += 1;
    this.room.phase = "LOBBY";
    this.room.round = null;
    this.room.playlist = [];
    this.room.phaseEndsAt = null;
    for (const player of Object.values(this.room.players)) {
      player.score = 0;
      player.lastRoundPoints = 0;
    }
    return { events: this.stateEvents(), alarmAt: null, snapshot: true };
  }

  private submit(connId: string, payload: unknown): HandleResult {
    if (!this.room || !this.room.round) return this.error(connId, "BAD_PHASE");
    if (this.room.phase !== "ANSWERING") return this.error(connId, "BAD_PHASE");
    const session = this.sessions.get(connId);
    const player = this.answeringPlayer(session);
    if (!player) return this.error(connId, "UNAUTHORIZED");
    if (!player.profileSet) return this.error(connId, "PROFILE_REQUIRED");
    if (this.room.round.submissions[player.id]) return this.error(connId, "ALREADY_SUBMITTED");
    const now = this.now();
    if (this.room.round.playbackEndsAt && now < this.room.round.playbackEndsAt) {
      return this.error(connId, "BAD_PHASE");
    }
    const mod = getModule(this.room.round.type);
    const validated = mod.validate(this.room.round.private, payload);
    if (isValidateError(validated)) return this.error(connId, "INVALID_ANSWER");
    if (this.room.round.type === "reaction") {
      const answer = validated as { reactionMs: number; falseStart: boolean };
      const goAt = this.room.round.goAt ?? now;
      if (!answer.falseStart && answer.reactionMs < 100) {
        answer.falseStart = true;
        answer.reactionMs = 0;
      }
      if (!answer.falseStart && !reactionReceiveOk(now, goAt)) {
        return this.error(connId, "INVALID_ANSWER");
      }
    }
    this.room.round.submissions[player.id] = { playerId: player.id, payload: validated, receivedAt: now };
    this.room.round.lockedIn.push(player.id);
    const events: HandleResult["events"] = [{ to: "all", event: { type: "PLAYER_LOCKED_IN", playerId: player.id } }];
    const pending = this.connectedParticipants().filter((p) => !this.room!.round!.submissions[p.id]);
    if (pending.length === 0 && this.connectedParticipants().length > 0) {
      this.enterReveal();
    }
    events.push(...this.stateEvents());
    return { events, alarmAt: this.currentAlarmAt(), snapshot: true };
  }

  private reaction(connId: string, emoji: string): HandleResult {
    if (!this.room) return this.error(connId, "ROOM_NOT_FOUND");
    const session = this.sessions.get(connId);
    const player = this.answeringPlayer(session);
    if (!player) return this.error(connId, "UNAUTHORIZED");
    if (!(REACTION_EMOJIS as readonly string[]).includes(emoji)) return this.error(connId, "INVALID_ANSWER");
    if (!this.limits.allow(`r:${player.id}`, REACTION_RATE_LIMIT, 1000, this.now())) {
      return this.error(connId, "RATE_LIMITED");
    }
    return {
      events: [{ to: "all", event: { type: "REACTION_BURST", playerId: player.id, emoji } }],
      alarmAt: this.currentAlarmAt(),
      snapshot: false,
    };
  }

  private async reissue(connId: string): Promise<HandleResult> {
    if (!this.room) return this.error(connId, "ROOM_NOT_FOUND");
    const session = this.sessions.get(connId);
    if (!session?.roles.includes("tv")) return this.error(connId, "UNAUTHORIZED");
    const hostKey = randomToken();
    this.room.hostKeyHash = await sha256Hex(hostKey);
    this.room.hostKeyPlainOnce = hostKey;
    this.room.hostClaimed = false;
    this.room.hostQrUntil = this.now() + HOST_QR_VISIBLE_MS;
    for (const other of this.sessions.values()) {
      if (other.roles.includes("host")) {
        other.roles = other.roles.filter((r) => r !== "host");
      }
    }
    return { events: this.stateEvents(), alarmAt: this.currentAlarmAt(), snapshot: true };
  }

  private beginRound(index: number) {
    if (!this.room) return;
    const type = this.room.playlist[index]!;
    const difficulty = difficultyForRound(index, this.room.playlist.length);
    const seed = randomToken() + randomToken();
    const rng = createRng(seed);
    let generated;
    if (type === "trivia") {
      const unused = this.room.usedTriviaIds;
      const pickRng = createRng(`${seed}-trivia`);
      const ids = Object.keys(
        // pick via module then record
        {},
      );
      void ids;
      generated = getModule("trivia").generate(
        { seed, difficulty, locale: "pt-PT", playerCount: Object.keys(this.room.players).length, usedTriviaIds: unused },
        pickRng,
      );
      const priv = generated.private as { id: string };
      if (!this.room.usedTriviaIds.includes(priv.id)) this.room.usedTriviaIds.push(priv.id);
      else {
        const item = triviaById(priv.id);
        if (item) generated = buildTrivia(item, pickRng);
      }
    } else {
      generated = getModule(type).generate(
        { seed, difficulty, locale: "pt-PT", playerCount: Object.keys(this.room.players).length },
        rng,
      );
    }
    const now = this.now();
    this.room.round = {
      index,
      type,
      seed,
      difficulty,
      startedAt: now,
      endsAt: null,
      submissions: {},
      lockedIn: [],
      private: generated.private,
      tv: { type, prompt: (generated.tv as { prompt: string }).prompt, data: generated.tv },
      phone: {
        kind: (generated.phone as { kind: PhoneKind }).kind,
        prompt: (generated.phone as { prompt: string }).prompt,
        data: generated.phone,
      },
      reveal: null,
      deltas: [],
      introMs: this.shortGame ? 400 : generated.introMs,
      answerMs: this.shortGame ? Math.min(generated.answerMs, 2500) : generated.answerMs,
    };
    this.room.phase = "ROUND_INTRO";
    this.room.phaseEndsAt = now + this.room.round.introMs;
    this.room.pausedFrom = null;
  }

  private enterAnswering() {
    if (!this.room?.round) return;
    const now = this.now();
    this.room.phase = "ANSWERING";
    this.room.round.startedAt = now;
    if (this.room.round.type === "reaction") {
      const waitMs = (this.room.round.private as { waitMs: number }).waitMs;
      this.room.round.goAt = now + (this.shortGame ? 400 : waitMs);
    }
    if (this.room.round.type === "memory_sequence") {
      const playbackMs = (this.room.round.private as { playbackMs: number }).playbackMs;
      this.room.round.playbackEndsAt = now + (this.shortGame ? 400 : playbackMs);
    }
    if (this.room.round.type === "count_objects") {
      const visibleMs = (this.room.round.private as { visibleMs: number }).visibleMs;
      this.room.round.visibleUntil = now + (this.shortGame ? 400 : visibleMs);
    }
    this.room.phaseEndsAt = now + this.room.round.answerMs;
    this.room.round.endsAt = this.room.phaseEndsAt;
  }

  private enterReveal() {
    if (!this.room?.round) return;
    const mod = getModule(this.room.round.type);
    const now = this.now();
    const durationMs = this.room.round.answerMs;
    const endsAt = this.room.round.endsAt ?? now;
    const deltas = Object.values(this.room.players)
      .filter((p) => p.profileSet || (this.room!.hostPlays && p.isHostPlayer))
      .map((player) => {
        const sub = this.room!.round!.submissions[player.id];
        if (!sub) {
          player.lastRoundPoints = 0;
          return { playerId: player.id, points: 0, accuracy: 0, detail: "Sem resposta" };
        }
        const remainingMs = Math.max(0, endsAt - sub.receivedAt);
        const scored = mod.score(this.room!.round!.private, sub.payload, {
          remainingMs,
          durationMs,
          receivedAt: sub.receivedAt,
        });
        player.score += scored.points;
        player.lastRoundPoints = scored.points;
        return { playerId: player.id, points: scored.points, accuracy: scored.accuracy, detail: scored.detail };
      });
    this.room.round.deltas = deltas;
    this.room.round.reveal = mod.reveal(this.room.round.private);
    this.room.phase = "REVEAL";
    this.room.phaseEndsAt = now + this.timer("REVEAL");
    this.room.pausedFrom = null;
  }

  private afterLeaderboard() {
    if (!this.room?.round) return;
    const next = this.room.round.index + 1;
    if (next >= this.room.playlist.length) {
      this.room.phase = "PODIUM";
      this.room.phaseEndsAt = null;
      return;
    }
    this.beginRound(next);
  }

  private advanceByTimer() {
    if (!this.room) return;
    switch (this.room.phase) {
      case "ROUND_INTRO":
        this.enterAnswering();
        break;
      case "ANSWERING":
        this.enterReveal();
        break;
      case "REVEAL":
        this.room.phase = "LEADERBOARD";
        this.room.phaseEndsAt = this.now() + this.timer("LEADERBOARD");
        break;
      case "LEADERBOARD":
        this.afterLeaderboard();
        break;
      default:
        break;
    }
  }

  private timer(slice: "REVEAL" | "LEADERBOARD"): number {
    if (this.shortGame) return 400;
    return TIMERS_MS[slice];
  }

  private answeringPlayer(session: ConnSession | undefined): InternalPlayer | undefined {
    if (!this.room || !session) return undefined;
    if (session.playerId && this.room.players[session.playerId]) return this.room.players[session.playerId];
    if (session.roles.includes("host") && this.room.hostPlays) {
      const hostPlayer = Object.values(this.room.players).find((p) => p.isHostPlayer);
      if (hostPlayer) {
        session.playerId = hostPlayer.id;
        if (!session.roles.includes("player")) session.roles = ["host", "player"];
        return hostPlayer;
      }
    }
    return undefined;
  }

  private connectedParticipants(): InternalPlayer[] {
    if (!this.room) return [];
    return Object.values(this.room.players).filter((p) => {
      if (!p.connected) return false;
      if (p.profileSet) return true;
      return this.room!.hostPlays && p.isHostPlayer;
    });
  }

  private ensureHostReady() {
    if (!this.room?.hostPlays) return;
    const hostPlayer = Object.values(this.room.players).find((p) => p.isHostPlayer);
    if (!hostPlayer || hostPlayer.profileSet) return;
    hostPlayer.nickname = this.uniqueNickname("Anfitrião");
    hostPlayer.profileSet = true;
  }

  private uniqueNickname(base: string): string {
    const taken = new Set(
      Object.values(this.room?.players ?? {})
        .filter((p) => p.profileSet)
        .map((p) => p.nickname.toLowerCase()),
    );
    if (!taken.has(base.toLowerCase())) return base;
    for (let i = 2; i < 30; i++) {
      const next = (base.slice(0, 12) + String(i)).slice(0, 14);
      if (!taken.has(next.toLowerCase())) return next;
    }
    return base.slice(0, 12) + "x";
  }

  private addPlayer(sessionToken: string, isHostPlayer: boolean): InternalPlayer {
    void sessionToken;
    const id = randomId();
    const player: InternalPlayer = {
      id,
      nickname: "",
      avatarId: AVATAR_IDS[this.room!.nextJoinOrder % AVATAR_IDS.length] as AvatarId,
      score: 0,
      connected: true,
      isHostPlayer,
      sessionTokenHash: "",
      joinOrder: this.room!.nextJoinOrder++,
      lastRoundPoints: 0,
      profileSet: false,
    };
    this.room!.players[id] = player;
    return player;
  }

  private async findByToken(token: string): Promise<InternalPlayer | undefined> {
    if (!this.room) return undefined;
    const hash = await sha256Hex(token);
    return Object.values(this.room.players).find((p) => timingSafeEqual(p.sessionTokenHash, hash));
  }

  private kickDuplicate(role: "tv" | "host", connId: string) {
    for (const session of this.sessions.values()) {
      if (session.id !== connId && session.roles.includes(role)) {
        session.roles = session.roles.filter((r) => r !== role);
        session.authed = session.roles.length > 0;
      }
    }
  }

  private kickDuplicatePlayer(playerId: string, connId: string) {
    for (const session of this.sessions.values()) {
      if (session.id !== connId && session.playerId === playerId) {
        session.playerId = undefined;
        session.authed = false;
      }
    }
  }

  viewFor(connId: string) {
    if (!this.room) return null;
    const session = this.sessions.get(connId);
    if (!session?.authed) return null;
    const now = this.now();
    if (session.roles.includes("tv")) {
      const showKey = !this.room.hostClaimed && now < this.room.hostQrUntil && Boolean(this.room.hostKeyPlainOnce);
      return { ...tvView(this.room, now, showKey), serverCommit: this.commit };
    }
    if (session.roles.includes("host")) {
      const player = this.answeringPlayer(session);
      return hostView(this.room, now, player);
    }
    if (session.playerId && this.room.players[session.playerId]) {
      return playerView(this.room, this.room.players[session.playerId]!, now);
    }
    return null;
  }

  private stateEvents(): HandleResult["events"] {
    const events: HandleResult["events"] = [];
    for (const session of this.sessions.values()) {
      const view = this.viewFor(session.id);
      if (view) events.push({ to: session.id, event: { type: "STATE", view } });
    }
    return events;
  }

  private stateEventsTo(connId: string): HandleResult["events"] {
    const view = this.viewFor(connId);
    return view ? [{ to: connId, event: { type: "STATE", view } }] : [];
  }

  private error(connId: string, code: ErrorCode): HandleResult {
    return {
      events: [{ to: connId, event: { type: "ERROR", code, message: ERROR_MESSAGES_PT[code] ?? code } }],
      alarmAt: this.currentAlarmAt(),
      snapshot: false,
      keepAlarm: this.room?.phase === "PAUSED",
    };
  }

  private errorAll(code: ErrorCode): HandleResult {
    return this.error("all", code);
  }

  private syncAlarm(): HandleResult {
    return { events: this.stateEvents(), alarmAt: this.currentAlarmAt(), snapshot: true };
  }
}

type PhoneKind = "numeric" | "choice" | "sequence" | "grid" | "reaction" | "slider";
