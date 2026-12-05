/**
 * EVERY COLOUR PAIR FIELD KIT IS HELD TO, MEASURED ON ITS OWN TOKENS OVER THE
 * SHOP'S, BOTH THEMES; AND `look.ts` EQUAL TO `tokens.css`.
 *
 * A skin's tokens are scoped to it, over the shop's own (`src/styles/tokens.css`):
 * what it leaves alone is the shop's. So the table here is the cascade a
 * shopper gets: the shop's blocks, then Field Kit's, light and dark. Each
 * value is resolved as the browser does (var, color-mix premultiplied, rgba),
 * a colour drawn on a ground is flattened onto it, the ground onto the page,
 * the page onto white. On it, the cases the shop holds Outfitter to
 * (`src/styles/tokens.test.ts`), the family skins' cases, the kit's pairs
 * (`aaPairs`) and the contract's own (`aaPairs` and `derived` in
 * `public/skin-contract.json`):
 *
 *   - the text tokens and the accent as words on the four grounds, 4.5:1;
 *   - a control's edge and the focus ring on the four grounds, 3:1;
 *   - the accents' own words on them, 4.5:1 (near-black on the hi-vis yellow);
 *   - each status tone on the kit's 12% chip and on Field Kit's own --*-soft, 4.5:1;
 *   - white on the photo scrim, over a white photo, 4.5:1, the scrim at .60 or more;
 *   - the accent on its own tint over every ground, 4.5:1;
 *   - the shop's own: words on a danger ground (CD46), a stand-in's glyph on its ground;
 *   - the contract button keeps the shop's own colours (CD32), its ring on every ground at 3:1;
 *
 * and the owner's accent, held to Field Kit's grounds, reads on every one of
 * them. The comp printed 45 pairs per theme on its Tokens screen, lowest
 * `--border-control` on `--surface-3` (3.78 light, 4.35 dark): the same
 * values are measured here, among more.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { aaPairs, appAaPairs, contrast, holdOwnerTheme, type AppAaPair, type Derivation } from "@adminiumjs/skin-kit";
import { describe, expect, it } from "vitest";

import CONTRACT from "../../../../public/skin-contract.json";
import { FIELDKIT_FACES, FIELDKIT_LOOK } from "./look.ts";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

function declarationsIn(block: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out.set(m[1]!, m[2]!.replace(/\s+/g, " ").trim());
  return out;
}
const blocks = (source: string, selector: RegExp) => [...source.matchAll(selector)].map((m) => declarationsIn(m[1]!));

const SHOP = read("src/styles/tokens.css");
const SHOP_LIGHT = blocks(SHOP, /(?:^|\n):root\s*\{([^}]*)\}/g);
const SHOP_DARK = blocks(SHOP, /(?:^|\n):root\[data-theme="dark"\]\s*\{([^}]*)\}/g);

const CSS = read("src/shop/looks/fieldkit/tokens.css");
const SKIN = {
  light: blocks(CSS, /(?:^|\n):root\[data-skin="fieldkit"\]\s*\{([^}]*)\}/g),
  dark: blocks(CSS, /:root\[data-skin="fieldkit"\]\[data-theme="dark"\]\s*\{([^}]*)\}/g),
  media: blocks(CSS, /@media \(prefers-color-scheme: dark\)\s*\{\s*:root\[data-skin="fieldkit"\]:not\(\[data-theme="light"\]\)\s*\{([^}]*)\}/g),
  rtl: blocks(CSS, /:root\[data-skin="fieldkit"\]\[dir="rtl"\]\s*\{([^}]*)\}/g),
};

type Theme = "light" | "dark";
type Rgba = { r: number; g: number; b: number; a: number };

function tokensFor(theme: Theme): Map<string, string> {
  const layers = theme === "light" ? [SHOP_LIGHT, SKIN.light] : [SHOP_LIGHT, SHOP_DARK, SKIN.light, SKIN.dark];
  const table = new Map<string, string>();
  for (const layer of layers) for (const block of layer) for (const [k, v] of block) table.set(k, v);
  return table;
}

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

const flatten = (over: Rgba, under: Rgba): Rgba => ({ r: over.r * over.a + under.r * (1 - over.a), g: over.g * over.a + under.g * (1 - over.a), b: over.b * over.a + under.b * (1 - over.a), a: 1 });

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

const hexOf = (c: Rgba) => `#${[c.r, c.g, c.b].map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("")}`;
const WHITE: Rgba = { r: 255, g: 255, b: 255, a: 1 };

const COLOURS = ["--bg", "--surface", "--surface-2", "--surface-3", "--border", "--border-strong", "--border-control", "--fg", "--fg-muted", "--fg-subtle", "--accent", "--accent-fg", "--accent-2", "--accent-2-fg", "--pos", "--warn", "--danger", "--info"];

function measure(theme: Theme) {
  const tokens = tokensFor(theme);
  const color = (name: string) => resolve(`var(${name})`, tokens);
  const page = flatten(color("--bg"), WHITE);
  const ground = (name: string) => flatten(color(name), name === "--bg" ? WHITE : page);
  const on = (fg: string, under: Rgba) => ratio(flatten(color(fg), under), under);
  const hex: Record<string, string> = {};
  for (const name of COLOURS) hex[name] = hexOf(ground(name));
  hex["--scrim-photo"] = tokens.get("--scrim-photo")!;
  return { tokens, color, ground, on, hex };
}

const GROUNDS = ["--bg", "--surface", "--surface-2", "--surface-3"];
const TEXTS = ["--fg", "--fg-muted", "--fg-subtle", "--accent", "--pos", "--warn", "--danger", "--info"];
const STATUSES = ["--pos", "--warn", "--danger", "--info"];

/** The colours Field Kit sets itself: each its own, not the shop's left showing through. */
const OWN = ["--bg", "--surface", "--surface-2", "--surface-3", "--border", "--border-strong", "--border-control", "--fg", "--fg-muted", "--fg-subtle", "--accent", "--accent-fg", "--accent-soft", "--accent-2", "--accent-2-fg", "--pos", "--pos-soft", "--warn", "--warn-soft", "--danger", "--danger-soft", "--info", "--info-soft", "--shadow-color", "--shadow", "--shadow-md", "--shadow-lg", "--scrim-photo", "--scrim-fg", "--radius-card", "--radius-control", "--radius-chip", "--radius-pill", "--radius-block", "--font-display", "--font-heading", "--font-text"];
/** The shop's own named colours, re-measured for Field Kit in each theme. */
const SHOP_OWN = ["--nl-tint", "--nl-glyph", "--nl-pic-light", "--nl-hero-from", "--nl-hero-to", "--nl-any-1", "--nl-any-2", "--nl-any-3", "--nl-any-4", "--nl-any-5", "--nl-on-danger"];
const DARK_OWN = [...OWN.filter((n) => !/^--(radius|font|scrim)-/.test(n)), ...SHOP_OWN];

