import { describe, expect, it } from "vitest";
import { Room } from "./room.js";

function intent(type: string, extra: Record<string, unknown> = {}) {
  return { v: 1, type, ...extra };
}

function answerPayload(round: { type: string; private: unknown }): unknown {
  const priv = round.private as {
    answer?: number;
    correctId?: string;
    count?: number;
    sequence?: string[];
    oddIndex?: number;
    percent?: number;
  };
  if (round.type === "trivia") return priv.correctId;
  if (round.type === "count_objects") return priv.count;
  if (round.type === "memory_sequence") return priv.sequence;
  if (round.type === "odd_colour") return priv.oddIndex;
  if (round.type === "estimate_pct") return priv.percent;
  if (round.type === "reaction") return { reactionMs: 220, falseStart: false };
  if (round.type === "balance_scales") return priv.answer;
  return priv.answer ?? 1;
}

async function boot() {
  let now = 1_000_000;
  const room = new Room("K7QM", { now: () => now, shortGame: true });
  room.connect("tv");
  const created = await room.handle("tv", intent("CREATE_ROOM", { hostPlays: false }));
  const welcome = created.events.find((e) => e.event.type === "WELCOME")?.event as { tvKey: string; hostKey: string };
  return {
    room,
    welcome,
    tick: (ms: number) => {
      now += ms;
    },
    now: () => now,
  };
}

