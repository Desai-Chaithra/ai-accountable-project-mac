// Blocks agent edits to local environment files. `.env.example` stays editable.

const EDIT_TOOLS = new Set(["edit", "write", "patch"]);
const PATCH_HEADER = /^\*\*\* (?:Add File|Update File|Delete File|Move to):[ \t]*(.+)$/gm;

function relativePath(filePath) {
  return String(filePath).replaceAll("\\", "/").trim();
}

export function isProtectedEnvPath(filePath) {
  if (typeof filePath !== "string" || !filePath.trim()) return false;
  const name = relativePath(filePath).split("/").pop();
  if (name === ".env") return true;
  return name.startsWith(".env.") && name !== ".env.example";
}

function patchPaths(patchText) {
  if (typeof patchText !== "string") return [];
  return Array.from(patchText.matchAll(PATCH_HEADER), (match) => match[1].trim());
}

function targetPaths(tool, input) {
  if (!input || typeof input !== "object") return [];
  if (tool === "edit" || tool === "write") {
    const filePath = input.path ?? input.filePath;
    return typeof filePath === "string" ? [filePath] : [];
  }
  if (tool === "patch") return patchPaths(input.patchText ?? input.patch);
  return [];
}

export default {
  id: "env-guard",
  async setup(ctx) {
    await ctx.tool.hook("execute.before", (event) => {
      if (!EDIT_TOOLS.has(event.tool)) return;
      const blocked = targetPaths(event.tool, event.input).find(isProtectedEnvPath);
      if (blocked) {
        throw new Error(
          `Blocked edit to protected environment file "${blocked}". Ask the user to change .env themselves; use .env.example for documented defaults.`,
        );
      }
    });
  },
};
