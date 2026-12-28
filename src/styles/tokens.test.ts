/**
 * EVERY COLOUR PAIR A SKIN IS HELD TO, MEASURED ON NORTHLINE'S OWN TOKENS.
 *
 * Plan 83 (K1 §5) puts the Online Shop's look on the shared token set, and the
 * skin kit refuses a skin whose pairs read under AA. Northline is the shop's
 * built-in look, so it is held to the same pairs, here, in both themes:
 *
 *   - the text tokens on the four grounds, 4.5:1;
 *   - a control's border and the focus ring on the four grounds, 3:1;
 *   - the accents' own text on them, 4.5:1;
 *   - each status tone on its chip, 4.5:1: the kit's derived chip (the tone at
 *     12% over --surface) and Northline's own --*-soft;
 *   - white on the photo scrim, over a white photo, 4.5:1;
 *   - the accent on --accent-soft, 4.5:1 (the app's own pair).
 *
 * It resolves the token chain from `tokens.css` itself (var, color-mix,
 * rgba), flattens any transparency onto the ground it sits on, and computes
 * the WCAG ratio: what it asserts is the number a person would see. The same
 * arithmetic as Maker Shop's `focus.test.ts`, with rgba added.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const SOURCE = readFileSync(join(process.cwd(), "src/styles/tokens.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

function declarationsIn(block: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out.set(m[1]!, m[2]!.replace(/\s+/g, " ").trim());
  return out;
}

/** Light: every top-level `:root` block. Dark: those, then every `:root[data-theme="dark"]` block, as the cascade resolves them. */
function tokensFor(theme: "light" | "dark"): Map<string, string> {
  const table = new Map<string, string>();
  for (const m of SOURCE.matchAll(/(^|\n):root\s*\{([^}]*)\}/g)) for (const [k, v] of declarationsIn(m[2]!)) table.set(k, v);
  if (theme === "dark") for (const m of SOURCE.matchAll(/:root\[data-theme="dark"\]\s*\{([^}]*)\}/g)) for (const [k, v] of declarationsIn(m[1]!)) table.set(k, v);
  return table;
}

/** The dark values the device's own preference gives (`@media (prefers-color-scheme: dark)`). */
function mediaDark(): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of SOURCE.matchAll(/@media \(prefers-color-scheme: dark\)\s*\{\s*:root:not\(\[data-theme="light"\]\)\s*\{([^}]*)\}/g)) for (const [k, v] of declarationsIn(m[1]!)) out.set(k, v);
  return out;
}

type Rgba = { r: number; g: number; b: number; a: number };

function resolve(expr: string, tokens: Map<string, string>, seen = new Set<string>()): Rgba {
  const value = expr.trim();
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value);
  if (hex !== null) {
    const h = hex[1]!.length === 3 ? [...hex[1]!].map((c) => c + c).join("") : hex[1]!;
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: 1 };
  }
  if (value === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
  const rgba = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/.exec(value);
  if (rgba !== null) return { r: Number(rgba[1]), g: Number(rgba[2]), b: Number(rgba[3]), a: rgba[4] === undefined ? 1 : Number(rgba[4]) };
  const mix = /^color-mix\(\s*in\s+srgb\s*,\s*(.+?)\s+([\d.]+)%\s*,\s*(.+?)\s*\)$/i.exec(value);
  if (mix !== null) {
    // Premultiplied, as CSS mixes: the hue of a colour mixed toward transparent stays.
    const a = resolve(mix[1]!, tokens, seen);
    const p = Number(mix[2]) / 100;
    const b = resolve(mix[3]!, tokens, seen);
    const alpha = a.a * p + b.a * (1 - p);
    if (alpha === 0) return { r: 0, g: 0, b: 0, a: 0 };
    const ch = (x: number, y: number) => (x * a.a * p + y * b.a * (1 - p)) / alpha;
    return { r: ch(a.r, b.r), g: ch(a.g, b.g), b: ch(a.b, b.b), a: alpha };
  }
  const ref = /^var\(\s*(--[\w-]+)\s*(?:,\s*(.+))?\)$/.exec(value);
  if (ref !== null) {
    const name = ref[1]!;
    if (seen.has(name)) throw new Error(`${name} refers to itself`);
    const next = tokens.get(name);
    if (next !== undefined) return resolve(next, tokens, new Set([...seen, name]));
    if (ref[2] !== undefined) return resolve(ref[2], tokens, seen);
    throw new Error(`no value for ${name}`);
  }
  throw new Error(`this test cannot resolve the colour “${value}”`);
}