/** The contract's own pairs and derived tokens (the shop's `--accent-soft` at 12% over `--surface`). */
const APP_PAIRS = CONTRACT.aaPairs as AppAaPair[];
const APP_DERIVED = CONTRACT.derived as unknown as Record<string, Derivation>;

/** The contract button's own colours, the shop's in each theme (`--accent-light`/`--accent-dark`), never a skin's. */
const CONTRACT_BG = { light: "#4f46e5", dark: "#a5b4fc" } as const;

const worst: { theme: string; pair: string; ratio: number }[] = [];

for (const theme of ["light", "dark"] as const) {
  describe(`Field Kit's tokens, ${theme}`, () => {
    const { tokens, color, ground, on, hex } = measure(theme);
    const held = (pair: string, r: number) => {
      worst.push({ theme, pair, ratio: r });
      return r;
    };

    it("sets every token of its own, in its own blocks", () => {
      const own = new Map<string, string>();
      for (const m of SKIN.light) m.forEach((v, k) => own.set(k, v));
      expect([...OWN, ...SHOP_OWN].filter((n) => !own.has(n))).toEqual([]);
      if (theme === "dark") {
        const dark = new Map<string, string>();
        for (const m of SKIN.dark) m.forEach((v, k) => dark.set(k, v));
        expect(DARK_OWN.filter((n) => !dark.has(n))).toEqual([]);
      }
    });

    for (const g of GROUNDS) {
      it(`reads every text token on ${g} at 4.5:1`, () => {
        const low = TEXTS.map((t) => [t, held(`${t} on ${g}`, on(t, ground(g)))] as const).filter(([, r]) => r < 4.5);
        expect(low.map(([t, r]) => `${t} ${r.toFixed(2)}`)).toEqual([]);
      });
      it(`draws a control's edge and the focus ring on ${g} at 3:1`, () => {
        expect(held(`--border-control on ${g}`, on("--border-control", ground(g)))).toBeGreaterThanOrEqual(3);
        expect(held(`--focus-ring on ${g}`, on("--focus-ring", ground(g)))).toBeGreaterThanOrEqual(3);
      });
      it(`reads the accent on its own tint over ${g} at 4.5:1`, () => {
        expect(held(`--accent on --accent-soft over ${g}`, on("--accent", flatten(color("--accent-soft"), ground(g))))).toBeGreaterThanOrEqual(4.5);
      });
      it(`rings the contract button on ${g} at 3:1`, () => {
        expect(held(`--app-contract-ring on ${g}`, on("--app-contract-ring", ground(g)))).toBeGreaterThanOrEqual(3);
      });
    }

    it("reads each accent's own words on it at 4.5:1, the contract button's among them", () => {
      expect(held("--accent-fg on --accent", on("--accent-fg", ground("--accent")))).toBeGreaterThanOrEqual(4.5);
      expect(held("--accent-2-fg on --accent-2", on("--accent-2-fg", ground("--accent-2")))).toBeGreaterThanOrEqual(4.5);
      expect(held("--app-contract-fg on --app-contract-bg", on("--app-contract-fg", ground("--app-contract-bg")))).toBeGreaterThanOrEqual(4.5);
    });

    it("leaves the contract button in the shop's own colours (CD32): its accent pair is never Field Kit's", () => {
      expect(hexOf(ground("--app-contract-bg"))).toBe(CONTRACT_BG[theme]);
      expect([...SKIN.light, ...SKIN.dark, ...SKIN.media, ...SKIN.rtl].some((m) => [...m.keys()].some((k) => k.startsWith("--app-") || k === "--accent-light" || k === "--accent-dark"))).toBe(false);
    });

    for (const s of STATUSES) {
      it(`reads ${s} on its chip at 4.5:1: the kit's 12% chip and Field Kit's own ${s}-soft`, () => {
        const surface = ground("--surface");
        const derived = flatten({ ...color(s), a: 0.12 }, surface);
        expect(held(`${s} on its 12% chip`, ratio(color(s), derived))).toBeGreaterThanOrEqual(4.5);
        expect(held(`${s} on ${s}-soft`, on(s, flatten(color(`${s}-soft`), surface)))).toBeGreaterThanOrEqual(4.5);
      });
    }

    it("reads white on the photo scrim over a white photo at 4.5:1, and the scrim is at least .60", () => {
      const scrim = color("--scrim-photo");
      expect(scrim.a).toBeGreaterThanOrEqual(0.6);
      expect(held("--scrim-fg on --scrim-photo over white", ratio(color("--scrim-fg"), flatten(scrim, WHITE)))).toBeGreaterThanOrEqual(4.5);
    });

    it("reads the words on a danger ground at 4.5:1: --bg in dark, never white on the light coral (CD46)", () => {
      expect(held("--nl-on-danger on --danger", on("--nl-on-danger", ground("--danger")))).toBeGreaterThanOrEqual(4.5);
      if (theme === "dark") expect(tokens.get("--nl-on-danger")).toBe("var(--bg)");
    });

    it("draws a stand-in picture's glyph on its ground at 3:1, and its tint and swatches on Field Kit's own colours", () => {
      expect(held("--nl-glyph on --nl-pic-light", on("--nl-glyph", ground("--nl-pic-light")))).toBeGreaterThanOrEqual(3);
      const fieldkit = new Set(["--surface-2", "--surface-3", "--accent-2", "--fg-subtle", "--bg"]);
      for (const n of SHOP_OWN.filter((x) => x !== "--nl-on-danger" || theme === "dark")) {
        const ref = /^var\((--[\w-]+)\)$/.exec(tokens.get(n)!)?.[1];
        expect(ref !== undefined && fieldkit.has(ref), `${n}: ${tokens.get(n)!}`).toBe(true);
      }
    });

    it("reads every pair the kit holds a skin to, and the contract's own", () => {
      const all = { light: measure("light").hex, dark: measure("dark").hex };
      const pairs = [...aaPairs(all), ...appAaPairs(all, APP_PAIRS, APP_DERIVED)].filter((p) => p.theme === theme);
      // Every pair measured: the kit's 47 per theme and the contract's own, none dropped for a colour left unresolved.
      expect(pairs.length).toBe(47 + APP_PAIRS.length);
      for (const p of pairs) held(`kit ${p.fg} on ${p.on}`, p.ratio);
      expect(pairs.filter((p) => p.ratio < p.need).map((p) => `${p.fg} on ${p.on} ${p.ratio.toFixed(2)} < ${String(p.need)}`)).toEqual([]);
    });

    it("lifts nothing with a shadow: each is none or a 1 px ring in a border colour, no blur, no offset", () => {
      expect(tokens.get("--shadow")).toBe("none");
      for (const s of ["--shadow-md", "--shadow-lg"]) for (const layer of topLevel(tokens.get(s)!)) expect(layer, `${s}: ${layer}`).toMatch(/^0 0 0 1px var\(--border(-strong)?\)$/);
      expect(tokens.get("--shadow-color")).toBe("var(--border-strong)");
      expect(SKIN.rtl).toEqual([]);
    });

    it("writes its colours as #rrggbb and its radii in the kit's grammar", () => {
      for (const t of ["--bg", "--surface", "--surface-2", "--surface-3", "--border", "--border-strong", "--border-control", "--fg", "--fg-muted", "--fg-subtle", "--accent", "--accent-fg", "--accent-2", "--accent-2-fg", "--pos", "--warn", "--danger", "--info", "--scrim-fg"]) expect(tokens.get(t), t).toMatch(/^#[0-9a-f]{6}$/);
      for (const r of ["--radius-card", "--radius-control", "--radius-chip", "--radius-pill", "--radius-block"]) expect(tokens.get(r), r).toMatch(/^(\d{1,2}px|999px)$/);
    });

    it("tints the accent at the contract's 12% over --surface", () => {
      expect(tokens.get("--accent-soft")).toBe("color-mix(in srgb, var(--accent) 12%, var(--surface))");
      expect(APP_DERIVED["--accent-soft"]![1]).toBe("--surface");
      expect(APP_DERIVED["--accent-soft"]![2]).toBe(FIELDKIT_LOOK.accentSoft[theme] * 100);
    });

    it("names its own faces, and never the shop's locked ones", () => {
      expect(tokens.get("--font-display")).toBe(FIELDKIT_FACES["archivo"]!.stack);
      expect(tokens.get("--font-heading")).toBe(FIELDKIT_FACES["archivo"]!.stack);
      expect(tokens.get("--font-text")).toBe(FIELDKIT_FACES["barlow"]!.stack);
      expect([...SKIN.light, ...SKIN.dark, ...SKIN.media].some((m) => m.has("--app-font-mono") || m.has("--font-mono") || m.has("--app-font-text"))).toBe(false);
    });

    it("holds the owner's accent to Field Kit's grounds: whatever is typed reads on them", () => {
      for (const typed of ["#ffcc00", "#3366ff", "#a83c62", "#f0f0f0", "#111111", "#7fd1b9"]) {
        const pair = holdOwnerTheme(FIELDKIT_LOOK, { accent: typed }, { accentSoft: FIELDKIT_LOOK.accentSoft }).accentPair!;
        const accent = pair[theme];
        for (const g of ["--accent-fg", "--bg", "--surface", "--surface-2", "--surface-3"]) expect(contrast(accent, hex[g]!), `${typed} → ${accent} on ${g}`).toBeGreaterThanOrEqual(4.5);
      }
    });

    it("is the colours `look.ts` gives the theme layer", () => {
      for (const [token, value] of Object.entries(FIELDKIT_LOOK.tokens[theme])) expect(value, `${theme} ${token}`).toBe(hex[token]);
      expect(FIELDKIT_LOOK.accent[theme]).toBe(hex["--accent"]);
    });
  });
}

describe("Field Kit's dark theme", () => {
  it("gives the same values for the device's preference as for the shopper's choice", () => {
    expect(SKIN.media.length).toBe(1);
    expect(SKIN.dark.length).toBe(1);
    expect(Object.fromEntries(SKIN.media[0]!)).toEqual(Object.fromEntries(SKIN.dark[0]!));
  });

  it("sets in dark every colour the light block sets, so no light value reaches a dark page", () => {
    const light = [...SKIN.light[0]!.keys()].filter((k) => !/^--(radius|font)-|^--scrim-/.test(k));
    expect(light.filter((k) => !SKIN.dark[0]!.has(k))).toEqual([]);
  });
});

describe("Field Kit's faces", () => {
  const sheet = read("src/shop/looks/fieldkit/fieldkit.css");
  const faces = [...sheet.matchAll(/@font-face\s*\{([^}]*)\}/g)].map((m) => ({
    family: /font-family:\s*"([^"]+)"/.exec(m[1]!)![1]!,
    url: /url\("([^"]+)"\)/.exec(m[1]!)![1]!,
    range: /unicode-range:\s*([^;]+);/.exec(m[1]!)?.[1] ?? "",
    display: /font-display:\s*(\w+)/.exec(m[1]!)?.[1],
    weight: /font-weight:\s*([^;]+);/.exec(m[1]!)?.[1]?.trim() ?? "",
  }));

  it("names only families its own sheet serves, and generic keywords", () => {
    const served = new Set(faces.map((f) => `"${f.family}"`));
    const generic = new Set(["system-ui", "sans-serif"]);
    const light = tokensFor("light");
    for (const t of ["--font-display", "--font-heading", "--font-text"]) {
      const stray = light.get(t)!.split(",").map((f) => f.trim()).filter((f) => !served.has(f) && !generic.has(f));
      expect(stray, t).toEqual([]);
    }
    for (const face of Object.values(FIELDKIT_FACES)) expect(face.name === null || served.has(`"${face.name}"`), face.stack).toBe(true);
  });

  it("serves each face from its own file, swapped in, with its licence beside it", () => {
    expect(faces.length).toBe(9);
    for (const face of faces) {
      expect(face.url).toMatch(/^\/fonts\/fieldkit\/[a-z0-9-]+\.woff2$/);
      expect(existsSync(join(process.cwd(), "public", face.url)), face.url).toBe(true);
      expect(face.display, face.url).toBe("swap");
    }
    for (const licence of ["OFL-Archivo.txt", "OFL-Barlow.txt", "OFL-Mada.txt"]) {
      expect(readFileSync(join(process.cwd(), "public/fonts/fieldkit", licence), "utf8"), licence).toContain("SIL Open Font License, Version 1.1");
    }
  });

  it("serves Mada for Arabic letters only", () => {
    const arabic = faces.filter((f) => f.family === "Mada");
    expect(arabic.length).toBe(1);
    expect(arabic[0]!.range).toMatch(/^U\+0600-06FF/);
    expect(arabic[0]!.range).not.toMatch(/U\+00|U\+01|U\+02/);
  });

  it("draws Barlow's 600 for the bolds the shop asks of its words (700, 800), never a synthesised one (comp check BN 18)", () => {
    const barlow = faces.filter((f) => f.family === "Barlow");
    expect(barlow.map((f) => f.weight).sort()).toEqual(["400", "400", "500", "500", "600 900", "600 900"]);
    for (const f of barlow.filter((x) => x.weight === "600 900")) expect(f.url).toMatch(/-600-normal\.woff2$/);
  });

  it("serves Archivo wide and narrow from one file per range: 112-125% for the capitals", () => {
    for (const f of faces.filter((x) => x.family === "Archivo")) expect(f.weight).toBe("100 900");
    expect(sheet).toMatch(/font-stretch:\s*62% 125%/);
  });
});

describe("Field Kit's worst pairs", () => {
  it("are printed, both themes", () => {
    const sorted = [...worst].sort((a, b) => a.ratio - b.ratio);
    const lines = (w: (typeof worst)[number]) => /border-control|ring|glyph/.test(w.pair);
    const lowest = [...sorted.filter(lines).slice(0, 3), ...sorted.filter((w) => !lines(w)).slice(0, 4)];
    // eslint-disable-next-line no-console
    console.log(lowest.map((w) => `fieldkit ${w.theme} ${w.pair}: ${w.ratio.toFixed(2)}`).join("\n"));
    expect(lowest.length).toBeGreaterThan(0);
  });
});
