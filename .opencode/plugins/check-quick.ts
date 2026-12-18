// Runs `npm run check:quick` when an agent turn goes idle and sends a failing
// result back once so the agent can fix it without looping forever.

import { spawn } from "node:child_process";

const OUTPUT_LIMIT = 12_000;
const MESSAGE_OUTPUT_LIMIT = 8_000;

function run(command, args, cwd) {
  return new Promise((resolve) => {
    let output = "";
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };

    const child = spawn(command, args, {
      cwd,
      env: process.env,
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    });

    const append = (chunk) => {
      output = `${output}${chunk}`.slice(-OUTPUT_LIMIT);
    };
    child.stdout?.on("data", append);
    child.stderr?.on("data", append);
    child.once("error", (error) => {
      append(`\n${error.message}`);
      finish({ ok: false, output });
    });
    child.once("close", (code) => finish({ ok: code === 0, output }));
  });
}

export function runCheckQuick(cwd) {
  if (process.platform === "win32") {
    return run("cmd.exe", ["/d", "/s", "/c", "npm run check:quick"], cwd);
  }
  return run("npm", ["run", "check:quick"], cwd);
}

export function formatCheckFailure(output) {
  const text = String(output ?? "").trim();
  if (!text) return "npm run check:quick failed with no output.";
  if (text.length <= MESSAGE_OUTPUT_LIMIT) return text;
  return `...${text.slice(-(MESSAGE_OUTPUT_LIMIT - 3))}`;
}

function failureMessage(result) {
  return [
    "The automated check hook ran `npm run check:quick` after your turn and it failed.",
    "Fix the failures below, then finish your turn again. This reminder is only sent once per turn.",
    "",
    formatCheckFailure(result.output),
  ].join("\n");
}

export function createCheckQuickPlugin(runCheck = runCheckQuick) {
  return {
    id: "check-quick",
    async setup(ctx) {
      const cwd = ctx.location?.directory ?? process.cwd();
      const reminded = new Set();
      const turns = new Map();
      const nextTurn = (sessionID) => {
        const turn = (turns.get(sessionID) ?? 0) + 1;
        turns.set(sessionID, turn);
        return turn;
      };

      await ctx.session.hook("prompt", (event) => {
        reminded.delete(event.sessionID);
        nextTurn(event.sessionID);
      });

      await ctx.session.hook("experimental.idle", async (event) => {
        const { sessionID } = event;
        const turn = nextTurn(sessionID);

        let result;
        try {
          result = await runCheck(cwd);
        } catch (error) {
          result = { ok: false, output: error?.stack ?? String(error) };
        }

        // A new user prompt started while the check was running, so this result is stale.
        if (turns.get(sessionID) !== turn) return;
        if (result.ok || reminded.has(sessionID)) return;

        reminded.add(sessionID);
        try {
          await ctx.session.synthetic({
            sessionID,
            text: failureMessage(result),
            description: "npm run check:quick failed",
            resume: true,
          });
        } catch (error) {
          console.error(`[check-quick] could not send feedback to session ${sessionID}:`, error);
        }
      });
    },
  };
}

export default createCheckQuickPlugin();