function flatten(over: Rgba, under: Rgba): Rgba {
  return { r: over.r * over.a + under.r * (1 - over.a), g: over.g * over.a + under.g * (1 - over.a), b: over.b * over.a + under.b * (1 - over.a), a: 1 };
}

function luminance({ r, g, b }: Rgba): number {
  const c = (v: number) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * c(r) + 0.7152 * c(g) + 0.0722 * c(b);
}

function ratio(a: Rgba, b: Rgba): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** A list's items at the top level: a comma inside parentheses does not split. */
function topLevel(value: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let item = "";
  for (const ch of value) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) {
      out.push(item.trim());
      item = "";
    } else item += ch;
  }
  return [...out, item.trim()];
}

const WHITE: Rgba = { r: 255, g: 255, b: 255, a: 1 };
const GROUNDS = ["--bg", "--surface", "--surface-2", "--surface-3"];
const TEXTS = ["--fg", "--fg-muted", "--fg-subtle", "--accent", "--pos", "--warn", "--danger", "--info"];
const STATUSES = ["--pos", "--warn", "--danger", "--info"];

for (const theme of ["light", "dark"] as const) {
  describe(`Northline's tokens, ${theme}`, () => {
    const tokens = tokensFor(theme);
    const color = (name: string) => resolve(`var(${name})`, tokens);
    /** A colour as drawn on a ground: its transparency flattened onto the ground, the ground onto the page. */
    const on = (fg: string, ground: Rgba) => ratio(flatten(color(fg), ground), ground);
    const ground = (name: string) => flatten(color(name), flatten(color("--bg"), WHITE));

    for (const g of GROUNDS) {
      it(`reads every text token on ${g} at 4.5:1`, () => {
        const low = TEXTS.map((t) => [t, on(t, ground(g))] as const).filter(([, r]) => r < 4.5);
        expect(low.map(([t, r]) => `${t} ${r.toFixed(2)}`)).toEqual([]);
      });
      it(`draws a control's border and the focus ring on ${g} at 3:1`, () => {
        expect(on("--border-control", ground(g))).toBeGreaterThanOrEqual(3);
        expect(on("--focus-ring", ground(g))).toBeGreaterThanOrEqual(3);
      });
    }

    it("reads each accent's own text on it at 4.5:1", () => {
      expect(on("--accent-fg", ground("--accent"))).toBeGreaterThanOrEqual(4.5);
      expect(on("--accent-2-fg", ground("--accent-2"))).toBeGreaterThanOrEqual(4.5);
    });

    for (const s of STATUSES) {
      it(`reads ${s} on its chip at 4.5:1: the kit's 12% chip and Northline's own ${s}-soft`, () => {
        const surface = ground("--surface");
        const derived = flatten({ ...color(s), a: 0.12 }, surface);
        expect(ratio(color(s), derived)).toBeGreaterThanOrEqual(4.5);
        expect(on(s, flatten(color(`${s}-soft`), surface))).toBeGreaterThanOrEqual(4.5);
      });
    }

    it("reads white on the photo scrim over a white photo at 4.5:1, and the scrim is at least .60", () => {
      const scrim = color("--scrim-photo");
      expect(scrim.a).toBeGreaterThanOrEqual(0.6);
      expect(ratio(color("--scrim-fg"), flatten(scrim, WHITE))).toBeGreaterThanOrEqual(4.5);
    });

    it("reads the words on a danger ground at 4.5:1: --bg in dark, never white on the light coral (CD46)", () => {
      expect(on("--nl-on-danger", ground("--danger"))).toBeGreaterThanOrEqual(4.5);
      if (theme === "dark") expect(tokens.get("--nl-on-danger")).toBe("var(--bg)");
    });

    it("reads the contract button's own words on its own colour at 4.5:1, its ring at 3:1 on every ground (CD32)", () => {
      expect(on("--app-contract-fg", ground("--app-contract-bg"))).toBeGreaterThanOrEqual(4.5);
      for (const g of GROUNDS) expect(on("--app-contract-ring", ground(g)), g).toBeGreaterThanOrEqual(3);
    });

    it("reads the accent on --accent-soft at 4.5:1", () => {
      expect(on("--accent", flatten(color("--accent-soft"), ground("--surface")))).toBeGreaterThanOrEqual(4.5);
    });

    it("keeps the shadow colour at .6 or under and every shadow on it", () => {
      expect(color("--shadow-color").a).toBeLessThanOrEqual(0.6);
      for (const s of ["--shadow", "--shadow-md", "--shadow-lg"]) {
        const layers = topLevel(tokens.get(s)!);
        for (const layer of layers) expect(layer, `${s}: ${layer}`).toMatch(/var\(--shadow-color\)/);
      }
    });

    it("writes the colours a skin may set as #rrggbb where they are new to the set", () => {
      for (const t of ["--border-control", "--accent-2", "--accent-2-fg", "--scrim-fg"]) expect(tokens.get(t), t).toMatch(/^#[0-9a-f]{6}$/);
    });
  });
}

describe("the dark theme", () => {
  it("gives the same values for the device's preference as for the shopper's choice", () => {
    const media = mediaDark();
    const chosen = new Map<string, string>();
    for (const m of SOURCE.matchAll(/:root\[data-theme="dark"\]\s*\{([^}]*)\}/g)) for (const [k, v] of declarationsIn(m[1]!)) chosen.set(k, v);
    expect(Object.fromEntries(media)).toEqual(Object.fromEntries(chosen));
  });
});

