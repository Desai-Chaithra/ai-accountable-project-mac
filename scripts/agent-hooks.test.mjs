import { describe, expect, it, vi } from "vitest";

import checkQuickDefault, { createCheckQuickPlugin, formatCheckFailure } from "../.opencode/plugins/check-quick.ts";
import envGuard, { isProtectedEnvPath } from "../.opencode/plugins/env-guard.ts";

function collectHooks(plugin, directory = "/repo") {
  const toolHooks = new Map();
  const sessionHooks = new Map();
  const synthetic = vi.fn(async () => ({}));
  const ctx = {
    location: { directory },
    tool: {
      hook: async (name, callback) => {
        toolHooks.set(name, callback);
        return { dispose: async () => {} };
      },
    },
    session: {
      hook: async (name, callback) => {
        sessionHooks.set(name, callback);
        return { dispose: async () => {} };
      },
      synthetic,
    },
  };
  return { ctx, toolHooks, sessionHooks, synthetic };
}

async function setup(plugin, directory) {
  const collected = collectHooks(plugin, directory);
  await plugin.setup(collected.ctx);
  return collected;
}

describe("env-guard plugin", () => {
  it("identifies local env files but leaves the example file and normal files alone", () => {
    expect(isProtectedEnvPath(".env")).toBe(true);
    expect(isProtectedEnvPath("C:\\repo\\.env")).toBe(true);
    expect(isProtectedEnvPath("backend/.env.local")).toBe(true);
    expect(isProtectedEnvPath(".env.production")).toBe(true);
    expect(isProtectedEnvPath(".env.example")).toBe(false);
    expect(isProtectedEnvPath("frontend/src/env.ts")).toBe(false);
    expect(isProtectedEnvPath(".envrc")).toBe(false);
  });

  it("blocks edit, write and patch calls that touch .env", async () => {
    expect(envGuard.id).toBe("env-guard");
    const { toolHooks } = await setup(envGuard);
    const before = toolHooks.get("execute.before");
    expect(before).toBeTypeOf("function");

    for (const event of [
      { tool: "edit", input: { path: ".env", oldString: "A=1", newString: "A=2" } },
      { tool: "write", input: { path: "C:\\repo\\.env.local", content: "SECRET=1" } },
      { tool: "patch", input: { patchText: "*** Begin Patch\n*** Update File: .env\n@@\n-A=1\n+A=2\n*** End Patch" } },
      { tool: "patch", input: { patchText: "*** Begin Patch\n*** Update File: src/app.ts\n*** Move to: .env\n*** End Patch" } },
      { tool: "patch", input: { patchText: "*** Begin Patch\n*** Add File: backend/.env.production\n+x=1\n*** End Patch" } },
    ]) {
      expect(() => before(event)).toThrow(/protected environment file/i);
    }
  });

  it("allows edits to .env.example and ordinary files", async () => {
    const { toolHooks } = await setup(envGuard);
    const before = toolHooks.get("execute.before");

    expect(() => before({ tool: "edit", input: { path: ".env.example", oldString: "A", newString: "B" } })).not.toThrow();
    expect(() => before({ tool: "write", input: { path: "frontend/src/env.ts", content: "export {};" } })).not.toThrow();
    expect(() =>
      before({
        tool: "patch",
        input: { patchText: "*** Begin Patch\n*** Update File: src/app.ts\n@@\n-old\n+new\n*** End Patch" },
      }),
    ).not.toThrow();
    expect(() => before({ tool: "read", input: { path: ".env" } })).not.toThrow();
  });
});

describe("check-quick plugin", () => {
  it("runs check:quick when idle and sends a failure back once per turn", async () => {
    const runCheck = vi.fn(async () => ({ ok: false, output: "ESLint failed: stray console.log" }));
    const plugin = createCheckQuickPlugin(runCheck);
    expect(plugin.id).toBe("check-quick");
    expect(checkQuickDefault.id).toBe("check-quick");

    const { sessionHooks, synthetic } = await setup(plugin, "C:\\repo");
    const idle = sessionHooks.get("experimental.idle");
    const prompt = sessionHooks.get("prompt");
    expect(idle).toBeTypeOf("function");
    expect(prompt).toBeTypeOf("function");

    await idle({ sessionID: "session-1", background: [] });
    expect(runCheck).toHaveBeenCalledWith("C:\\repo");
    expect(synthetic).toHaveBeenCalledTimes(1);
    const [message] = synthetic.mock.calls[0];
    expect(message.sessionID).toBe("session-1");
    expect(message.resume).toBe(true);
    expect(message.text).toContain("npm run check:quick");
    expect(message.text).toContain("ESLint failed: stray console.log");

    // The agent's fix turn goes idle again and still fails: no second reminder.
    await idle({ sessionID: "session-1", background: [] });
    expect(runCheck).toHaveBeenCalledTimes(2);
    expect(synthetic).toHaveBeenCalledTimes(1);

    // A new user prompt starts a new turn, so one reminder is allowed again.
    await prompt({ sessionID: "session-1" });
    await idle({ sessionID: "session-1", background: [] });
    expect(synthetic).toHaveBeenCalledTimes(2);
  });

  it("sends nothing when check:quick passes", async () => {
    const runCheck = vi.fn(async () => ({ ok: true, output: "All checks passed." }));
    const { sessionHooks, synthetic } = await setup(createCheckQuickPlugin(runCheck));

    await sessionHooks.get("experimental.idle")({ sessionID: "session-2", background: [] });
    expect(runCheck).toHaveBeenCalledTimes(1);
    expect(synthetic).not.toHaveBeenCalled();
  });

  it("does not send a stale failure after a new prompt arrived mid-check", async () => {
    let finishCheck;
    const runCheck = vi.fn(
      () =>
        new Promise((resolve) => {
          finishCheck = resolve;
        }),
    );
    const { sessionHooks, synthetic } = await setup(createCheckQuickPlugin(runCheck));
    const idle = sessionHooks.get("experimental.idle");
    const prompt = sessionHooks.get("prompt");

    const idleRun = idle({ sessionID: "session-3", background: [] });
    await prompt({ sessionID: "session-3" });
    finishCheck({ ok: false, output: "old failure" });
    await idleRun;

    expect(synthetic).not.toHaveBeenCalled();
  });

  it("truncates very long failure output while keeping the end", () => {
    const formatted = formatCheckFailure(`${"x".repeat(10_000)}THE_END`);
    expect(formatted.length).toBeLessThanOrEqual(8_000);
    expect(formatted.endsWith("THE_END")).toBe(true);
  });
});
