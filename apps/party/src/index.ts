import { routePartykitRequest } from "partyserver";
import { originAllowed } from "./origin.js";
import { QuizRoom } from "./server.js";

export { QuizRoom };

interface Env {
  Main: DurableObjectNamespace<QuizRoom>;
  ALLOWED_ORIGINS: string;
  ALLOW_LAN_ORIGINS?: string;
  QUIZ_SHORT_GAME?: string;
}

const createHits = new Map<string, number[]>();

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

function lanEnabled(env: Env): boolean {
  return env.ALLOW_LAN_ORIGINS === "1";
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get("Origin");
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: corsHeaders(origin, env),
      });
    }
    const url = new URL(request.url);
    if (url.pathname === "/health") {
      return Response.json({ ok: true });
    }
    const routed = await routePartykitRequest(request, env, {
      onBeforeConnect: (req) => {
        const reqOrigin = req.headers.get("Origin");
        if (
          !originAllowed(reqOrigin, env.ALLOWED_ORIGINS, {
            allowLanOrigins: lanEnabled(env),
            allowMissingOrigin: lanEnabled(env),
          })
        ) {
          return new Response("Origin not allowed", { status: 403 });
        }
        const ip = req.headers.get("CF-Connecting-IP") ?? "local";
        if (!allowCreate(ip, Date.now())) {
          return new Response("Too many connections", { status: 429 });
        }
        return req;
      },
    });
    if (routed) {
      return routed;
    }
    return new Response("Not found", { status: 404 });
  },
} satisfies ExportedHandler<Env>;

function corsHeaders(origin: string | null, env: Env): Headers {
  const headers = new Headers();
  if (
    origin &&
    originAllowed(origin, env.ALLOWED_ORIGINS, {
      allowLanOrigins: lanEnabled(env),
      allowMissingOrigin: lanEnabled(env),
    })
  ) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Vary", "Origin");
  }
  headers.set("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  headers.set("Access-Control-Allow-Headers", "Content-Type");
  return headers;
}
