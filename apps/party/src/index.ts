import { routePartykitRequest } from "partyserver";
import { QuizRoom } from "./server.js";

export { QuizRoom };

interface Env {
  Main: DurableObjectNamespace<QuizRoom>;
  ALLOWED_ORIGINS: string;
  QUIZ_SHORT_GAME?: string;
}

const createHits = new Map<string, number[]>();

function originAllowed(origin: string | null, allowed: string): boolean {
  if (!origin) return true;
  const list = allowed.split(",").map((s) => s.trim()).filter(Boolean);
  return list.some((entry) => {
    if (entry.includes("*")) {
      const re = new RegExp(`^${entry.replace(/\./g, "\\.").replace(/\*/g, ".*")}$`);
      return re.test(origin);
    }
    return entry === origin;
  });
}

function allowCreate(ip: string, now: number): boolean {
  const windowMs = 10 * 60_000;
  const hits = (createHits.get(ip) ?? []).filter((t) => now - t < windowMs);
  if (hits.length >= 200) {
    createHits.set(ip, hits);
    return false;
  }
  hits.push(now);
  createHits.set(ip, hits);
  return true;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get("Origin");
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: corsHeaders(origin, env.ALLOWED_ORIGINS),
      });
    }
    const url = new URL(request.url);
    if (url.pathname === "/health") {
      return Response.json({ ok: true });
    }
    const routed = await routePartykitRequest(request, env, {
      onBeforeConnect: (req) => {
        const reqOrigin = req.headers.get("Origin");
        if (!originAllowed(reqOrigin, env.ALLOWED_ORIGINS) && reqOrigin && !reqOrigin.includes("localhost")) {
          return new Response("Origin not allowed", { status: 403 });
        }
        // Living-room parties reconnect often; keep a loose cap, not a 10-join limit.
        const ip = req.headers.get("CF-Connecting-IP") ?? "local";
        if (!allowCreate(ip, Date.now())) {
          return new Response("Too many connections", { status: 429 });
        }
        return req;
      },
    });
    if (routed) {
      // Do not wrap WebSocket upgrade responses: reconstructing Response drops the 101 socket.
      return routed;
    }
    return new Response("Not found", { status: 404 });
  },
} satisfies ExportedHandler<Env>;

function corsHeaders(origin: string | null, allowed: string): Headers {
  const headers = new Headers();
  if (origin && originAllowed(origin, allowed)) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Vary", "Origin");
  }
  headers.set("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  headers.set("Access-Control-Allow-Headers", "Content-Type");
  return headers;
}
