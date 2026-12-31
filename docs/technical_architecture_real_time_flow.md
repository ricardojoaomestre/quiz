# Technical Architecture: TV + Mobile Web Quiz Game

## 1. Design Principles
- **Ephemeral, In-Memory State:** Zero traditional SQL/NoSQL database needed for gameplay. All active room state lives in memory inside a stateful WebSocket room instance and is garbage-collected when the session expires.
- **Server-Authoritative Game Loop:** Clients (TV and phones) only send *intents* (e.g., `SUBMIT_ANSWER`, `USE_POWERUP`, `HOST_NEXT`). The room server validates timers, calculates scores, and broadcasts sanitized views.
- **Reconnection-First:** Mobile browsers aggressively sleep tabs. Every player receives a lightweight `sessionToken` stored in `sessionStorage`/`localStorage` to seamlessly reclaim their seat and score on reconnect.

---

## 2. Recommended Tech Stack
- **Frontend (Single Web App with 3 Routes):** React / Next.js / SvelteKit + Tailwind CSS + Framer Motion (for TV podium/reveal animations).
- **Real-Time State Engine (Pick One):**
  - **PartyKit (Cloudflare Durable Objects):** Best developer experience; each 4-letter room code maps cleanly to one isolated stateful room instance with built-in WebSocket hibernation.
  - **Node.js + Socket.IO / `ws`:** Easy to self-host on a single VPS (Fly.io, Railway, Render).
  - **Supabase Realtime / Presence:** Works if you want managed infrastructure without writing a custom WebSocket server.
- **Audio:** Native **Web Audio API** (synthesized tones/SFX) + optional lightweight MP3 loops for lobby music.
- **QR Code Generation:** Client-side SVG generator (`qrcode.react` or `qrcode`).

---

## 3. Application Routes (3 Client Roles)

| Route | Device | Purpose |
| :--- | :--- | :--- |
| `/tv` (or `/host/display/:roomCode`) | Smart TV / Laptop HDMI | Read-only broadcast view: QR code, player lobby avatars, question prompt, ticking timer, live reaction overlays, animated leaderboard/podium. |
| `/join` & `/play/:roomCode` | Player Smartphones | Touch-optimized controller: nickname entry, dynamic input UI (multiple choice, slider, text bluff, timeline sort), power-up tray, emoji reaction bar. |
| `/remote/:roomCode` | Host Smartphone | Private backstage controller (authenticated via a secret `hostKey` generated when the TV creates the room): Start, Pause, Force Reveal, Next Question, Skip, Kick Player. |

---

## 4. Core State Machine (Room Lifecycle)

Each room progresses strictly through these phases:
1. `LOBBY`: Displays QR code + 4-letter code. Players join and pick nicknames. Host selects question pack/settings and presses **Start**.
2. `WAGER` *(optional per round)*: Players lock in a point wager (10%–100%) before seeing the question or options.
3. `QUESTION_INTRO`: 2–3 second TV animation announcing question type/category.
4. `ANSWERING`: Timer runs on server. Players submit answers (and optionally trigger power-ups). TV shows *who* has locked in without revealing *what* they picked.
5. `REVEAL`: Server stops timer, calculates score deltas, streaks, and sabotage effects. TV reveals the correct answer, answer distribution chart, and highlights big movers.
6. `LEADERBOARD`: Animated standings after every question (or every 3 questions).
7. `PODIUM`: Final 1st / 2nd / 3rd celebration + option to play again with the same players.

---

## 5. Data Models (In-Memory TypeScript Interfaces)

```ts
type Role = 'TV' | 'HOST' | 'PLAYER';

type Phase =
  | 'LOBBY'
  | 'WAGER'
  | 'QUESTION_INTRO'
  | 'ANSWERING'
  | 'REVEAL'
  | 'LEADERBOARD'
  | 'PODIUM';

interface Player {
  id: string;              // Persistent per-session UUID
  nickname: string;
  avatarColor: string;
  score: number;
  streak: number;
  connected: boolean;
  powerUps: ('50_50' | 'SHIELD' | 'SABOTAGE')[];
  activeEffects: ('SHIELDED' | 'SCRAMBLED')[];
}

interface Submission {
  playerId: string;
  value: string | number | string[]; // Choice ID, slider number, bluff text, or ordered array
  wagerPct?: number;
  submittedAt: number;               // Server timestamp for speed bonuses
}

interface RoomState {
  roomCode: string;        // e.g., "K7QM" (exclude confusing chars like 0/O, 1/I)
  hostKey: string;         // Secret token for the host phone remote
  phase: Phase;
  players: Record<string, Player>;
  currentQuestionIndex: number;
  phaseEndsAt: number | null;
  submissions: Record<string, Submission>;
  settings: {
    allowReactions: boolean;
    powerUpsEnabled: boolean;
    timePerQuestionSec: number;
  };
}
```

---

## 6. WebSocket Protocol (Events)

### Client -> Server (Intents)
- `JOIN_ROOM`: `{ role, roomCode, nickname?, sessionToken?, hostKey? }`
- `HOST_ACTION`: `{ action: 'START' | 'NEXT' | 'REVEAL' | 'PAUSE' | 'KICK', targetPlayerId? }`
- `SUBMIT_WAGER`: `{ wagerPct: number }`
- `SUBMIT_ANSWER`: `{ value: any }`
- `USE_POWERUP`: `{ type: '50_50' | 'SHIELD' | 'SABOTAGE', targetPlayerId?: string }`
- `SEND_REACTION`: `{ emoji: string }` (rate-limited server-side, e.g., max 2/sec per player)

### Server -> Client (Broadcasts)
- `STATE_SYNC`: Full sanitized `RoomState` snapshot (sent on join/reconnect and phase transitions). **Important:** Strip the `correctAnswer` field until `phase === 'REVEAL'`.
- `PLAYER_LOCKED_IN`: `{ playerId }` (lets the TV light up player avatars immediately without sending the whole state).
- `REACTION_BURST`: `{ playerId, emoji }` (ephemeral, never stored in state; rendered as floating particles on the TV).
- `POWERUP_EFFECT`: `{ targetPlayerId, effect }` (triggers UI scramble on the targeted phone).
- `TIMER_TICK`: Optional fallback; preferred approach is sending `phaseEndsAt` server timestamp once so clients render smooth local countdowns.

---

## 7. Security, Stability & Anti-Cheat Basics
- **No Cheating via DevTools:** Never send `correctAnswer` or bluff authorship to clients before `REVEAL`.
- **Nickname Sanitization:** Strip HTML, enforce max length (e.g., 14 chars), and optionally run a lightweight client/server profanity list.
- **Rate Limiting:** Throttle `SEND_REACTION` and `SUBMIT_ANSWER` to prevent button-mashing floods from spiking WebSocket egress.
- **Question Packs as Static JSON:** Host question packs as static JSON files (or CDN-hosted blobs) loaded by the room server when a game starts—fast, cheap, and easy to edit without a CMS.
- **Clock Drift Handling:** On `STATE_SYNC`, include `serverNow: Date.now()` so clients compute `clockOffset = serverNow - Date.now()` for accurate countdown sync across devices.