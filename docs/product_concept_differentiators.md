# Project Concept: Next-Gen TV + Mobile Party Quiz Game

## 1. Core Vision
A browser-based, "Jackbox-style" multiplayer quiz game displayed on a **TV screen** where players join instantly using their **smartphones** via a QR code or 4-letter room code.

### Key Constraints & Advantages
- **Zero App Store / iOS Credentials Needed:** 100% web-based (desktop/smart TV browser + mobile browser).
- **Zero Accounts / GDPR Minimalism:** No emails, no passwords, no persistent user profiles. Players join with temporary nicknames; all game state lives in memory for the duration of the session and is wiped afterward.
- **Zero-Cable Host Mode:** The TV opens the display view; the host can control the game (start, pause, skip, reveal) from a separate **Host Remote** on their own phone.

---

## 2. Market Landscape (What Already Exists)
Basic multiple-choice trivia is heavily saturated by tools that feel like PowerPoint slides with buzzers:
- **Kahoot! / AhaSlides:** Great for classrooms/corporate meetings, strong presenter views, but feel sterile rather than like a party game.
- **Crowdpurr:** Stable for live events/brands, split TV/host views, expensive for casual play.
- **Quizshow.io:** Strong variety of question formats (Connections, Buzzer, Clues, Emoji Charades, Outbiddery).
- **TriviaMaker:** Familiar TV show formats (Jeopardy-style grid, Wheel, Family Feud-style list).
- **PollSlide / LoopSlide:** Passive bar/venue auto-looping trivia with per-phone translation.

**Our Opportunity:** Build a fast, tactile, high-energy **party game** driven by risk/reward, social friction, and broadcast-style presentation.

---

## 3. Differentiating Features (How Ours Stands Out)

### A. Risk, Bluffing & Strategy
- **Confidence Wagering:** Before seeing options (or before the reveal), players bet 10%–100% of their current points.
- **Mario-Kart-Style Power-Ups:** Catch-up mechanics for trailing players:
  - *50/50*: Removes two wrong options on their phone.
  - *Shield*: Protects a streak on a wrong answer.
  - *Sabotage*: Temporarily scrambles a rival's buttons or shaves 3 seconds off their timer.
- **Bluff & Lie Rounds:** Players type a believable fake answer on their phone. Everyone votes on which option is the truth—points awarded for spotting the truth *and* tricking friends.
- **Sealed Bidding ("Closest Without Going Over"):** Numerical trivia with secret slider/number inputs.

### B. Beyond 4 Multiple-Choice Buttons (Tactile Phone Inputs)
- **Sliders & Dials:** For years, temperatures, distances, or prices.
- **Timeline Drag-to-Order:** Sort 4 historical or pop-culture events chronologically.
- **Progressive Reveal ("Clues"):** Start with a pixelated image, short audio snippet, or single cryptic clue. Point values tick down in real time; players lock in early for higher risk/reward.
- **Split-Screen Information:** Distribute partial clues across different phones in team mode to force players to talk out loud.

### C. Room Energy & Social Friction
- **Live Phone Reactions:** Between questions or during reveals, players can tap floating emojis or soundboard buttons (airhorn, gasp, boo) that briefly pop up on the TV.
- **Crowd-Prediction Rounds:** Subjective prompts (*"What will most people in this room pick?"*) where the majority vote is the winning answer.
- **Asymmetric Roles ("The Mole"):** Secretly assign one player per round as a saboteur/double-agent.

### D. Real-World Polish
- **Broadcast-Grade Web Audio:** Synthesized countdown tension loops, buzzer hits, and reveal fanfare using the Web Audio API (no bulky asset loading).
- **Per-Phone Auto-Translation:** TV displays the host's language; players can optionally toggle their phone view to their preferred language.

---

## 4. Monetization Options (No Complex Accounts Required)
- **One-Time "Party Pass":** Free for small groups/basic pack; pay a small one-time fee (e.g., $4.99 for a 48-hour unlocked room code with custom decks and up to 50 players).
- **Theme / Question Pack Unlocks:** Sell curated, witty, or niche packs (90s Nostalgia, Tech/Dev Trivia, Adult Party Mode) via Stripe Checkout returning a redeemable room token.
- **Venue / Bar Mode License:** Simple monthly or annual key for pubs/cafes running automated looping trivia with custom logo overlays.

---

## 5. MVP Scope (Version 1 Checklist)
1. TV Display View (Lobby with QR code + room code, Question Screen, Reveal/Leaderboard, Final Podium).
2. Mobile Player Controller (Nickname entry, 4-button choice, Slider input, Live Emoji reaction bar).
3. Mobile Host Remote (Start game, Next/Reveal, Skip, Kick player).
4. Core Game Loop with **3 Question Types** (Multiple Choice, Closest Number Slider, Confidence Wager round).
5. In-memory WebSocket room sync with automatic reconnect if a phone locks or refreshes.
6. Synthesized Web Audio sound effects (lobby tick, answer lock, countdown, reveal).