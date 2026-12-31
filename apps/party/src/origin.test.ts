import { describe, expect, it } from "vitest";
import { originAllowed } from "./origin.js";

describe("origin allowlist", () => {
  const local = "http://localhost:3000,http://127.0.0.1:3000";

  it("exact-matches configured origins", () => {
    expect(originAllowed("http://localhost:3000", local)).toBe(true);
    expect(originAllowed("http://evil.example", local)).toBe(false);
  });

  it("does not treat a hostname containing localhost as allowed", () => {
    expect(originAllowed("http://localhost.evil:3000", local)).toBe(false);
    expect(originAllowed("https://notlocalhost.com", local)).toBe(false);
  });

  it("allows LAN origins only when enabled", () => {
    expect(originAllowed("http://192.168.1.20:3000", local)).toBe(false);
    expect(originAllowed("http://192.168.1.20:3000", local, { allowLanOrigins: true })).toBe(true);
    expect(originAllowed("http://10.0.0.8:3000", local, { allowLanOrigins: true })).toBe(true);
  });

  it("matches the Vercel preview pattern", () => {
    const preview = "https://*.vercel.app";
    expect(originAllowed("https://quiz-git-main.vercel.app", preview)).toBe(true);
    expect(originAllowed("https://evil.example", preview)).toBe(false);
  });

  it("scopes a project preview pattern and rejects other vercel apps", () => {
    const preview = "https://quiz.vercel.app,https://quiz-*-teamslug.vercel.app";
    expect(originAllowed("https://quiz.vercel.app", preview)).toBe(true);
    expect(originAllowed("https://quiz-git-main-teamslug.vercel.app", preview)).toBe(true);
    expect(originAllowed("https://other-git-main-teamslug.vercel.app", preview)).toBe(false);
    expect(originAllowed("https://quiz-git-main-otherteam.vercel.app", preview)).toBe(false);
  });

  it("rejects a missing Origin unless explicitly allowed", () => {
    expect(originAllowed(null, local)).toBe(false);
    expect(originAllowed(null, local, { allowMissingOrigin: true })).toBe(true);
  });
});
