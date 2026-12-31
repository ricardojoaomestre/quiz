# Decision log (ADR-style)

Concise record of architecture choices for v1. Product decisions from Ricardo stay unless listed as an open question in [architecture.md](./architecture.md). Implementation defaults below were chosen so agents can ship tonight without waiting.

Format: **decision** — context — alternatives — trade-off.

---

## D1. Room server: PartyServer on Cloudflare, not hosted PartyKit

**Decision:** One Durable Object per room code, implemented with **PartyServer** (`partyserver` / `partysocket`), deployed with Wrangler to Ricardo’s Cloudflare account.

**Context:** Alignment named “PartyKit room server on Ricardo’s Cloudflare account”. Hosted PartyKit and `npx partykit deploy` shut down on 23 Oct 2026. PartyServer is the maintained successor with the same room/WebSocket model.

**Alternatives:** Raw Durable Objects (more boilerplate); Node + Socket.IO on Fly/Railway (always-on process, extra host); Supabase Realtime (not a server-authoritative game loop); Vercel WebSockets (duration caps, no sticky memory).

**Trade-off:** Wrangler/DO learning curve vs a platform that can no longer deploy. Confirm Cloudflare credentials (open question 1).

---

## D2. Keep the Vercel + Cloudflare split

**Decision:** Next.js UI on Vercel; authoritative sockets on Cloudflare.

**Context:** Vercel can now accept WebSockets, but connections die at function max duration and are not a shared in-memory room. A 15-minute game with reconnecting phones needs a sticky actor.

**Alternatives:** Host everything on Cloudflare (Pages + Worker) — fewer vendors, but alignment chose Vercel for the frontend.

**Trade-off:** Two deploy targets and CORS/env wiring vs fighting Vercel’s connection model.

---

## D3. Generated challenges as the core, trivia as seasoning

**Decision:** Seven seedable challenge modules + a small static pt-PT trivia pack.

**Context:** Pivot from a static question bank so games do not repeat across a night.

**Alternatives:** Only trivia (repeats, content grind); runtime AI questions (latency, cost, moderation, not agreed).

**Trade-off:** Engineering time on generators vs writing hundreds of questions. Tests pin seeds.

---

## D4. SVG on the TV, no photos, no runtime AI

**Decision:** Server generates params; TV renders SVG; phones get input specs.

**Alternatives:** Photos (licensing, load, colour); canvas-only; per-phone visuals.

**Trade-off:** Less pictorial richness vs instant loads and identical stimulus. Odd-colour-out **must** be TV-side (phone calibration). See open questions 3–4.

---

## D5. No runtime AI

**Decision:** All v1 content is procedural or static JSON.

**Trade-off:** Less “magic” copy vs predictable latency, offline-friendly generation, and no API keys on the party path.

---

## D6. Reaction timing on the phone, scored with a server window

**Decision:** Clock-sync, server `goAt`, phone measures `reactionMs`, server rejects impossible reports and false starts.

**Alternatives:** Server-only timing (includes network + render delay, unfair); honour client blindly (trivial cheat).

**Trade-off:** Fairness on mixed phones vs a determined cheater. Acceptable for a living-room party.

---

## D7. Host phone remote + TV keyboard fallback

**Decision:** One-time host QR with `hostKey`; host may also play; TV can reissue; keyboard shortcuts if the display has a keyboard.

**Alternatives:** TV-only controls (Ricardo would need to walk to the laptop); host always plays (not agreed).

**Trade-off:** Host QR leakage if photographed — mitigated by hide-after-claim and reissue.

---

## D8. No application database

**Decision:** In-memory DO state + snapshot to DO storage for crash restore. No Postgres/Redis.

**Alternatives:** Persist games for history (parked).

**Trade-off:** A 30-minute empty room disappears; tonight’s party does not need accounts or GDPR-heavy storage.

---

## D9. Monorepo: `apps/web`, `apps/party`, `packages/protocol|challenges|trivia`

**Decision:** pnpm workspaces as above.

**Alternatives:** Single Next app + API routes (cannot host the room actor); two repos (slows shared types).

**Trade-off:** Workspace setup once vs parallel agents colliding in one `src/` tree.

---

## D10. Scoring formula (default)

**Decision:**

```
points = round(1000 * accuracy + 400 * accuracy * speed)
speed  = remainingMs / durationMs
```

Accuracy mappings per type are in architecture §13. No negative scores, no streaks in v1.

**Alternatives:** Kahoot-style 0–1000 speed-only; placement points; wager multipliers (parked).

**Trade-off:** Simple to explain on the TV vs richer catch-up mechanics later.

---

## D11. Timer lengths (default)

| Slice | Duration |
| --- | --- |
| `ROUND_INTRO` | 5s |
| Count objects | 20s |
| Balance scales | 25s |
| Speed math | 12s |
| Reaction | 2–5s wait + 3s window |
| Memory | playback + 15s input |
| Odd colour | 12s |
| Estimate % | 15s |
| Trivia | 15s |
| `REVEAL` | 6s |
| `LEADERBOARD` | 5s |
| `PODIUM` | until host |