describe("the shared names", () => {
  const light = tokensFor("light");
  it("defines every name K1 §5 lists", () => {
    const names = [
      ...["--bg", "--surface", "--surface-2", "--surface-3", "--border", "--border-strong", "--border-control", "--fg", "--fg-muted", "--fg-subtle", "--accent", "--accent-fg", "--accent-2", "--accent-2-fg", "--pos", "--warn", "--danger", "--info"],
      ...["--shadow-color", "--shadow", "--shadow-md", "--shadow-lg", "--radius-card", "--radius-control", "--radius-chip", "--radius-pill", "--font-display", "--font-heading", "--font-text", "--font-mono", "--scrim-photo", "--scrim-fg"],
      ...["--text-2xs", "--text-xs", "--text-sm", "--text-md", "--text-base", "--text-lg", "--text-xl", "--text-2xl", "--text-3xl", "--text-4xl"],
      ...["--weight-normal", "--weight-medium", "--weight-semibold", "--weight-bold", "--weight-heavy", "--app-font-text", "--app-font-mono"],
    ];
    expect(names.filter((n) => !light.has(n))).toEqual([]);
  });

  it("names only served families, Noto Sans Arabic and generic keywords in the app's own faces", () => {
    const allowed = new Set(['"Instrument Sans"', '"Manrope"', '"JetBrains Mono"', '"Noto Sans Arabic"', "system-ui", "sans-serif", "serif", "monospace", "ui-sans-serif", "ui-serif", "ui-monospace"]);
    for (const t of ["--app-font-text", "--app-font-mono"]) {
      const stray = light.get(t)!.split(",").map((f) => f.trim()).filter((f) => !allowed.has(f));
      expect(stray, t).toEqual([]);
    }
  });

  it("keeps the type scale rising and the radii in K1's grammar", () => {
    const px = (n: string) => Number(/^(\d+(?:\.\d+)?)px$/.exec(light.get(n)!)?.[1]);
    const scale = ["--text-2xs", "--text-xs", "--text-sm", "--text-md", "--text-base", "--text-lg", "--text-xl", "--text-2xl", "--text-3xl", "--text-4xl"].map(px);
    expect(scale.every((v, i) => i === 0 || v > scale[i - 1]!)).toBe(true);
    for (const r of ["--radius-card", "--radius-control", "--radius-chip", "--radius-pill"]) expect(light.get(r), r).toMatch(/^(\d{1,2}px|999px)$/);
  });
});
