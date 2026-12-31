import { describe, expect, it } from "vitest";
import { Room } from "./room.js";

function intent(type: string, extra: Record<string, unknown> = {}) {
  return { v: 1, type, ...extra };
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
    await room.handle("p1", intent("SET_PROFILE", { nickname: "Ana", avatarId: "raposa" }));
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
    await room.handle("p1", intent("SET_PROFILE", { nickname: "Rui", avatarId: "polvo" }));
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
    await restored.handle("p1", intent("SET_PROFILE", { nickname: "Ana", avatarId: "raposa" }));
    const started = await restored.handle("h2", intent("HOST_ACTION", { action: "START" }));
    expect(started.events.some((e) => e.event.type === "ERROR")).toBe(false);
    expect(restored.room!.phase).toBe("ROUND_INTRO");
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
