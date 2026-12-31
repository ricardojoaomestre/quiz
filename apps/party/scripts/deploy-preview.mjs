import { spawnSync } from "node:child_process";

const origins = process.env.ALLOWED_ORIGINS;
if (!origins) {
  console.error("Set ALLOWED_ORIGINS to this Vercel project's preview/prod origins before deploy:preview.");
  process.exit(1);
}

const result = spawnSync(
  "wrangler",
  ["deploy", "--env", "preview", "--var", `ALLOWED_ORIGINS:${origins}`, "--var", "ALLOW_LAN_ORIGINS:0"],
  { stdio: "inherit", shell: process.platform === "win32" },
);
process.exit(result.status ?? 1);
