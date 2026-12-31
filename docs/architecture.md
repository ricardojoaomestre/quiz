# Architecture — Party Quiz (v1 blueprint)

**Status:** agreed technical blueprint for implementation.  
**Audience:** coding agents and humans shipping a playable v1.  
**Historical context (do not edit):** [product_concept_differentiators.md](./product_concept_differentiators.md), [technical_architecture_real_time_flow.md](./technical_architecture_real_time_flow.md).  
**Related:** [decisions.md](./decisions.md), [roadmap.md](./roadmap.md).

This document is the source of truth for stack, room lifecycle, protocol, and challenge modules. Product decisions from alignment with Ricardo are preserved. Where a detail below is technically unsafe or outdated, it is listed as an open question instead of being silently changed.

---

## Open questions and technical challenges

Resolve these before or during the first implementation PRs. Defaults in this blueprint apply until Ricardo answers.

1. **PartyKit hosted platform is gone.** The hosted PartyKit service (`*.partykit.dev`, `npx partykit deploy`) shut down on **23 Oct 2026**. New rooms cannot be deployed that way. The successor is **PartyServer** (`partyserver` + `partysocket`) on Cloudflare Workers + Durable Objects, deployed with **Wrangler** to Ricardo’s Cloudflare account. Same room model (one Durable Object per room code, WebSockets, hibernation). **Default until confirmed:** implement PartyServer, keep PartyKit-style room URLs (`/parties/main/:roomCode`). Ricardo must confirm Cloudflare account access for tonight.

2. **“Vercel cannot host WebSockets” is outdated, the split is still required.** As of late 2026 Vercel Functions can accept WebSockets, but connections are pinned to one function instance, die at max duration (300s Hobby / up to 800s Pro), and a reconnect can land on a different instance with empty memory. A 15-minute authoritative room with 8–20 phones needs a sticky in-memory actor. **Keep:** Next.js on Vercel + room server on Cloudflare.

3. **Odd-colour-out must render on the shared TV, not on phones.** Phone panels differ in calibration, brightness, and colour profile. A “slightly different shade” that is fair on one phone is invisible or obvious on another. Product already says TV renders SVG and phones get the matching input; this item records that phones must **not** redraw the colour grid.

4. **Memory sequence should play on the TV.** If each phone shows the sequence, players can screenshot, pause, or miss frames when the tab sleeps. Default: TV plays the sequence; phones only show the input pad after playback.

5. **On-phone reaction timing is cheat-able.** Local measurement is the right UX (display latency), but a modified client can report `80ms`. Default anti-cheat: server sanity window using clock offset + receive time; reject impossible values; false starts scored as penalty. Friends-in-one-room is the threat model, not ranked online.

6. **Host QR on the TV can be photographed.** Anyone in the room who scans the host QR during lobby gets `hostKey`. Default: show the host QR until claimed (or 90s), then hide it; TV can reissue; `hostKey` lives in the host phone’s `localStorage`.

7. **Durable Object hibernation vs in-memory timers.** Hibernation drops JS heap state. Default for v1: **hibernation off**, authoritative state in memory, snapshot to DO storage on every phase change, phase deadlines driven by **DO alarms** (not `setTimeout` alone).

8. **Smart TV browsers are uneven.** Some TV browsers lack modern JS, WebSocket stability, or a usable keyboard. Default target: laptop HDMI / Chromecast-with-browser / recent smart TV Chrome. Keyboard shortcuts are the host fallback. Confirm the actual display device for tonight.

9. **Cloudflare + Vercel credentials for tonight.** Preview deploys need a Cloudflare API token and a Vercel project. Production deploy still requires Ricardo’s explicit approval.

10. **Trivia pack size.** A few knowledge rounds need enough unique pt-PT items that a second game the same night does not repeat. Default: ship **≥ 40** multiple-choice items in v1.

11. **Room-code entropy.** 4 characters from a 32-symbol alphabet ≈ 1.05e6 codes. Fine for a living-room party; still reject create-on-collision if a live room already owns the code.

---

## 1. Goals and constraints

