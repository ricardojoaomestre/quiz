import { spawnSync } from "node:child_process";

const origins = process.env.ALLOWED_ORIGINS;
if (!origins) {
  console.error("Set ALLOWED_ORIGINS to this Vercel project's preview/prod origins before deploy:preview.");
  process.exit(1);
}

const git = spawnSync("git", ["rev-parse", "--short=7", "HEAD"], { encoding: "utf8" });
const commit = git.status === 0 ? git.stdout.trim() : "";

const result = spawnSync(
  "wrangler",
  ["deploy", "--var", `COMMIT_SHA:${commit}`, "--env", "preview", "--var", `ALLOWED_ORIGINS:${origins}`, "--var", "ALLOW_LAN_ORIGINS:0"],
  { stdio: "inherit", shell: process.platform === "win32" },
);
process.exit(result.status ?? 1);