Host skip/next can cut reveal and leaderboard short. Pause freezes the active timer.

**Trade-off:** 14 rounds × (~3+15+6+5)s ≈ 7 minutes of overhead + answering ≈ 12–15 minutes total.

---

## D12. Difficulty curve (default)

Rounds 1–4 easy, 5–10 medium, 11–14 hard. Generators take `difficulty: 1|2|3`.

**Trade-off:** Predictable party arc vs per-player adaptive difficulty (too much for v1).

---

## D13. 14-round playlist

**Decision:** 14 rounds, all 7 generated types at least once, 3 trivia, no type more than twice, no immediate repeat.

**Trade-off:** Fits ~15 minutes. Host cannot yet pick length (keeps lobby small).

---

## D14. Hibernation off, alarms for deadlines, storage snapshots

**Decision:** v1 `hibernate: false`; phase ends via DO alarms; snapshot room JSON on phase change.

**Alternatives:** Full hibernation (must serialize everything, easy to drop timers).

**Trade-off:** Slightly higher DO duration cost vs lost games if the isolate sleeps.

---

## D15. Minimal UI + event hooks

**Decision:** Functional pt-PT UI; `quiz:*` events for later animation/sound/charts. No design system until Ricardo’s style guide lands.

**Trade-off:** Tonight looks plain; avoids throwaway visual work.

---

## D16. Preview freely, production only with approval

**Decision:** Vercel previews and a preview Worker are allowed. Production deploy waits for Ricardo.

---

## D17. Room codes

**Decision:** 4 chars from `23456789ABCDEFGHJKLMNPQRSTUVWXYZ`. Retry on collision with a live room.

**Alternatives:** 6-char codes (safer, worse to type); words (locale issues).

---

## D18. sessionToken in localStorage

**Decision:** `localStorage` (survives tab discard better than `sessionStorage` for phone lock). Bind token to room code.

**Trade-off:** Token remains on a shared phone until site data is cleared — acceptable without accounts.

---

## D19. TV creates the room with one OK press

**Decision:** `/tv` shows a single D-pad-focusable **Ligar o ecrã** button. After that press the TV creates the room with `hostPlays: false`. The host phone can toggle **Também jogo** in the lobby (`SET_HOST_PLAYS`).

**Context:** Tonight the display may be a smart-TV browser. The TV must not need a hostPlays form. Host controls stay on the phone.

**Trade-off:** One extra host intent vs making the TV UI interactive.

---

## D20. Smart-TV friendly TV bundle

**Decision:** TV pages target Chromium 69+ / Safari 12, use cheap SVG, large 1080p type, no animation libraries, and reconnect with `HELLO` + `tvKey` on every socket open. Keyboard shortcuts stay a laptop fallback.

**Trade-off:** Next.js client runtime may still be newer than some 2016–2018 TV engines; laptop HDMI remains the fallback.

---

## D21. Short game flag for e2e

**Decision:** `QUIZ_SHORT_GAME=1` runs 3 short rounds so Playwright can finish a full game quickly. Default remains 14 rounds.

---

## D22. Extra protocol items

**Decision:** Added error `ROOM_EXISTS` for create-on-collision, and intent `SET_HOST_PLAYS` for the host phone.

---

## D23. Connection throttle is loose

**Decision:** The Worker allows 200 socket upgrades per IP per 10 minutes. A 10-create cap on every connect blocked normal lobby joins and reconnects.

---

## D24. Host reclaim after Worker restart

**Decision:** Room snapshots keep `hostKeyHash`. After a restart the host phone reconnects with the `hostKey` already in `localStorage`. No new QR is required unless the host lost that key.

**Trade-off:** The TV cannot redraw the original host QR after restart, because the raw key is not stored. Reissue remains available.

---

## D25. Static `/tv-lite.html` fallback

**Decision:** Next.js 16 client chunks still contain `?.` and `??`, which Chromium 69 cannot parse. `/tv` stays the default. Older TV browsers can open `/tv-lite.html`, a static ES5 page with native WebSocket and no React runtime. The lobby shows the player join QR, and the host QR while it is visible, as PNG images from `/api/qr`, because those browsers cannot be trusted to draw a QR on canvas.

**Trade-off:** Lite TV shows the join URL and host URL as text instead of QR codes.

**Trade-off:** Weaker squat protection vs a playable 8–20 phone room.

---

## D26. One shared room socket per browser tab

**Decision:** `connectRoom` reuses one PartySocket per room code in the tab. Client-side navigation (`/tv` → `/tv/CODE`, `/j/CODE` → `/play/CODE`) keeps that socket. Clock pings start on `WELCOME` only, not also on `open`. `CLOCK_PING` has its own rate-limit bucket so a sync burst cannot return `RATE_LIMITED` during join.

**Trade-off:** A 1s close grace period keeps the socket alive across route changes; a full page unload still drops it.

---