- Jackbox/Mentimeter-style: one shared TV/laptop browser; 8–20 phones join via QR or 4-letter room code. Same room; no remote play requirement.
- No accounts, no application database, ephemeral in-memory room state.
- All UI text and challenge copy in **European Portuguese (pt-PT)**.
- A game lasts ~15 minutes (~12–15 rounds). Host can start another game with the same players immediately.
- Core loop is **procedurally generated challenges** (seedable). A small static pt-PT trivia pack fills a few knowledge rounds. Rooms remember used trivia ids across games in that room.
- v1 challenge types: count objects, balance scales, speed math, traffic-light reaction, memory sequence, odd colour out, estimate percentage, plus trivia MCQ.
- Host phone is the controller (secret `hostKey` via one-time TV QR). Host chooses at room creation whether they also play.
- Reconnection-first: `sessionToken` in `localStorage`.
- Functional, clean, minimal UI. Animation/sound/chart **hooks** only. Do not invent a design system; Ricardo will commit a style guide later.
- Production deploy requires Ricardo’s explicit approval. Previews are fine.
- Parked (do not block): confidence wagers, power-ups, bluff rounds, stop-the-timer-at-10s, per-phone translation, payments, saved history.

Optimise for a working v1 in a few hours via parallel agents, without painting the architecture into a corner.

---

## 2. System context

```
  Phones (players / host)          TV / laptop browser
           |                              |
           |  HTTPS (UI)                  |  HTTPS (UI)
           v                              v
     Vercel — Next.js App Router (apps/web)
           |                              |
           |  WSS  /parties/main/:roomCode
           +---------------+--------------+
                           v
              Cloudflare Worker + Durable Object
              (apps/party, PartyServer)
              one DO instance per room code
              authoritative state machine + timers
```

- Browsers load UI from Vercel.
- All game traffic is WebSocket to the party Worker. The Next.js app does **not** proxy game sockets.
- QR codes encode `https://<web-origin>/j/<ROOM>` (players) and `https://<web-origin>/h/<ROOM>?k=<hostKey>` (host, once).

---

## 3. Stack

| Layer | Choice | Notes |
| --- | --- | --- |
| Web UI | Next.js App Router, TypeScript, React client components for sockets | Deployed on Vercel |
| Room server | PartyServer on Cloudflare Workers + Durable Objects | Wrangler deploy to Ricardo’s account |
| Client socket | `partysocket` | Reconnect built in |
| Shared contracts | `packages/protocol` | Intents, views, error codes |
| Challenge engine | `packages/challenges` | Pure TS, seedable, no DOM |
| Trivia | `packages/trivia` | Static pt-PT JSON + types |
| Package manager | pnpm workspaces | |
| Tests | Vitest (unit), Playwright (e2e) | |
| CI | GitHub Actions | lint, typecheck, test |

Styling for v1: minimal CSS (or a tiny reset). No component library, no invented tokens. Animation libraries wait for the style guide.

Audio for v1: optional silent stubs behind the event hooks in §18. Do not block playability on sound.

---

## 4. Repository layout

```
apps/
  web/                      Next.js UI (TV, join, play, host)
  party/                    PartyServer Worker (wrangler.jsonc)
packages/
  protocol/                 Message types, view models, constants
  challenges/               ChallengeModule registry + 7 generators/scorers
  trivia/                   pt-PT MCQ pack + picker helpers
docs/                       This blueprint + historical notes
```

**Why this split:** protocol and challenges are imported by both `apps/party` (authoritative) and `apps/web` (render SVG / inputs from the same params). Parallel agents own different packages with a frozen interface from `packages/protocol`.

**Room server ownership:** `apps/party` is the only place that mutates scores, timers, and secrets.

Root scripts (once scaffolded): `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:e2e`, `pnpm dev` (web + party).

---

## 5. Client routes and roles

| Route | Role | Device |
| --- | --- | --- |
| `/` | Landing: “Criar sala” (TV) / “Entrar” | Any |
| `/tv` | Creates room, then redirects to `/tv/[roomCode]` | TV / laptop |
| `/tv/[roomCode]` | Broadcast display | TV / laptop |
| `/j/[roomCode]` | Join: nickname + avatar | Phone |
| `/play/[roomCode]` | Player controller | Phone |
| `/h/[roomCode]` | Host remote (`?k=` on first claim) | Host phone |

Roles: `tv` | `host` | `player`. A host who also plays holds **both** `host` and `player` on the same socket (or two logical seats bound to one `sessionToken` — pick one implementation and stick to it; recommended: one connection, `roles: ['host','player']`).

Unauthenticated sockets may only `CREATE_ROOM` (TV) or `JOIN` (player/host/tv reconnect).

