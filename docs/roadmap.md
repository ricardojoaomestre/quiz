# Implementation roadmap

Pragmatic plan for parallel coding agents. Each work unit owns paths so branches rarely conflict. **Do not modify** `docs/product_concept_differentiators.md` or `docs/technical_architecture_real_time_flow.md`.

Contracts: [architecture.md](./architecture.md). Decisions: [decisions.md](./decisions.md).

**Tonight’s goal:** Ricardo can create a room, friends join, host starts, ~14 rounds run, scores show, play again — on a preview deploy if credentials exist, otherwise LAN.

---

## Critical path (playable tonight)

```
U0 scaffold
 → U1 protocol types
 → U2 party room skeleton (create/join/hello)
 → U3 web shell (TV lobby + phone join)
 → U4 state machine + scoring + one challenge (speed_math)
 → U5 host remote (start/pause/skip/play again)
 → U6 remaining challenges + trivia   ⎫ can overlap after U1+U4 interface freeze
 → U7 reconnect + sanitization tests  ⎭
 → U8 preview deploy + tonight QA gate
```

If time slips, **minimum playable** is U0–U5 + math + trivia + count. Other generators land the same night if agents are free.

Style guide, sounds, and parked features are **off** the critical path.

---

## Milestones

### M0 — Foundation (blocks everyone)

Scaffold monorepo, CI, frozen protocol. One agent.

### M1 — Playable loop (critical)

Room lifecycle, TV + phones, host controls, at least math rounds, reveal, leaderboard, podium, play again.

### M2 — Full v1 content (critical if agents available)

All 7 generators + trivia pack + playlist rules.

### M3 — Party robustness (critical for real phones)

Reconnect, clock sync, reaction round, rate limits, host reissue, TV shortcuts.

### M4 — Tonight QA gate (critical)

Manual party script on the real TV + 3 phones. Preview deploy. **No production** without Ricardo.

### M5 — Style guide pass (later)

After Ricardo commits the style guide markdown: apply visuals, lobby characters, charts, celebrations, sounds. Placeholder only until that file exists.

### M6 — Parked product (later)

Wagers, power-ups, bluffs, translation, payments, history.

---

## Work units

Each unit: **goal**, **owns**, **depends on**, **acceptance**, **tests**. Branch naming: follow repo policy.

### U0 — Monorepo scaffold

- **Critical:** yes (M0)
- **Goal:** pnpm workspace, TypeScript project references, empty apps/packages, lint/typecheck/test scripts, GitHub Actions.
- **Owns:** root `package.json`, `pnpm-workspace.yaml`, `tsconfig*.json`, `.github/workflows/ci.yml`, `.gitignore`, `apps/web` Next bootstrap, `apps/party` Wrangler bootstrap, empty `packages/*`.
- **Depends on:** nothing.
- **Acceptance:** `pnpm install && pnpm typecheck && pnpm test` pass on CI; `pnpm dev` starts web + party locally.
- **Tests:** CI workflow runs; smoke that packages resolve.

### U1 — Protocol package

- **Critical:** yes (M0)
- **Goal:** All shared types, intent/event unions, error codes, room-code alphabet, avatar catalog, scoring constants, timer defaults.
- **Owns:** `packages/protocol/**`
- **Depends on:** U0
- **Acceptance:** `apps/web` and `apps/party` can import `@quiz/protocol`; no runtime except constants/helpers (`isRoomCode`, `sanitizeNickname` may live here).
- **Tests:** nickname sanitizer; room code validator; type-level compile of sample messages.

### U2 — Party room skeleton

- **Critical:** yes (M1)
- **Goal:** PartyServer class, `CREATE_ROOM`, `HELLO`, player join, hashed tokens, CORS, in-memory room map, storage snapshot stub.
- **Owns:** `apps/party/**` except challenge invocation can stub until U4.
- **Depends on:** U1
- **Acceptance:** TV create returns code; two phones join; 21st player rejected; wrong hostKey cannot `HOST_ACTION`.
- **Tests:** Vitest with PartyServer test harness or extracted `Room` class (prefer pure `Room` + thin DO adapter so tests do not need Wrangler).

### U3 — Web shell

- **Critical:** yes (M1)
- **Goal:** Routes `/`, `/tv`, `/tv/[code]`, `/j/[code]`, `/play/[code]`, `/h/[code]`; QR render; `partysocket` hook; pt-PT lobby UI; avatar pick; `localStorage` tokens.
- **Owns:** `apps/web/**` except challenge-specific renderers (U6) and host chrome can be a thin panel filled in U5.
- **Depends on:** U1; integrates with U2.
- **Acceptance:** Laptop creates room; phone opens join URL; nickname appears on TV lobby.
- **Tests:** Playwright: create + join (can mock socket until U2 is up; prefer real local party).

### U4 — State machine, playlist, scoring, math module

- **Critical:** yes (M1)
- **Goal:** Phases including `PAUSED`; alarms; 14-round playlist; shared scoring helper; `speed_math` end-to-end.
- **Owns:** `apps/party` state machine files; `packages/challenges/src/scoring.ts`, `packages/challenges/src/speed_math/**`, `packages/challenges/src/registry.ts` (registry may stub other types).
- **Depends on:** U1, U2
- **Acceptance:** Host start → intro → math → reveal with points → leaderboard → … → podium. Pause freezes timer. Answers hidden until reveal.
- **Tests:** phase table; math seed snapshots; sanitizer fixture.

### U5 — Host remote

