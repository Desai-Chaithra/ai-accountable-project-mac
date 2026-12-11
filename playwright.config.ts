import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end runs use the installed Chrome (`channel: "chrome"`), so nothing
 * downloads a browser. A separate SQLite file is seeded on backend start and
 * deleted before each full run by `e2e/global-setup.ts`.
 */
const database = join(process.cwd(), "backend", "data", "e2e.db");
mkdirSync(dirname(database), { recursive: true });

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  reporter: [["list"]],
  globalSetup: undefined,
  use: {
    baseURL: "http://localhost:5173",
    channel: "chrome",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chrome", use: { ...devices["Desktop Chrome"], channel: "chrome" } }],
  webServer: [
    {
      command: "uv run python -m app.seed && uv run uvicorn app.main:app --port 8000",
      url: "http://localhost:8000/api/health",
      reuseExistingServer: false,
      timeout: 120_000,
      env: { DATABASE_URL: `sqlite:///${database.replace(/\\/g, "/")}` },
    },
    {
      command: "npm run dev -w frontend -- --port 5173",
      url: "http://localhost:5173",
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
