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

Phones on the same LAN must open the machine’s LAN IP, not `localhost`. If `NEXT_PUBLIC_PARTY_HOST` is unset, the browser uses `window.location.hostname:8787`. Local party sets `ALLOW_LAN_ORIGINS=1` so those LAN origins are accepted.

| Var | Where | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_PARTY_HOST` | web | Party host without protocol, e.g. `192.168.1.10:8787` or `quiz-party-preview.<subdomain>.workers.dev` |
| `ALLOWED_ORIGINS` | party | Comma-separated exact origins and **project-scoped** patterns |
| `ALLOW_LAN_ORIGINS` | party | `1` only in local dev |
| `QUIZ_SHORT_GAME` | party | `1` = 3 short rounds (e2e / dry-run) |
| `CLOUDFLARE_API_TOKEN` | party deploy | Token with Workers + Durable Objects edit rights |

## Vercel project settings (web)

Use these exact settings:

| Setting | Value |
| --- | --- |
| Framework Preset | Next.js |
| Root Directory | `apps/web` |
| Install Command | `cd ../.. && pnpm install` |
| Build Command | `cd ../.. && pnpm --filter @quiz/web build` |
| Output Directory | leave default (`.next`) |
| Node | 22.x |

Environment variables:

- `NEXT_PUBLIC_PARTY_HOST` = preview Worker host, no protocol, e.g. `quiz-party-preview.<subdomain>.workers.dev`

The web package depends on workspace `@quiz/protocol`, so install must run from the monorepo root.

## Web production deploy (GitHub Actions)

The `deploy-web` job in `.github/workflows/ci.yml` deploys the web app to Vercel production on every push to `main`, after `check` and `e2e` pass. It does not deploy the party Worker.

Repository (or `production` environment) secrets it needs:

- `VERCEL_TOKEN`: a Vercel account token
- `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID`: from `.vercel/project.json` after running `vercel link`

The project settings above still apply, including Root Directory `apps/web`. To require approval before each deploy, add required reviewers to the `production` environment in GitHub. If Vercel's Git integration is also connected, turn off one of the two to avoid double deploys.

## Cloudflare party preview

Set `ALLOWED_ORIGINS` at deploy time to this Vercel project only. Do **not** use `https://*.vercel.app`.

Example, after you know the Vercel project name and team slug:

```bash
# replace quiz / team-slug / aliases with the real Vercel values
export CLOUDFLARE_API_TOKEN=...
export ALLOWED_ORIGINS="https://quiz.vercel.app,https://quiz-*-team-slug.vercel.app"
pnpm --filter @quiz/party deploy:preview
```

`deploy:preview` reads `ALLOWED_ORIGINS` from the environment and passes `--var ALLOWED_ORIGINS:<list> --var ALLOW_LAN_ORIGINS:0`. Exporting `ALLOWED_ORIGINS` alone does **not** override Wrangler `vars`. `CLOUDFLARE_API_TOKEN` is read by Wrangler.

CI does not need a `COREPACK_HOME` workaround; GitHub Actions uses `pnpm/action-setup` and the committed lockfile.

Preview Worker URL looks like `https://quiz-party-preview.<subdomain>.workers.dev`.

Do **not** run a production deploy without approval.

## Tonight without cloud credentials

Run `pnpm dev` on the laptop, open `/tv` on the TV or laptop browser, and have phones join via LAN IP.