- **Critical:** yes (M1)
- **Goal:** Host QR claim, hostPlays toggle at create, start/pause/resume/skip/kick/end/play again, hide QR after claim.
- **Owns:** `apps/web` host routes/components; host intent handling already in party (U2/U4) — coordinate via protocol only.
- **Depends on:** U3, U4
- **Acceptance:** Host phone starts the game; kick removes a player; play again returns to lobby with same seats and zero scores.
- **Tests:** Playwright host + TV + 2 players.

### U6a — Challenge: count objects

- **Critical:** M2 (same night if possible)
- **Owns:** `packages/challenges/src/count_objects/**`, `apps/web` TV/phone widgets for this type only.
- **Depends on:** U1, U4 registry interface
- **Acceptance:** Seeded scene; integer input; closeness scoring.
- **Tests:** unit seeds + answer not in views.

### U6b — Challenge: balance scales

- **Owns:** `packages/challenges/src/balance_scales/**` + matching web widgets
- **Depends on:** U1, U4
- **Acceptance:** Generated system uniquely solvable; TV shows scales SVG.
- **Tests:** solvability over 50 seeds × 3 difficulties.

### U6c — Challenge: reaction

- **Critical:** M3 (needs clock sync)
- **Owns:** `packages/challenges/src/reaction/**` + phone reaction UI + clock-sync client helper (`apps/web` clock module — **only this unit** owns clock helper)
- **Depends on:** U1, U4
- **Acceptance:** Green at scheduled time; early tap penalty; late/no tap 0.
- **Tests:** scoring table; server window unit tests.

### U6d — Challenge: memory sequence

- **Owns:** `packages/challenges/src/memory_sequence/**` + TV playback + phone pad
- **Depends on:** U1, U4
- **Acceptance:** TV plays sequence; phones locked until playback ends.
- **Tests:** prefix scoring.

### U6e — Challenge: odd colour out

- **Owns:** `packages/challenges/src/odd_colour/**` + TV grid + phone index pad
- **Depends on:** U1, U4
- **Acceptance:** TV-only swatches; phone sends cell index.
- **Tests:** exactly one odd cell; delta shrinks with difficulty.

### U6f — Challenge: estimate percentage

- **Owns:** `packages/challenges/src/estimate_pct/**` + TV figure + phone slider
- **Depends on:** U1, U4
- **Acceptance:** Slider 0–100; accuracy from absolute error.
- **Tests:** seed stability.

### U6g — Trivia pack

- **Owns:** `packages/trivia/**`, trivia challenge adapter in `packages/challenges/src/trivia/**`, TV/phone MCQ widgets
- **Depends on:** U1, U4
- **Acceptance:** ≥40 pt-PT questions; room tracks `usedTriviaIds` across `PLAY_AGAIN`.
- **Tests:** picker never repeats until pack exhausted; then allows recycle.

### U7 — Reconnect, security, reactions

- **Critical:** yes (M3)
- **Goal:** Token reclaim, duplicate-tab policy, rate limits, emoji bursts, nickname rules, host reissue, TV keyboard fallback.
- **Owns:** party auth/rate-limit modules; web reconnect banner; TV reaction overlay (minimal).
- **Depends on:** U2, U3, U5
- **Acceptance:** Lock phone, reopen, same score; spam reactions throttled; TV reissue invalidates old hostKey.
- **Tests:** unit rate limit; Playwright reload mid-game.

### U8 — Preview deploy + QA gate

- **Critical:** yes (M4)
- **Goal:** Document env vars; deploy preview web + preview Worker; run tonight script.
- **Owns:** deploy docs in README, Wrangler envs, Vercel project settings (no production).
- **Depends on:** M1 minimum; M2/M3 preferred
- **Acceptance:** Phone on cellular/LAN opens preview URL, joins room on preview Worker.
- **Tests:** tonight script (below). Production remains blocked.

### U9 — Style guide application (placeholder)

- **Critical:** no (M5)
- **Goal:** When Ricardo commits the style guide, restyle lobby, charts, motion, celebrations, sounds using existing `quiz:*` hooks.
- **Owns:** `apps/web` visual layer only
- **Depends on:** style guide file in repo; M1
- **Acceptance:** Matches the committed guide; game logic unchanged.
- **Tests:** visual QA + existing e2e still green.

### U10 — Review / QA gates

- **G1 (after M1):** second agent plays math-only game; file bugs, no drive-by refactors.
- **G2 (after M2+M3):** full 14-round game; reconnect; host lost-phone reissue.
- **G3 (tonight):** Ricardo dry-run.
- **G4 (later):** style guide review.

---

## Parallelism map

| After | Can run in parallel |
| --- | --- |
| U0 | — |
| U1 | U2 and U3 |
| U4 interface freeze | U6a–U6g (one type per agent) |
| U5 | U7 (careful: both touch web; split host vs reconnect files) |

**Conflict rules:** only U4 edits `registry.ts` until types land; each U6 adds its folder and one registry line in a follow-up merge. Web widgets live under `apps/web/src/challenges/<type>/`.

---

## Tonight QA script

1. Open TV URL on the display; create room; host scans QR; 3+ phones join; pick avatars.
2. Start; confirm pt-PT copy; submit answers; TV never shows answers early.
3. Pause/resume; skip a round; kick a player; player rejoins with same token if not kicked… kicked player needs a new join (new seat) — document this in UI.
4. Finish podium; play again; trivia does not repeat.
5. Lock a phone 10s; unlock; still in game.
6. Optional: reaction round on two phones.

---

## Out of scope tonight

Style guide visuals, lobby music, confidence wagers, power-ups, bluff rounds, payments, saved history, production DNS cutover.
