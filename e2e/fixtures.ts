import { execSync } from "node:child_process";
import { join } from "node:path";
import { test as base, expect } from "@playwright/test";

/** Same file the web server is told to use in `playwright.config.ts`. */
const database = join(process.cwd(), "backend", "data", "e2e.db");
const url = `sqlite:///${database.replace(/\\/g, "/")}`;

/**
 * Every test starts from the same sample data. Reseeding here rather than once
 * per run keeps specs independent: one spec may delete a deal another reads.
 */
export const test = base.extend<{ seeded: void }>({
  seeded: [
    async ({}, use) => {
      execSync("uv run python -m app.seed", {
        cwd: process.cwd(),
        env: { ...process.env, DATABASE_URL: url },
        stdio: "ignore",
      });
      await use();
    },
    { auto: true },
  ],
});

export { expect };

export const E2E_DB = database;