---

## 6. Room state machine

Phases:

| Phase | Who acts | Exit |
| --- | --- | --- |
| `LOBBY` | Players join/pick avatar; host starts | Host `START` (≥1 connected player) |
| `ROUND_INTRO` | TV shows a next-up splash for the upcoming challenge (~5s) | Alarm |
| `ANSWERING` | Players submit; TV shows who locked in | All submitted **or** alarm **or** host skip |
| `REVEAL` | TV shows correct answer + deltas | Alarm or host next |
| `LEADERBOARD` | Standings | Alarm or host next |
| `PODIUM` | Final 1st/2nd/3rd | Host `PLAY_AGAIN` → `LOBBY` (scores zeroed, seats kept) or `END_GAME` |
| `PAUSED` | Overlay; timers frozen | Host `RESUME` returns to `pausedFrom` |

`PAUSED` is a real phase, not a flag hidden inside `ANSWERING`. On pause: store `pausedFrom`, `remainingMs = phaseEndsAt - now`, clear alarm. On resume: `phaseEndsAt = now + remainingMs`, set alarm.

Host `SKIP_ROUND` during `ROUND_INTRO` or `ANSWERING` jumps to `REVEAL` with current submissions (no-answer = 0). During `REVEAL`/`LEADERBOARD`, skip advances.

If the last connected player drops mid-round, the round continues; disconnected players score 0 for that round unless they reconnect and submit before the deadline.

Room TTL: if no sockets for **30 minutes**, DO may drop storage. Active games persist snapshots so a Worker restart can restore.

```
LOBBY → ROUND_INTRO → ANSWERING → REVEAL → LEADERBOARD ─┬→ ROUND_INTRO (next)
         ↑                                              └→ PODIUM → LOBBY (play again)
         └──────────── PAUSED (from any in-game phase) ─────────────┘
```

Default game length: **14 rounds** (see §12). Host does not pick a pack in v1.

---

## 7. Data models

Canonical types live in `packages/protocol`. Illustrative shapes:

```ts
type Role = 'tv' | 'host' | 'player';

type Phase =
  | 'LOBBY'
  | 'ROUND_INTRO'
  | 'ANSWERING'
  | 'REVEAL'
  | 'LEADERBOARD'
  | 'PODIUM'
  | 'PAUSED';

type ChallengeType =
  | 'count_objects'
  | 'balance_scales'
  | 'speed_math'
  | 'reaction'
  | 'memory_sequence'
  | 'odd_colour'
  | 'estimate_pct'
  | 'trivia';

type AvatarId =
  | 'raposa' | 'polvo' | 'cacto' | 'foguetão'
  | 'limão' | 'coruja' | 'bota' | 'cometa'
  | 'sardinha' | 'troféu' | 'nuvem' | 'dado';

interface PlayerPublic {
  id: string;
  nickname: string;
  avatarId: AvatarId;
  score: number;
  connected: boolean;
  isHostPlayer: boolean;
}

interface PlayerPrivate extends PlayerPublic {
  sessionTokenHash: string; // never broadcast
}

interface Submission {
  playerId: string;
  payload: unknown;          // validated per challenge
  receivedAt: number;        // server ms
  clientMeta?: { reactionMs?: number };
}

interface RoundState {
  index: number;             // 0-based
  type: ChallengeType;
  seed: string;
  difficulty: 1 | 2 | 3;
  startedAt: number | null;
  endsAt: number | null;
  submissions: Record<string, Submission>;
  lockedIn: string[];        // player ids, safe to broadcast
}

interface RoomState {
  roomCode: string;
  tvKeyHash: string;
  hostKeyHash: string;
  hostClaimed: boolean;
  hostPlays: boolean;
  phase: Phase;
  pausedFrom: Phase | null;
  phaseEndsAt: number | null;
  remainingMs: number | null;
  players: Record<string, PlayerPrivate>;
  gameIndex: number;
  round: RoundState | null;
  playlist: ChallengeType[];
  usedTriviaIds: string[];
  createdAt: number;
}
```

Secrets (`hostKey`, `tvKey`, raw `sessionToken`) are generated server-side, stored hashed, and sent **once** to the creating/joining client.

Room code alphabet (no `0/O`, `1/I`):

`23456789ABCDEFGHJKLMNPQRSTUVWXYZ` — 32 symbols, 4 characters.

