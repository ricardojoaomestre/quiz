# Quiz

Party quiz: one TV/laptop display, phones join with a QR or 4-letter code, host controls from a phone.

**Blueprint:** [docs/architecture.md](./docs/architecture.md) · [docs/decisions.md](./docs/decisions.md) · [docs/roadmap.md](./docs/roadmap.md) · [docs/deploy.md](./docs/deploy.md)

## Run locally

```bash
pnpm install
pnpm dev
```

This starts the Next.js app on port 3000 and the PartyServer Worker on port 8787.

1. Open [http://localhost:3000/tv](http://localhost:3000/tv) on the display and press **Ligar o ecrã** (TV remote OK, or click). If the TV browser cannot run the Next.js bundle, use [http://localhost:3000/tv-lite.html](http://localhost:3000/tv-lite.html).
2. Host scans the host QR (or opens `/h/CODE?k=...`).
3. Players scan the player QR or open `/j/CODE`.

On a LAN, use the laptop IP instead of localhost so phones can reach both servers. Leave `NEXT_PUBLIC_PARTY_HOST` empty to infer `hostname:8787`, or set it explicitly.

Laptop keyboard fallback on the TV page: `S` start, `Space` pause/resume, `N` skip, `E` end.

## Checks

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm test:e2e
pnpm build
```

## Environment

See [docs/deploy.md](./docs/deploy.md). Do not deploy production without approval.
