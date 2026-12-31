import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  timeout: 120_000,
  retries: 0,
  use: {
    baseURL: "http://127.0.0.1:3000",
    headless: true,
  },
  webServer: [
    {
      command: "pnpm --filter @quiz/party exec wrangler dev --ip 0.0.0.0 --port 8787 --var QUIZ_SHORT_GAME:1",
      url: "http://127.0.0.1:8787/health",
      reuseExistingServer: true,
      timeout: 120_000,
      env: { QUIZ_SHORT_GAME: "1" },
    },
    {
      command: "pnpm --filter @quiz/web dev",
      url: "http://127.0.0.1:3000",
      reuseExistingServer: true,
      timeout: 120_000,
    },
  ],
});