---

## 8. Challenge module interface

`packages/challenges` exports a registry `Record<ChallengeType, ChallengeModule>`. Modules are pure: no I/O, no `Date.now()`, no `Math.random()` except via the provided RNG.

```ts
interface Rng {
  next(): number;            // [0, 1)
  int(min: number, max: number): number; // inclusive
  pick<T>(items: T[]): T;
  shuffle<T>(items: T[]): T[];
}

interface GenerateInput {
  seed: string;
  difficulty: 1 | 2 | 3;
  locale: 'pt-PT';
  playerCount: number;
}

interface ChallengeModule<TPrivate, TTv, TPhone, TAnswer> {
  type: ChallengeType;
  generate(input: GenerateInput, rng: Rng): {
    private: TPrivate;       // includes correct answer; server only
    tv: TTv;                 // SVG params / prompt; no answer
    phone: TPhone;           // input spec; no answer
    introMs: number;
    answerMs: number;
  };
  validate(private: TPrivate, payload: unknown): TAnswer | { error: string };
  score(private: TPrivate, answer: TAnswer, timing: {
    remainingMs: number;
    durationMs: number;
    receivedAt: number;
  }): { accuracy: number; points: number; detail: string };
  reveal(private: TPrivate): unknown; // safe to send at REVEAL
}
```

**Rules**

- `generate` must be deterministic for a given `seed`.
- TV payload is enough to render SVG with no extra fetch.
- Phone payload describes the control (`numeric`, `choice`, `sequence`, `grid`, `reaction`, `slider`).
- `validate` rejects malformed payloads; invalid ≠ wrong. Wrong answers are valid payloads with low accuracy.
- Scoring uses the shared formula in §13 unless the module documents a reaction-specific mapping onto `accuracy ∈ [0,1]`.

### 8.1 v1 types

| Type | TV | Phone input | Correctness |
| --- | --- | --- | --- |
| `count_objects` | Crowded emoji field shown for 6–8s, then hidden | Integer estimate | Relative closeness; full credit within ~5%, zero beyond ~60% |
| `balance_scales` | Visual emoji balance scales, no letters or grams | Integer | Exact small-integer answer from 1–2 scales |
| `speed_math` | Expression (`12 × 7`, `48 ÷ 6`, …) | Integer | Exact |
| `reaction` | “Quando ficar verde…” + later a shared green flash for spectators | Full-screen tap target; light turns green at scheduled local time | Reaction ms; early tap = penalty |
| `memory_sequence` | TV plays colour/symbol sequence | Pad matching the sequence alphabet | Longest correct prefix / full match |
| `odd_colour` | Grid of swatches, one slightly different | Tap cell index | Exact cell |
| `estimate_pct` | Area/dots filled | Slider 0–100 | Absolute error |
| `trivia` | Question + 4 options | 4 buttons | Exact option id |

**Generation notes**

- Count: 60–400 target emojis depending on difficulty, plus a few distractors; picture hides after 6–8s while answers stay open.
- Scales: emoji pans only, at most 6 items per pan, answers ≤ 12; d1 one direct multiple, d2 two chained scales, d3 two scales with a mixed pan.
- Math: +/− for d1, × for d2, mixed ÷ with integer results for d3. No trick unicode.
- Reaction: server sets `goAt` = now + random 2000–5000ms (seeded). Phone schedules local green. Window closes at `goAt + 3000ms`.
- Memory: length 3 / 4 / 6; alphabet of 4 symbols; TV playback 600ms per symbol.
- Odd colour: 3×3 / 4×4 / 5×5; delta in HSL lightness shrinks with difficulty; **TV only**.
- Estimate: filled fraction 10–90%; d1 nearest 10%, d3 any integer percent.
- Trivia: server picks unused id; options shuffled per round; used ids persist on the room across games.

Difficulty by round index (14-round game): rounds 1–4 → 1, 5–10 → 2, 11–14 → 3.

---

## 9. WebSocket protocol

Transport: JSON text frames. Every client message includes `v: 1`. Unknown types → `ERROR { code: 'UNKNOWN_INTENT' }`.

### 9.1 Client → server (intents)