## D27. Balance scales are emoji pans, not letter equations

**Decision:** After a live playtest, `balance_scales` shows balanced pans of emojis. Difficulty 1 is one direct multiple, difficulty 2 chains two scales, difficulty 3 uses a mixed pan. The question is pt-PT such as “Quantas 🍌 pesam o mesmo que 2 🍎?”. Answers stay at or below 12, pans stay at or below 6 items, and tests assert a unique integer answer. The 25s timer stays.

**Trade-off:** The puzzle is easier to read from the sofa, and less of a general linear-system challenge.

---

## D28. Count is a timed crowd estimate

**Decision:** `count_objects` now asks “Quantos 🎈 estão no ecrã?” with about 60–400 overlapping items. The TV shows the picture for 6–8s, then hides it while phones still accept a guess. Scoring uses relative error: full accuracy within 5%, zero at 60% or worse, with a small speed bonus. Reveal shows the true count and the closest player(s).

**Trade-off:** Players estimate instead of counting, which matches the estimate-percentage round that already played well.

---

## D29. PopQuiz Live visual system

**Decision:** TV, phone, and host screens follow `docs/partyquiz_live_style_guide_v4.md`: light canvas, QR-card borders, Fredoka and Plus Jakarta Sans, and capsule mascots. A character is stored as `avatarId` `colour-accessory`. Sound is synthesized with the Web Audio API and unlocks on “Ligar o ecrã”. Parked modes and the phone-frame bezel stay out.

TV is a 10-foot layout for 1920×1080 and 1280×720: about 5% safe margin, a large room code only in the lobby, and a compact code once a round starts so the question stays readable from the sofa. The lobby QR, timer ring, vote bars, and podium scores are sized for a sofa 3–4 m away. Count reveals keep the true number and the number line with mascot markers; the crowd picture is not repeated, because it pushed the markers off the screen. The correct trivia option is marked in words and with a mint track, not colour alone. The winner’s crown rocks in place so it stays readable instead of spinning edge-on.

Phone layouts start at 360×640: 52px tap targets, a primary action pinned above the home indicator, a short identity bar, and a two-column accessory grid so labels stay on one line. `viewport-fit=cover` keeps content clear of notches. The play screen keeps the bottom inset so the submit button does not cover the answer field. Score, round labels, and picker captions use the primary text colour, because slate-500 captions disappear in a dark living room. Host lobby shows the player list, with Start pinned in the thumb zone; round controls appear once the game begins, and Play again appears only on the podium. Trivia reveals keep every player's round score on screen at 1280×720. Coral, sunshine, and mint choices use dark type so the labels stay readable from the sofa. Balance scales keep the drawing’s aspect ratio and grow with the stage, and a crowded solution pan wraps onto a second row so every emoji stays inside the pan. Phone slider and colour rounds repeat the prompt above the control. Challenge prompts sit in the centre of the TV stage so the question is the first thing read from the sofa. On a numeric reveal the answer stays left and the number line sits in its own band above the round scores, with the true value under the line, so mascot markers never cover the answer or the scores from the sofa. The crowd picture is sized to leave the player row visible, including on 1280×720. The TV start card is centred. Phone home and the host remote keep the primary action in the thumb zone. Phone prompts repeat the TV question for trivia, count, percent, and quick maths, so a player can answer without looking up. A 4×4 colour pad uses four columns, and on a short phone the reaction row yields so every cell stays on screen. Podium scores stay on one line. Round results sit in separate cards so names and points stay readable from the sofa. On a scales reveal the drawings sit in a row above the number line, so the mascot markers do not cover the pans. The colour grid on the reveal stays large enough to read from the sofa, and every player's round score stays on screen at 1920×1080 and 1280×720. The live colour grid, percent dots, and crowd picture use the spare stage height so a lightness difference and a dense field stay readable from 3–4 m, including at 1280×720. Trivia vote tracks stay thick enough to compare from the sofa. On a scales reveal the lifted mascot markers sit below the solution pan. The character picker fits a 360×740 phone without scrolling past the pinned Entrar button. A scales reveal keeps every player's round score on screen at 1920×1080. Reaction and memory reveals put the results in the middle of the stage, large enough to read from the sofa. Podium confetti falls behind the score cards so the numbers stay readable. During a round the TV and phone show a challenge chip and a round progress bar, and the room code shrinks to a corner badge; the large code stays in the lobby. Background blobs drift slowly with transform-only motion, and they stay still when the player asks for reduced motion or the screen is an older smart TV. A numeric answer focuses the number field and puts Enviar on the same row. Phone reactions sit behind one small button so they never compete with the answer controls. The five-second gap before each round is a next-up splash: the upcoming challenge icon, colour, and label, plus `Ronda N/14` and the same circular timer ring used in the round.

**Trade-off:** A rocking crown is easier to read from the sofa than a full spin. `/tv-lite.html` gets the palette and type fallback only, without the full animation set. Its lobby QR codes are server-rendered PNGs shown with `<img>`.
