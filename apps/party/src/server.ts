import { Server, type Connection, type ConnectionContext, type WSMessage } from "partyserver";
import { isRoomCode, normalizeRoomCode } from "@quiz/protocol";
import { Room } from "./room.js";
import type { InternalRoom } from "./state.js";

interface Env {
  ALLOWED_ORIGINS: string;
  QUIZ_SHORT_GAME?: string;
  COMMIT_SHA?: string;
}

export class QuizRoom extends Server<Env> {
  static options = { hibernate: false };
  private game: Room | null = null;

  async onStart() {
    const code = normalizeRoomCode(this.name);
    this.game = new Room(code, { shortGame: this.env.QUIZ_SHORT_GAME === "1", commit: this.env.COMMIT_SHA });
    const stored = await this.ctx.storage.get<InternalRoom>("room");
    if (stored) {
      this.game.restore(stored);
      const alarmAt = this.game.restoreAlarmAt();
      if (alarmAt) await this.ctx.storage.setAlarm(alarmAt);
    }
  }

  async onConnect(connection: Connection, _ctx: ConnectionContext) {
    this.ensure().connect(connection.id);
  }

  async onMessage(connection: Connection, message: WSMessage) {
    const text = typeof message === "string" ? message : new TextDecoder().decode(message as ArrayBuffer);
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      connection.send(JSON.stringify({ type: "ERROR", code: "UNKNOWN_INTENT", message: "Pedido inválido." }));
      return;
    }
    const result = await this.ctx.blockConcurrencyWhile(() => this.ensure().handle(connection.id, parsed));
    await this.apply(result);
  }

  async onClose(connection: Connection) {
    const result = this.ensure().disconnect(connection.id);
    await this.apply(result);
  }

  async onAlarm() {
    const result = this.ensure().onAlarm();
    await this.apply(result);
  }

  private ensure(): Room {
    if (!this.game) {
      const code = normalizeRoomCode(this.name);
      if (!isRoomCode(code)) {
        this.game = new Room(code);
      } else {
        this.game = new Room(code, { shortGame: this.env.QUIZ_SHORT_GAME === "1", commit: this.env.COMMIT_SHA });
      }
    }
    return this.game;
  }

  private async apply(result: Awaited<ReturnType<Room["handle"]>>) {
    for (const item of result.events) {
      const payload = JSON.stringify(item.event);
      if (item.to === "all") {
        this.broadcast(payload);
      } else {
        this.getConnection(item.to)?.send(payload);
      }
    }
    if (result.close) {
      for (const id of result.close) this.getConnection(id)?.close(4000, "kicked");
    }
    if (result.snapshot) {
      const snap = this.ensure().snapshot();
      if (snap) await this.ctx.storage.put("room", snap);
      else await this.ctx.storage.delete("room");
    }
    if (result.keepAlarm) {
      // CLOCK_PING and similar intents must not clear a pause watchdog or phase alarm.
    } else if (result.alarmAt) {
      await this.ctx.storage.setAlarm(result.alarmAt);
    } else {
      await this.ctx.storage.deleteAlarm();
    }
  }
}
