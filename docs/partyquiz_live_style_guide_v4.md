# Style Guide: PopQuiz Live (v4 — Mentimeter + QR-Card Aesthetic)

## 1. Visual Direction & Vibe

**"Clean Goofy Broadcast"** — A bright, daylight-first, Mentimeter-inspired party quiz aesthetic paired with expressive, squash-and-stretch SVG mascots and a **uniform QR-code-card border system**.

* **No Heavy Brutalism:** Replaces thick, uneven bottom-border lips with crisp, uniform `1.5px` borders, soft rounded corners, and gentle diffuse shadows.
* **Living-Room Legibility:** High-contrast typography and distinct chromatic cards designed to read cleanly from a TV across the room and stay effortless on a phone.
* **Playful Personality:** Animated mascots, subtle floating background geometry, suspense drumrolls, and dual-side party popper celebrations.

## 2. Color Palette (Light-Canvas First)

### Surfaces & Borders

| Role | Hex / CSS | Usage |
| :--- | :--- | :--- |
| **Canvas Base** | `#F7F8FC` | Primary background for TV and phone controller views. |
| **QR Card Surface** | `#FFFFFF` | Default elevated container for banners, charts, stats, and cards. |
| **Soft Well** | `#F8FAFC` / `slate-50` | Recessed chart stages, number-line tracks, and waiting-room tiles. |
| **Card Border** | `1.5px solid #E2E8F0` | Uniform hairline border across cards and interactive controls. |
| **Card Shadow** | `0 4px 16px rgba(15, 23, 42, 0.055)` | Soft diffuse elevation (lifts to `0 8px 20px` on hover). |

### Brand & Semantic Accents

| Role | Hex | Usage |
| :--- | :--- | :--- |
| **Cobalt** | `#3B5BDB` | Primary brand accent, active screen pills, Option B, leaderboard bars. |
| **Coral** | `#FF6B6B` | Option A, bluff/lie tags, countdown warnings (`<= 5s`), wrong-answer shakes. |
| **Sunshine** | `#FFD43B` | Option C, crowns, #1 pedestal, party-popper triggers, bold wager states. |
| **Mint** | `#20C997` | Option D, correct reveal highlights, positive rank deltas (`↑`), lock confirmations. |
| **Grape** | `#845EF7` | Bluff & Lie mode accents, round badges, floating background accents. |
| **Sky** | `#38BDF8` | Slider rounds, secondary mascot accents, gradient endpoints. |

### Typography Colors

* **Primary Heading / Score:** `#0F172A` (`slate-900`)
* **Body / Secondary:** `#64748B` (`slate-500`)
* **Muted / Captions:** `#94A3B8` (`slate-400`)

## 3. Typography

Loaded from Google Fonts with `font-display: swap`:

* **Display / Headings / Room Code / Buttons:** `Fredoka` (500, 600, 700) — Rounded, friendly, and unmistakable on TV.
* **UI / Badges / Labels:** `Plus Jakarta Sans` (500, 600, 700, 800) — Crisp readability on mobile screens.
* **Scores / Timers / Years:** `tabular-nums` on all numeric readouts so counters and countdowns never jitter horizontally.

## 4. Component Rules (The QR-Card Standard)

* **`.qr-card`:** Always use `1.5px solid #E2E8F0` and soft shadow; avoid mixing thick bottom borders with thin side borders.
* **`.qr-btn`:** Uniform border + hover lift (`translateY(-2px)`) + press compression (`scale(0.96)`). Semantic buttons may tint their border/shadow softly to match their fill (e.g., `rgba(59, 91, 219, 0.28)`).
* **Mobile Phone Frame:** Keep a dark hardware bezel (`#0F172A`, `rounded-[2.6rem]`) framing the light `#F7F8FC` controller canvas so paired previews feel tangible.

## 5. Mascot System (SVG Characters)

* **Proportions:** Rounded capsule body with soft ground shadow, blush cheeks, blinking eyes, and a friendly curve mouth.
* **Accessories:** Swappable overlays (`glasses`, `hat`, `headphones`, `crown`, `bowtie`, `none`) paired with the 6-color mascot palette.
* **Idle & Hover Motion:** Gentle squash-and-stretch breathing (`char-breath`), entrance pop (`char-pop`), and hover wiggle (`char-wiggle`).

## 6. Screen Architecture & Motion Choreography

1. **Lobby:** Pulsing QR glow, 4-digit room code, live character grid, emoji reactions, and **Start Game**.
2. **Multiple Choice:** Circular SVG timer ring, animated vertical vote bars with peeking player dots, wager toggle (`x1 Safe` / `x2 Bold`), reveal crown + wrong-column shake.
3. **Slider Guess:** Gradient number line (`1970–2020`), sliding mascot markers, `1991` reveal flag, and crown highlight on the closest guess.
4. **Timeline Sort:** Chronological TV cards paired with `↑` / `↓` phone reordering and snap-to-order reveal.
5. **Bluff & Lie:** Two-phase flow (write a fake definition → vote on the truth) with liar-exposure badges and laugh-bounce cards on reveal.
6. **Rankings (Suspense Leaderboard):** Drumroll shake (`drumroll-shake`), spring-animated rows (`lb-row`), rank delta pills (`+2 ↑`, `-1 ↓`), progress bars, and a personal rank card on the phone.
7. **Finale (Winner Podium):** Rotating starburst rays, 1st/2nd/3rd pedestals, spinning crown halo, and champion stats on the phone.