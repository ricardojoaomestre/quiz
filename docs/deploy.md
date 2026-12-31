# Deploy and environment

Production deploy still needs Ricardo’s explicit approval. This file lists what a **preview** needs.

## Local

```bash
pnpm install
pnpm dev
```

- Web: http://localhost:3000
- Party Worker: http://localhost:8787 (`/health`)
- TV: http://localhost:3000/tv
- Older smart-TV fallback: http://localhost:3000/tv-lite.html

Phones on the same LAN must open the machine’s LAN IP, not `localhost`. If `NEXT_PUBLIC_PARTY_HOST` is unset, the browser uses `window.location.hostname:8787`.

Optional local vars:

| Var | Where | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_PARTY_HOST` | web | Party host without protocol, e.g. `192.168.1.10:8787` or `quiz-party-preview.<subdomain>.workers.dev` |
| `ALLOWED_ORIGINS` | party | Comma-separated exact browser origins; `*` wildcards allowed |
| `ALLOW_LAN_ORIGINS` | party | `1` in local dev so phones on `http://192.168.x.x:3000` can connect |
| `QUIZ_SHORT_GAME` | party | `1` = 3 short rounds (e2e / dry-run) |

## Vercel (web preview)

1. Import the repo, root directory `apps/web` **or** keep repo root and set install/build to pnpm workspace commands.
2. Set `NEXT_PUBLIC_PARTY_HOST` to the preview Worker host (no `https://`).
3. Build command from repo root: `pnpm install && pnpm --filter @quiz/web build`.

## Cloudflare (party preview)

```bash
cd apps/party
npx wrangler login
npx wrangler deploy --env preview
```

Needs a Cloudflare API token with Workers + Durable Objects edit rights, and account access.

Set `ALLOWED_ORIGINS` to the Vercel preview origin (and localhost if needed). Preview Worker URL looks like `https://quiz-party-preview.<subdomain>.workers.dev`.

Do **not** run `wrangler deploy --env production` without approval.

## Tonight without cloud credentials

Run `pnpm dev` on the laptop, open `/tv` on the TV or laptop browser, and have phones join via LAN IP.
