// npm run check: every static check, then the whole test suite.
//
// npm run check:quick runs the same static checks and unit tests, but skips the
// end-to-end and speed tests so it finishes in seconds rather than minutes.

import { spawn } from "node:child_process";

import { ROOT, commandFor } from "./setup.mjs";

const quick = process.argv.includes("--quick");

const node = process.execPath;
const bin = (...parts) => `${ROOT}/node_modules/${parts.join("/")}`;

const staticChecks = [
  {
    name: "Prettier",
    command: node,
    args: [bin("prettier", "bin", "prettier.cjs"), "--check", "frontend"],
  },
  {
    name: "ESLint",
    command: node,
    args: [bin("eslint", "bin", "eslint.js"), "frontend"],
  },
  {
    name: "Ruff format",
    command: "uv",
    args: ["run", "--no-sync", "ruff", "format", "--check", "backend"],
  },
  {
    name: "Ruff check",
    command: "uv",
    args: ["run", "--no-sync", "ruff", "check", "backend"],
  },
  {
    name: "TypeScript",
    command: node,
    args: [bin("typescript", "bin", "tsc"), "--noEmit", "-p", "frontend"],
  },
  {
    name: "ty",
    command: "uv",
    args: ["run", "--no-sync", "ty", "check", "backend/accountable"],
  },
  {
    name: "gitleaks",
    command: "gitleaks",
    args: ["dir", ".", "--config", ".gitleaks.toml", "--no-banner", "--redact", "--exit-code", "1"],
  },
];

function run({ command, args, env = {} }) {
  const [actual, actualArgs] = commandFor(command, args);
  const began = performance.now();
  return new Promise((resolve) => {
    const child = spawn(actual, actualArgs, {
      cwd: ROOT,
      env: { ...process.env, ...env },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let output = "";
    child.stdout.on("data", (chunk) => (output += chunk));
    child.stderr.on("data", (chunk) => (output += chunk));
    child.once("error", (error) => {
      output += `${error.message}\n`;
      resolve({ code: 1, output, ms: performance.now() - began });
    });
    child.once("close", (code) => resolve({ code, output, ms: performance.now() - began }));
  });
}

function seconds(ms) {
  return `${(ms / 1000).toFixed(1)}s`;
}

const finished = await Promise.all(staticChecks.map((check) => run(check).then((result) => ({ ...check, ...result }))));

for (const result of finished) {
  if (result.code !== 0 && result.output.trim()) {
    console.log(`\n${result.name}\n${result.output.trimEnd()}`);
  }
}

// The test runner prints its own summary, so let its output through as it runs.
console.log(`\n${quick ? "Unit and type tests" : "All tests"}\n`);
const tests = await run({
  command: "npm",
  args: ["test"],
  env: quick ? { ...process.env, ACCOUNTABLE_SKIP_E2E: "1" } : {},
});
if (tests.output.trim()) console.log(tests.output.trimEnd());

const rows = [...finished, { name: "Tests", ...tests }];
const width = Math.max(...rows.map((row) => row.name.length));
console.log("\nCheck summary");
for (const row of rows) {
  console.log(`  ${row.name.padEnd(width)}  ${row.code === 0 ? "passed" : "FAILED"}  ${seconds(row.ms).padStart(7)}`);
}

const failed = rows.filter((row) => row.code !== 0);
if (failed.length > 0) {
  console.log(`\nFailed: ${failed.map((row) => row.name).join(", ")}.`);
  process.exit(1);
}
console.log("\nAll checks passed.");