describe("room lifecycle", () => {
  it("creates a room and rejects a second create", async () => {
    const { room } = await boot();
    room.connect("tv2");
    const again = await room.handle("tv2", intent("CREATE_ROOM", { hostPlays: false }));
    expect(again.events[0]?.event).toMatchObject({ type: "ERROR", code: "ROOM_EXISTS" });
  });

  it("lets players join, set profile, and hides answers until reveal", async () => {
    const { room, welcome } = await boot();
    room.connect("h");
    await room.handle("h", intent("HELLO", { role: "host", roomCode: "K7QM", hostKey: welcome.hostKey }));
    room.connect("p1");
    const join = await room.handle("p1", intent("HELLO", { role: "player", roomCode: "K7QM" }));
    const token = (join.events.find((e) => e.event.type === "WELCOME")?.event as { sessionToken: string }).sessionToken;
    await room.handle("p1", intent("SET_PROFILE", { nickname: "Ana", avatarId: "cobalt-none" }));
    await room.handle("h", intent("HOST_ACTION", { action: "START" }));
    const playerView = room.viewFor("p1") as { round: { reveal?: unknown; tv?: unknown }; phase: string };
    expect(playerView.phase).toBe("ROUND_INTRO");
    expect(playerView.round.reveal).toBeUndefined();
    expect(JSON.stringify(playerView)).not.toMatch(/"answer"/);

    room.onAlarm(); // intro -> answering after short timer; force by advancing via skip path
    // move clock by calling alarm after intro ends: shortGame intro is 400ms, our clock didn't move
    const answering = room.room!;
    answering.phase = "ANSWERING";
    answering.phaseEndsAt = 2_000_000;
    const priv = answering.round!.private as { answer?: number; correctId?: string };
    const payload = priv.answer ?? priv.correctId ?? 1;
    await room.handle("p1", intent("SUBMIT_ANSWER", { payload }));
    expect(room.room!.phase).toBe("REVEAL");
    const revealed = room.viewFor("p1") as { round: { reveal?: unknown; answers?: unknown[] } };
    expect(revealed.round.reveal).toBeTruthy();
    expect(revealed.round.answers && revealed.round.answers.length).toBeGreaterThan(0);
    const tvReveal = room.viewFor("tv") as { round: { answers?: unknown[] } };
    expect(tvReveal.round.answers && tvReveal.round.answers.length).toBeGreaterThan(0);

    room.disconnect("p1");
    room.connect("p1b");
    await room.handle("p1b", intent("HELLO", { role: "player", roomCode: "K7QM", sessionToken: token }));
    const restored = room.viewFor("p1b") as { you: { nickname: string; score: number } };
    expect(restored.you.nickname).toBe("Ana");
  });

  it("pauses and freezes remaining time", async () => {
    const { room, welcome, tick } = await boot();
    room.connect("h");
    await room.handle("h", intent("HELLO", { role: "host", roomCode: "K7QM", hostKey: welcome.hostKey }));
    room.connect("p1");
    await room.handle("p1", intent("HELLO", { role: "player", roomCode: "K7QM" }));
    await room.handle("p1", intent("SET_PROFILE", { nickname: "Rui", avatarId: "coral-hat" }));
    await room.handle("h", intent("HOST_ACTION", { action: "START" }));
    tick(100);
    await room.handle("h", intent("HOST_ACTION", { action: "PAUSE" }));
    expect(room.room!.phase).toBe("PAUSED");
    const remaining = room.room!.remainingMs;
    tick(5000);
    await room.handle("h", intent("HOST_ACTION", { action: "RESUME" }));
    expect(room.room!.phase).toBe("ROUND_INTRO");
    expect(room.room!.phaseEndsAt).toBe(1_000_000 + 100 + 5000 + (remaining ?? 0));
  });

  it("rejects host actions with a wrong key", async () => {
    const { room } = await boot();
    room.connect("h");
    const res = await room.handle("h", intent("HELLO", { role: "host", roomCode: "K7QM", hostKey: "nope" }));
    expect(res.events[0]?.event).toMatchObject({ type: "ERROR", code: "UNAUTHORIZED" });
  });

  it("restores host control from a snapshot using the stored hostKey hash", async () => {
    const { room, welcome } = await boot();
    room.connect("h");
    await room.handle("h", intent("HELLO", { role: "host", roomCode: "K7QM", hostKey: welcome.hostKey }));
    const snap = room.snapshot();
    expect(snap).toBeTruthy();
    expect(JSON.stringify(snap)).not.toContain(welcome.hostKey);

    const restored = new Room("K7QM", { now: () => 1_000_000, shortGame: true });
    restored.restore(snap!);
    restored.connect("tv2");
    const tvHello = await restored.handle("tv2", intent("HELLO", { role: "tv", roomCode: "K7QM", tvKey: welcome.tvKey }));
    expect(tvHello.events.some((e) => e.event.type === "WELCOME")).toBe(true);
    restored.connect("h2");
    const hostHello = await restored.handle(
      "h2",
      intent("HELLO", { role: "host", roomCode: "K7QM", hostKey: welcome.hostKey }),
    );
    expect(hostHello.events.some((e) => e.event.type === "ERROR")).toBe(false);
    restored.connect("p1");
    await restored.handle("p1", intent("HELLO", { role: "player", roomCode: "K7QM" }));
    await restored.handle("p1", intent("SET_PROFILE", { nickname: "Ana", avatarId: "cobalt-none" }));
    const started = await restored.handle("h2", intent("HOST_ACTION", { action: "START" }));
    expect(started.events.some((e) => e.event.type === "ERROR")).toBe(false);
    expect(restored.room!.phase).toBe("ROUND_INTRO");
  });

  it("rejects a second live host until the TV reissues", async () => {
    const { room, welcome } = await boot();
    room.connect("h1");
    const claimed = await room.handle("h1", intent("HELLO", { role: "host", roomCode: "K7QM", hostKey: welcome.hostKey }));
    const hostSession = (claimed.events.find((e) => e.event.type === "WELCOME")?.event as { sessionToken?: string }).sessionToken;
    room.connect("h2");
    const second = await room.handle("h2", intent("HELLO", { role: "host", roomCode: "K7QM", hostKey: welcome.hostKey }));
    expect(second.events[0]?.event).toMatchObject({ type: "ERROR", code: "HOST_ALREADY_CLAIMED" });
    room.connect("hRefresh");
    const refresh = await room.handle(
      "hRefresh",
      intent("HELLO", { role: "host", roomCode: "K7QM", hostKey: welcome.hostKey, sessionToken: hostSession }),
    );
    expect(refresh.events.some((e) => e.event.type === "WELCOME")).toBe(true);
    expect(refresh.close).toContain("h1");
    room.disconnect("hRefresh");
    room.connect("h3");
    const reclaim = await room.handle("h3", intent("HELLO", { role: "host", roomCode: "K7QM", hostKey: welcome.hostKey }));
    expect(reclaim.events.some((e) => e.event.type === "WELCOME")).toBe(true);
  });

  it("does not clear the pause watchdog on CLOCK_PING", async () => {
    const { room, welcome } = await boot();
    room.connect("h");
    await room.handle("h", intent("HELLO", { role: "host", roomCode: "K7QM", hostKey: welcome.hostKey }));
    room.connect("p1");
    await room.handle("p1", intent("HELLO", { role: "player", roomCode: "K7QM" }));
    await room.handle("p1", intent("SET_PROFILE", { nickname: "Ana", avatarId: "cobalt-none" }));
    await room.handle("h", intent("HOST_ACTION", { action: "START" }));
    const paused = await room.handle("h", intent("HOST_ACTION", { action: "PAUSE" }));
    expect(paused.alarmAt).toBeTruthy();
    const ping = await room.handle("p1", intent("CLOCK_PING", { t0: 1 }));
    expect(ping.keepAlarm).toBe(true);
  });

  it("shifts reaction and memory deadlines across pause", async () => {
    const { room, welcome, tick } = await boot();
    room.connect("h");
    await room.handle("h", intent("HELLO", { role: "host", roomCode: "K7QM", hostKey: welcome.hostKey }));
    room.connect("p1");
    await room.handle("p1", intent("HELLO", { role: "player", roomCode: "K7QM" }));
    await room.handle("p1", intent("SET_PROFILE", { nickname: "Ana", avatarId: "cobalt-none" }));
    await room.handle("h", intent("HOST_ACTION", { action: "START" }));
    room.room!.phase = "ANSWERING";
    room.room!.round!.goAt = 1_000_500;
    room.room!.round!.playbackEndsAt = 1_000_700;
    room.room!.phaseEndsAt = 1_002_000;
    await room.handle("h", intent("HOST_ACTION", { action: "PAUSE" }));
    tick(400);
    await room.handle("h", intent("HOST_ACTION", { action: "RESUME" }));
    expect(room.room!.round!.goAt).toBe(1_000_900);
    expect(room.room!.round!.playbackEndsAt).toBe(1_001_100);
    room.room!.round!.visibleUntil = 1_000_800;
    await room.handle("h", intent("HOST_ACTION", { action: "PAUSE" }));
    tick(200);
    await room.handle("h", intent("HOST_ACTION", { action: "RESUME" }));
    expect(room.room!.round!.visibleUntil).toBe(1_001_000);
  });

  it("marks players disconnected on restore and re-arms the deadline alarm", async () => {
    const { room, welcome } = await boot();
    room.connect("p1");
    await room.handle("p1", intent("HELLO", { role: "player", roomCode: "K7QM" }));
    const snap = room.snapshot()!;
    snap.phase = "ANSWERING";
    snap.phaseEndsAt = 1_234_000;
    const restored = new Room("K7QM", { now: () => 1_000_000, shortGame: true });
    restored.restore(snap);
    expect(Object.values(restored.room!.players)[0]?.connected).toBe(false);
    expect(restored.restoreAlarmAt()).toBe(1_234_000);
    void welcome;
  });

  it("uses a server-only round seed", async () => {
    const { room, welcome } = await boot();
    room.connect("h");
    await room.handle("h", intent("HELLO", { role: "host", roomCode: "K7QM", hostKey: welcome.hostKey }));
    room.connect("p1");
    await room.handle("p1", intent("HELLO", { role: "player", roomCode: "K7QM" }));
    await room.handle("p1", intent("SET_PROFILE", { nickname: "Ana", avatarId: "cobalt-none" }));
    await room.handle("h", intent("HOST_ACTION", { action: "START" }));
    expect(room.room!.round!.seed.includes("K7QM")).toBe(false);
    expect(room.room!.round!.seed.length).toBeGreaterThan(16);
  });

  it("broadcasts lock-in state to the TV", async () => {
    const { room, welcome } = await boot();
    room.connect("h");
    await room.handle("h", intent("HELLO", { role: "host", roomCode: "K7QM", hostKey: welcome.hostKey }));
    room.connect("p1");
    await room.handle("p1", intent("HELLO", { role: "player", roomCode: "K7QM" }));
    await room.handle("p1", intent("SET_PROFILE", { nickname: "Ana", avatarId: "cobalt-none" }));
    room.connect("p2");
    await room.handle("p2", intent("HELLO", { role: "player", roomCode: "K7QM" }));
    await room.handle("p2", intent("SET_PROFILE", { nickname: "Rui", avatarId: "coral-hat" }));
    await room.handle("h", intent("HOST_ACTION", { action: "START" }));
    room.room!.phase = "ANSWERING";
    room.room!.phaseEndsAt = 2_000_000;
    const priv = room.room!.round!.private as { answer?: number; correctId?: string; count?: number };
    const payload = priv.answer ?? priv.correctId ?? priv.count ?? 1;
    const submitted = await room.handle("p1", intent("SUBMIT_ANSWER", { payload }));
    const tvState = submitted.events.find((e) => e.to === "tv" && e.event.type === "STATE");
    expect(tvState).toBeTruthy();
    const view = (tvState!.event as { view: { round: { lockedIn: string[] } } }).view;
    expect(view.round.lockedIn.length).toBe(1);
  });

  it("reattaches a disconnected player from a valid session token", async () => {
    const { room } = await boot();
    room.connect("p1");
    const join = await room.handle("p1", intent("HELLO", { role: "player", roomCode: "K7QM" }));
    const welcome = join.events.find((e) => e.event.type === "WELCOME")?.event as { sessionToken: string; playerId: string };
    await room.handle("p1", intent("SET_PROFILE", { nickname: "Ana", avatarId: "cobalt-none" }));
    room.disconnect("p1");
    expect(room.room!.players[welcome.playerId]?.connected).toBe(false);
    room.connect("p1b");
    const again = await room.handle("p1b", intent("HELLO", { role: "player", roomCode: "K7QM", sessionToken: welcome.sessionToken }));
    const resumed = again.events.find((e) => e.event.type === "WELCOME")?.event as { playerId: string; sessionToken: string };
    expect(resumed.playerId).toBe(welcome.playerId);
    expect(resumed.sessionToken).toBe(welcome.sessionToken);
    expect(Object.keys(room.room!.players)).toHaveLength(1);
    expect(room.room!.players[welcome.playerId]?.connected).toBe(true);
    expect((room.viewFor("p1b") as { you: { nickname: string } }).you.nickname).toBe("Ana");
  });

  it("rejects an unknown session token instead of creating a second player", async () => {
    const { room } = await boot();
    room.connect("p1");
    await room.handle("p1", intent("HELLO", { role: "player", roomCode: "K7QM" }));
    room.connect("p2");
    const bad = await room.handle("p2", intent("HELLO", { role: "player", roomCode: "K7QM", sessionToken: "nope" }));
    expect(bad.events[0]?.event).toMatchObject({ type: "ERROR", code: "UNAUTHORIZED" });
    expect(Object.keys(room.room!.players)).toHaveLength(1);
  });

  it("lets a kicked nickname join again as a new seat", async () => {
    const { room, welcome } = await boot();
    room.connect("h");
    await room.handle("h", intent("HELLO", { role: "host", roomCode: "K7QM", hostKey: welcome.hostKey }));
    room.connect("p1");
    const join = await room.handle("p1", intent("HELLO", { role: "player", roomCode: "K7QM" }));
    const playerId = (join.events.find((e) => e.event.type === "WELCOME")?.event as { playerId: string }).playerId;
    await room.handle("p1", intent("SET_PROFILE", { nickname: "Ana", avatarId: "cobalt-none" }));
    await room.handle("h", intent("HOST_ACTION", { action: "KICK", targetPlayerId: playerId }));
    room.connect("p2");
    const again = await room.handle("p2", intent("HELLO", { role: "player", roomCode: "K7QM" }));
    expect(again.events.some((e) => e.event.type === "WELCOME")).toBe(true);
    await room.handle("p2", intent("SET_PROFILE", { nickname: "Ana", avatarId: "cobalt-none" }));
    expect(Object.values(room.room!.players).some((p) => p.nickname === "Ana")).toBe(true);
  });

  it("does not treat a clock-ping burst as a gameplay rate limit", async () => {
    const { room } = await boot();
    room.connect("p1");
    await room.handle("p1", intent("HELLO", { role: "player", roomCode: "K7QM" }));
    for (let i = 0; i < 12; i++) {
      const ping = await room.handle("p1", intent("CLOCK_PING", { t0: i }));
      expect(ping.events[0]?.event).toMatchObject({ type: "CLOCK_PONG" });
    }
    const profile = await room.handle("p1", intent("SET_PROFILE", { nickname: "Ana", avatarId: "cobalt-none" }));
    expect(profile.events.some((e) => e.event.type === "ERROR" && (e.event as { code: string }).code === "RATE_LIMITED")).toBe(
      false,
    );
  });

  it("still rate-limits a flood of gameplay intents", async () => {
    const { room } = await boot();
    room.connect("p1");
    await room.handle("p1", intent("HELLO", { role: "player", roomCode: "K7QM" }));
    let limited = false;
    for (let i = 0; i < 12; i++) {
      const res = await room.handle("p1", intent("SET_PROFILE", { nickname: "Ana", avatarId: "cobalt-none" }));
      if (res.events.some((e) => e.event.type === "ERROR" && (e.event as { code: string }).code === "RATE_LIMITED")) {
        limited = true;
      }
    }
    expect(limited).toBe(true);
  });

  it("scores a playing host and keeps the round open until every participant answers", async () => {
    const { room, welcome } = await boot();
    room.connect("h");
    await room.handle("h", intent("HELLO", { role: "host", roomCode: "K7QM", hostKey: welcome.hostKey }));
    await room.handle("h", intent("SET_HOST_PLAYS", { hostPlays: true }));
    await room.handle("h", intent("SET_PROFILE", { nickname: "Chefe", avatarId: "sunshine-crown" }));
    room.connect("p1");
    await room.handle("p1", intent("HELLO", { role: "player", roomCode: "K7QM" }));
    await room.handle("p1", intent("SET_PROFILE", { nickname: "Ana", avatarId: "cobalt-none" }));
    await room.handle("h", intent("HOST_ACTION", { action: "START" }));
    room.room!.phase = "ANSWERING";
    room.room!.phaseEndsAt = 2_000_000;
    room.room!.round!.playbackEndsAt = undefined;
    room.room!.round!.goAt = 0;
    const payload = answerPayload(room.room!.round!);
    await room.handle("p1", intent("SUBMIT_ANSWER", { payload }));
    expect(room.room!.phase).toBe("ANSWERING");
    const hostView = room.viewFor("h") as { you?: { id: string; nickname: string }; round?: { phone?: unknown }; submitted?: boolean };
    expect(hostView.you?.nickname).toBe("Chefe");
    expect(hostView.round?.phone).toBeTruthy();
    expect(hostView.submitted).toBe(false);
    await room.handle("h", intent("SUBMIT_ANSWER", { payload }));
    expect(room.room!.phase).toBe("REVEAL");
    const host = Object.values(room.room!.players).find((p) => p.isHostPlayer);
    const ana = Object.values(room.room!.players).find((p) => p.nickname === "Ana");
    expect(host?.score).toBeGreaterThan(0);
    expect(ana?.score).toBeGreaterThan(0);
    const deltas = room.room!.round!.deltas;
    expect(deltas.some((d) => d.playerId === host!.id && d.points > 0)).toBe(true);
    const board = room.viewFor("tv") as { players: Array<{ nickname: string; score: number }> };
    expect(board.players.some((p) => p.nickname === "Chefe" && p.score > 0)).toBe(true);
  });

  it("closes early only after every connected participant has answered", async () => {
    const { room, welcome } = await boot();
    room.connect("h");
    await room.handle("h", intent("HELLO", { role: "host", roomCode: "K7QM", hostKey: welcome.hostKey }));
    room.connect("p1");
    await room.handle("p1", intent("HELLO", { role: "player", roomCode: "K7QM" }));
    await room.handle("p1", intent("SET_PROFILE", { nickname: "Ana", avatarId: "cobalt-none" }));
    room.connect("p2");
    await room.handle("p2", intent("HELLO", { role: "player", roomCode: "K7QM" }));
    await room.handle("p2", intent("SET_PROFILE", { nickname: "Rui", avatarId: "coral-hat" }));
    await room.handle("h", intent("HOST_ACTION", { action: "START" }));
    room.room!.phase = "ANSWERING";
    room.room!.phaseEndsAt = 2_000_000;
    room.room!.round!.playbackEndsAt = undefined;
    room.room!.round!.goAt = 0;
    const payload = answerPayload(room.room!.round!);
    await room.handle("p1", intent("SUBMIT_ANSWER", { payload }));
    expect(room.room!.phase).toBe("ANSWERING");
    await room.handle("p2", intent("SUBMIT_ANSWER", { payload }));
    expect(room.room!.phase).toBe("REVEAL");
  });

  it("does not close a one-player round just because the host is also in the room without playing", async () => {
    const { room, welcome } = await boot();
    room.connect("h");
    await room.handle("h", intent("HELLO", { role: "host", roomCode: "K7QM", hostKey: welcome.hostKey }));
    room.connect("p1");
    await room.handle("p1", intent("HELLO", { role: "player", roomCode: "K7QM" }));
    await room.handle("p1", intent("SET_PROFILE", { nickname: "Ana", avatarId: "cobalt-none" }));
    await room.handle("h", intent("HOST_ACTION", { action: "START" }));
    room.room!.phase = "ANSWERING";
    room.room!.phaseEndsAt = 2_000_000;
    room.room!.round!.playbackEndsAt = undefined;
    room.room!.round!.goAt = 0;
    await room.handle("p1", intent("SUBMIT_ANSWER", { payload: answerPayload(room.room!.round!) }));
    expect(room.room!.phase).toBe("REVEAL");
  });

  it("caps the room at 20 players", async () => {
    const { room } = await boot();
    for (let i = 0; i < 20; i++) {
      room.connect(`p${i}`);
      await room.handle(`p${i}`, intent("HELLO", { role: "player", roomCode: "K7QM" }));
    }
    room.connect("p20");
    const res = await room.handle("p20", intent("HELLO", { role: "player", roomCode: "K7QM" }));
    expect(res.events[0]?.event).toMatchObject({ type: "ERROR", code: "ROOM_FULL" });
  });
});