| Intent | Payload | Who |
| --- | --- | --- |
| `CREATE_ROOM` | `{ hostPlays: boolean }` | TV (first socket) |
| `HELLO` | `{ role, roomCode, sessionToken?, hostKey?, tvKey? }` | All reconnects / joins |
| `SET_PROFILE` | `{ nickname, avatarId }` | Player |
| `HOST_ACTION` | `{ action, targetPlayerId? }` | Host |
| `SUBMIT_ANSWER` | `{ payload }` | Player |
| `REACTION` | `{ emoji }` | Player |
| `CLOCK_PING` | `{ t0 }` | All |
| `REQUEST_HOST_REISSUE` | `{}` | TV only |

`HOST_ACTION.action`: `START` \| `PAUSE` \| `RESUME` \| `SKIP_ROUND` \| `KICK` \| `END_GAME` \| `PLAY_AGAIN` \| `NEXT`.

### 9.2 Server → client (broadcasts)

| Event | Payload | Notes |
| --- | --- | --- |
| `WELCOME` | `{ role, sessionToken?, tvKey?, hostKey?, serverNow }` | Secrets only to the rightful client, once |
| `STATE` | Sanitized view for that role | On join, reconnect, phase change |
| `PLAYER_LOCKED_IN` | `{ playerId }` | No answer payload |
| `REACTION_BURST` | `{ playerId, emoji }` | Ephemeral; not stored |
| `CLOCK_PONG` | `{ t0, serverNow }` | |
| `ERROR` | `{ code, message }` | pt-PT `message` for UI |
| `KICKED` | `{ reason }` | |

Do **not** send `TIMER_TICK`. Send `phaseEndsAt` (server epoch ms) + `serverNow`. Clients render locally using clock offset.

### 9.3 Per-role sanitization

Never include in any pre-`REVEAL` view: correct answers, unused trivia answers, other players’ payloads, `hostKey`, `tvKey`, session tokens, RNG seeds that would allow regenerating the answer **if** the client also had the generator — **do not ship generator secrets**. Seeds may be sent (clients already have the module code); therefore **the answer must not be a trivial function of public params without solving**. Generators must put the answer only in `private`. For count/odd-colour, the TV SVG necessarily contains the visual information; that is accepted (players look at the TV). For math/trivia/scales, TV may show the puzzle; phones must not receive the numeric answer.

| Field | TV | Host | Player |
| --- | --- | --- | --- |
| Player list, scores, connected | yes | yes | yes |
| Who locked in | yes | yes | yes |
| Own submission | n/a | if hostPlays | yes |
| Others’ submissions | no until REVEAL | no until REVEAL | no |
| Challenge TV payload | yes | yes (optional mini) | no (phones look at TV) |
| Phone input spec | no | if hostPlays | yes |
| Reveal payload | REVEAL+ | REVEAL+ | REVEAL+ |
| Host controls | no | yes | no |
| Host QR / hostKey | until claimed | no | no |

During `ANSWERING`, TV shows locked-in avatars only.

### 9.4 Error codes

`ROOM_NOT_FOUND`, `ROOM_FULL` (cap 20 players), `NICKNAME_TAKEN`, `INVALID_NICKNAME`, `INVALID_AVATAR`, `NOT_HOST`, `BAD_PHASE`, `ALREADY_SUBMITTED`, `INVALID_ANSWER`, `RATE_LIMITED`, `UNAUTHORIZED`, `HOST_ALREADY_CLAIMED`.

---

## 10. Clock sync

Goal: countdowns agree within ~50ms; reaction green is fair.

1. On `WELCOME` and every 20s, client sends 5× `CLOCK_PING`. The open handler does not start a second burst.
2. Offset sample = `serverNow - t0 - rtt/2` with `rtt = t3 - t0` on the client.
3. Keep the median of the last 5 samples with `rtt < 250ms`. Discard outliers.
4. `serverNow ≈ Date.now() + offset`.
5. Before a `reaction` round, force a fresh 5-ping burst during `ROUND_INTRO`.

Reaction scheduling: server broadcasts `goAt` (server epoch). Phone sets green at `goAt - offset`. Phone measures `reactionMs = tapLocal - greenLocal`. Server accepts the submission if receive time is within `[goAt - 150ms, goAt + 3500ms]` after offset slack, and `reactionMs` is in `[0, 3000]` unless false start.

---

## 11. Auth, host flows, reconnection

### 11.1 Tokens

