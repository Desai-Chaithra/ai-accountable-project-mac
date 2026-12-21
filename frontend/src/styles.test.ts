import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const here = path.dirname(fileURLToPath(import.meta.url));
const stylesCss = readFileSync(path.join(here, "styles.css"), "utf8");

function blockAfter(css: string, marker: string): string {
  const start = css.indexOf(marker);
  if (start === -1) throw new Error(`Missing ${marker}`);
  const open = css.indexOf("{", start);
  let depth = 0;
  for (let index = open; index < css.length; index += 1) {
    if (css[index] === "{") depth += 1;
    if (css[index] === "}") {
      depth -= 1;
      if (depth === 0) return css.slice(open + 1, index);
    }
  }
  throw new Error(`Unclosed block after ${marker}`);
}

function declarations(block: string): Record<string, string> {
  const found: Record<string, string> = {};
  for (const match of block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    found[match[1]] = match[2].trim().toLowerCase();
  }
  return found;
}

const light = declarations(blockAfter(stylesCss, "@theme {"));
const darkOverrides = declarations(blockAfter(stylesCss, 'html[data-theme="dark"]'));
const dark = { ...light, ...darkOverrides };

const LIGHT_VALUES: Record<string, string> = {
  "--color-page": "#f0f4f5",
  "--color-panel": "#ffffff",
  "--color-ink": "#073b4c",
  "--color-muted": "#4a6b76",
  "--color-sea-green": "#06d6a0",
  "--color-sea-green-text": "#047a5b",
  "--color-marigold": "#ffc145",
  "--color-marigold-text": "#866522",
  "--color-coral": "#f78c6b",
  "--color-cerulean": "#118ab2",
  "--color-raspberry": "#ef476f",
  "--color-sea-mist": "#cdd8db",
  "--color-chip-info": "#107fa4",
  "--color-chip-alert": "#d23e62",
  "--color-late-tint": "#fdecf1",
  "--color-grid": "#e4ecee",
  "--color-bar-soft": "#839da5",
};

const DARK_VALUES: Record<string, string> = {
  "--color-page": "#04232e",
  "--color-panel": "#000000",
  "--color-ink": "#cdd8db",
  "--color-muted": "#8fa9b3",
  "--color-sea-green-text": "#06d6a0",
  "--color-marigold-text": "#ffc145",
  "--color-late-tint": "#3b1a25",
  "--color-grid": "#163c48",
  "--color-bar-soft": "#e7eff1",
};

const FIXED_BRAND: Record<string, string> = {
  "--color-midnight": "#073b4c",
  "--color-on-brand": "#ffffff",
};

const UNCHANGED_BRAND = [
  "--color-sea-green",
  "--color-marigold",
  "--color-coral",
  "--color-cerulean",
  "--color-raspberry",
  "--color-sea-mist",
  "--color-chip-info",
  "--color-chip-alert",
];

function rgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((digit) => digit + digit)
          .join("")
      : clean;
  return [0, 2, 4].map((start) => parseInt(full.slice(start, start + 2), 16)) as [number, number, number];
}

function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map((channel) => {
    const value = channel / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(first: string, second: string): number {
  const a = luminance(first);
  const b = luminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

const MODES = [
  ["light", light],
  ["dark", dark],
] as const;

describe("styles tokens", () => {
  it("keeps every light token at its pre-change value", () => {
    for (const [name, value] of Object.entries(LIGHT_VALUES)) {
      expect(light[name], name).toBe(value);
    }
  });

  it("sets every dark token to the spec table's value", () => {
    for (const [name, value] of Object.entries(DARK_VALUES)) {
      expect(dark[name], name).toBe(value);
    }
  });

  it("leaves the brand fills and chip shades the same in both modes", () => {
    for (const name of UNCHANGED_BRAND) {
      expect(dark[name], name).toBe(light[name]);
    }
  });

  it("keeps the fixed brand tokens equal to the brand in both modes", () => {
    for (const [mode, tokens] of MODES) {
      for (const [name, value] of Object.entries(FIXED_BRAND)) {
        expect(tokens[name], `${mode} ${name}`).toBe(value);
      }
    }
  });

  it("defines dark-aware scrim, scrollbar, slot and shadow tokens", () => {
    for (const name of [
      "--color-scrim",
      "--color-scrollbar",
      "--color-slot",
      "--shadow-dialog",
      "--shadow-popover",
      "--shadow-tooltip",
      "--shadow-lift",
    ]) {
      expect(light[name], `light ${name}`).toBeTruthy();
      expect(dark[name], `dark ${name}`).toBeTruthy();
      expect(dark[name], `dark ${name}`).not.toBe(light[name]);
    }
    expect(light["--color-slot"]).toBe("rgba(205, 216, 219, 0.5)");
    expect(dark["--color-slot"]).toBe("rgba(205, 216, 219, 0.16)");
  });

  it("sets color-scheme for native controls in each mode", () => {
    expect(stylesCss).toMatch(/html\s*\{\s*color-scheme:\s*light;/);
    expect(blockAfter(stylesCss, 'html[data-theme="dark"]')).toMatch(/color-scheme:\s*dark;/);
  });

  it("meets 4.5:1 for body text on page and panel in both modes", () => {
    for (const [mode, tokens] of MODES) {
      for (const text of ["--color-ink", "--color-muted", "--color-sea-green-text", "--color-marigold-text"]) {
        for (const surface of ["--color-page", "--color-panel"]) {
          expect(contrast(tokens[text], tokens[surface]), `${mode}: ${text} on ${surface}`).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  it("meets 4.5:1 for late-card text on its tint in both modes", () => {
    for (const [mode, tokens] of MODES) {
      expect(contrast(tokens["--color-ink"], tokens["--color-late-tint"]), mode).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("meets 4.5:1 for primary button text on Sea Green", () => {
    expect(contrast(FIXED_BRAND["--color-midnight"], light["--color-sea-green"])).toBeGreaterThanOrEqual(4.5);
  });

  it("meets 3:1 for focus rings on page and panel in both modes", () => {
    for (const [mode, tokens] of MODES) {
      for (const surface of ["--color-page", "--color-panel"]) {
        expect(
          contrast(tokens["--color-cerulean"], tokens[surface]),
          `${mode}: focus ring on ${surface}`,
        ).toBeGreaterThanOrEqual(3);
      }
    }
  });
});

function filesIn(folder: string): string[] {
  return readdirSync(folder).flatMap((name) => {
    const file = path.join(folder, name);
    return statSync(file).isDirectory() ? filesIn(file) : [file];
  });
}

const SOURCE_FILES = filesIn(here).filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file));

function sourceOffenders(pattern: RegExp) {
  const offenders: string[] = [];
  for (const file of SOURCE_FILES) {
    const lines = readFileSync(file, "utf8").split("\n");
    lines.forEach((line, index) => {
      if (pattern.test(line)) offenders.push(`${path.relative(here, file)}:${index + 1}: ${line.trim()}`);
    });
  }
  return offenders;
}

describe("the source guard", () => {
  it("has no colour literals outside styles.css", () => {
    expect(sourceOffenders(/#[0-9a-fA-F]{3,8}\b|\brgba?\(/)).toEqual([]);
  });

  it("uses no Tailwind dark: utilities", () => {
    expect(sourceOffenders(/\bdark:/)).toEqual([]);
  });
});
