import { spawn, spawnSync } from "node:child_process";

const children = [];

function run(name, command, args, extraEnv = {}) {
  const child = spawn(command, args, {
    stdio: "inherit",
    env: { ...process.env, ...extraEnv },
    shell: process.platform === "win32",
  });
  child.on("exit", (code, signal) => {
    if (signal) return;
    if (code && code !== 0) {
      console.error(`[${name}] exited with ${code}`);
      shutdown(code);
    }
  });
  children.push(child);
}

function shutdown(code = 0) {
  for (const child of children) {
    if (!child.killed) child.kill("SIGTERM");
  }
  process.exit(code);
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));

const git = spawnSync("git", ["rev-parse", "--short=7", "HEAD"], { encoding: "utf8" });
const commit = git.status === 0 ? git.stdout.trim() : "";

run("party", "pnpm", ["--filter", "@quiz/party", "dev", "--var", `COMMIT_SHA:${commit}`]);
run("web", "pnpm", ["--filter", "@quiz/web", "dev"]);