| Token | Issued to | Storage | Purpose |
| --- | --- | --- | --- |
| `tvKey` | Creating TV | TV `localStorage` | Reclaim display role |
| `hostKey` | TV at create; host phone at claim | Host `localStorage` | Authorize `HOST_ACTION` |
| `sessionToken` | Each player | Phone `localStorage` | Reclaim seat + score |

Compare hashes with a constant-time equality check. Tokens: 128-bit random, hex or base64url.

### 11.2 Host flows

1. TV `CREATE_ROOM { hostPlays }` → room code + `tvKey` + `hostKey`. TV shows player QR **and** host QR.
2. Host scans host QR (`/h/CODE?k=...`) → `HELLO { role:'host', hostKey }` → `hostClaimed = true`. TV hides host QR.
3. If `hostPlays`, host also submits nickname/avatar and receives a player seat.
4. Host starts when ≥1 player is connected (recommend ≥2 for a real party; do not hard-block 1 for testing).
5. Lost host phone: TV `REQUEST_HOST_REISSUE` (requires `tvKey`) → new `hostKey`, old key invalid, host QR shown again.
6. TV keyboard fallback (when display has a keyboard): `Space` pause/resume, `N` skip/next, `S` start, `E` end. Shortcuts send the same intents only if the TV socket holds `tvKey`. Treat as host-equivalent **only** for start/pause/skip/end, not kick (kick stays on the phone) — **unless** host is unclaimed; then TV may kick.

### 11.3 Reconnection

- `partysocket` reconnects with backoff (0.5s → 8s).
- On open, client always sends `HELLO` with stored tokens.
- Server marks `connected: true`, returns `STATE` for that role, restores seat.
- If `sessionToken` unknown (room expired), phone returns to join.
- Duplicate tab: newest socket wins; older socket gets `ERROR { code:'UNAUTHORIZED' }` and a “aberto noutro separador” screen.
- TV refresh: `HELLO` with `tvKey` restores display. Without `tvKey`, a second `/tv/CODE` is rejected while the original TV is connected; if original is gone, require `tvKey` still.

Players keep score while disconnected. Nickname stays reserved for the room lifetime.

---

## 12. Round playlist

Default 14-round playlist, shuffled with a game seed, constraints:

- Include each of the 7 generated types **at least once**.
- Include **3** trivia rounds.
- Remaining 4 slots: generated types, no type more than twice in one game.
- No two identical types in a row.
- Trivia not in the first round.

`PLAY_AGAIN` increments `gameIndex`, rebuilds playlist with a new seed, keeps `usedTriviaIds`.

---

## 13. Scoring

Shared formula (non-reaction):

```
accuracy ∈ [0, 1]
speed    = clamp(remainingMs / durationMs, 0, 1)
points   = round(1000 * accuracy + 400 * accuracy * speed)
```

No answer or timeout: `accuracy = 0`, `points = 0`.

| Type | accuracy |
| --- | --- |
| Exact types (math, odd colour, trivia) | 1 if correct else 0 |
| Count | `max(0, 1 - abs(guess-truth)/max(truth,1))` ; exact → 1 |
| Scales | 1 if exact else 0 (partial credit optional later) |
| Estimate | `max(0, 1 - abs(guess-truth)/25)` ; error ≥ 25 → 0 |
| Memory | `correctPrefixLength / sequenceLength` |
| Reaction | false start → 0; else `clamp(1 - (reactionMs-150)/850, 0, 1)` so 150ms→1, 1000ms→0 |

Speed bonus applies to reaction using remaining window after the tap. Ties on the podium: higher last-round points, then join order.

No negative scores in v1. No streak multiplier in v1 (parked with power-ups).

---

## 14. Error handling and logging

- Server: structured JSON logs `{ roomCode, phase, intent, playerId?, err }` to Workers logs. Never log raw `hostKey` / `sessionToken`.
- Client: toast in pt-PT from `ERROR.message`; reconnect banner “A religar…”.
- Invalid intent never throws the DO; catch, log, reply `ERROR`.
- Alarm handler must be idempotent (phase already advanced → no-op).

---

## 15. Security, anti-cheat, rate limits, nicknames

Threat model: friends in one room, curious DevTools, accidental double taps. Not a public ranked ladder.

- Answers never leave the server before `REVEAL` (except puzzle information that is the TV visual).
- `SUBMIT_ANSWER`: one accepted submission per player per round; further submits ignored (`ALREADY_SUBMITTED`).
- `REACTION`: max 2 / player / second; allowed emoji set only: `👏 😂 🔥 😮 ❤️ 🎉`.
- Intents: max 10 / connection / second; excess `RATE_LIMITED`. `CLOCK_PING` uses a separate 20 / second budget so clock sync cannot trip the gameplay limit.
- Room create: basic IP throttle at the Worker (e.g. 10 creates / IP / 10 min) to limit code squatting.
- Nickname: trim, NFKC, strip HTML/control chars, length 2–14, unique in room case-insensitively. Optional small pt-PT denylist; do not block the game on a huge filter.
- Avatar must be in the catalog.
- CORS / allowed origins: production web origin + Vercel preview pattern + `localhost`.
- Host actions without valid `hostKey` → `NOT_HOST`.

---

## 16. Performance (20 players)

- One DO per room; 21–22 sockets (TV + host + players). Well within DO limits.
- Broadcast `STATE` on phase changes, not on every lock-in (`PLAYER_LOCKED_IN` is tiny).
- SVG payloads: keep under ~20KB JSON. No photos.
- Reactions: fan-out emoji events; TV caps on-screen particles (e.g. 30).
- Challenge `generate` must finish in <10ms.

---

## 17. Testing strategy

**Unit (Vitest), required for every challenge module**

- Same seed → same `private` + views.
- `tv` / `phone` JSON does not contain the answer field.
- Known seeds: validate correct payload → accuracy 1; wrong → expected accuracy.
- Difficulty 1/2/3 stay within declared ranges.
- Scales systems are uniquely solvable (assert determinant / brute force).

**Protocol / state machine**

- Table-driven tests: each phase × intent → next phase or error.
- Pause freezes remaining time.
- Sanitizer snapshots: player view during `ANSWERING` has no reveal payload.
- Reconnect with token restores score.

**E2E (Playwright)**

- TV + host + 3 player contexts.
- Create room, join, start, one math round, reveal, podium, play again.
- Phone reload mid-lobby reclaims nickname.
- Host skip and pause.

CI runs unit + typecheck + lint on every PR. E2E on main and nightly; tonight’s critical path may run e2e locally if CI browsers are slow.

---

## 18. UI event hooks (style guide later)

Emit DOM `CustomEvent`s on `window` (and/or a tiny bus) without implementing the visual design:

`quiz:phase`, `quiz:tick`, `quiz:lockin`, `quiz:reveal`, `quiz:score`, `quiz:leaderboard`, `quiz:podium`, `quiz:reaction`, `quiz:pause`.

Sound and charts subscribe later. v1 UI: system fonts, high contrast, large tap targets, pt-PT copy.

Copy examples: “Criar sala”, “Entrar”, “À espera do anfitrião”, “Já respondeste”, “Pausa”.

---

## 19. Deployment

| Target | Web | Party |
| --- | --- | --- |
| Local | `localhost:3000` | `wrangler dev` `:8787` |
| Preview | Vercel Preview | `wrangler deploy --env preview` → `*.workers.dev` |
| Production | Vercel Production | `wrangler deploy --env production` **only after Ricardo approves** |

Env vars:

- Web: `NEXT_PUBLIC_PARTY_HOST` (party host, no protocol).
- Party: `ALLOWED_ORIGINS` (comma-separated).

Vercel preview URLs must be allowed on the preview Worker (pattern or updated list). Production CORS is the production web origin only.

Hibernation: off in v1 (`hibernate: false`). Snapshot key `room` in DO storage.

---

## 20. Dev workflow

1. `pnpm install`
2. `pnpm dev` — Next + Wrangler
3. Open `/tv`, join from phone browsers on the same LAN (use the machine’s LAN IP, not `localhost`, for phones)
4. `pnpm lint && pnpm typecheck && pnpm test`

GitHub Actions: install pnpm, lint, typecheck, unit tests. No production deploy job without a manual approval environment.

Agents: one work unit per branch; do not edit another unit’s owned paths; depend on `packages/protocol` types merged first.

---

## 21. Parked features — extension points

Keep these fields optional / unused so later work does not rewrite the state machine:

- `Player.wagerPct`, phase `WAGER` before `ROUND_INTRO`
- `Player.powerUps[]`
- Challenge type `bluff` / `stop_timer`
- `phone.locale` override
- Post-game export (would need storage; out of scope)

Do not implement them in v1.
