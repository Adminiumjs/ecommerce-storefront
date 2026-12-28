/**
 * EVERY COLOUR PAIR THE SHOP DRAWS, MEASURED ON EDITORIAL'S OWN TOKENS, both
 * themes, as the page resolves them: the shop's own blocks
 * (`src/styles/tokens.css`), then Editorial's (`tokens.css` beside this file),
 * light and dark. On that table, the cases the shop holds Outfitter to
 * (`src/styles/tokens.test.ts`), the family's cases as Maker Shop and
 * Hotel Reservations hold Editorial to them, and the kit's own pairs with the contract's
 * derived tokens (`public/skin-contract.json`):
 *
 *   - the text tokens on the four grounds, 4.5:1;
 *   - a control's edge and the focus ring on the four grounds, 3:1;
 *   - the accents' own words on them, 4.5:1;
 *   - the accent on its own tint over every ground, 4.5:1;
 *   - each status tone on the kit's 12% chip and on Editorial's own --*-soft, 4.5:1;
 *   - white on the photo scrim, over a white photo, 4.5:1, the scrim at .60 or more;
 *   - words on a danger ground, 4.5:1, the page's ground in dark (CD46);
 *   - the contract button: the shop's own colours, never Editorial's (CD32);
 *
 * and `look.ts` is these values, and the owner's accent held to Editorial's
 * grounds reads on each of them.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { aaFailures, contrast, holdOwnerTheme, type AppAaPair, type Derivation } from "@adminiumjs/skin-kit";
import { describe, expect, it } from "vitest";

import CONTRACT from "../../../../public/skin-contract.json";
import { EDITORIAL_FACES, EDITORIAL_LOOK } from "./look.ts";

const strip = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");
const SHOP = strip(readFileSync(join(process.cwd(), "src/styles/tokens.css"), "utf8"));
const OWN_CSS = strip(readFileSync(join(process.cwd(), "src/shop/looks/editorial/tokens.css"), "utf8"));
const SHEET = strip(readFileSync(join(process.cwd(), "src/shop/looks/editorial/editorial.css"), "utf8"));

function declarationsIn(block: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out.set(m[1]!, m[2]!.replace(/\s+/g, " ").trim());
  return out;
}
const blocks = (css: string, re: RegExp) => [...css.matchAll(re)].map((m) => declarationsIn(m[m.length - 1]!));

const ED_LIGHT = blocks(OWN_CSS, /(^|\n):root\[data-skin="editorial"\]\s*\{([^}]*)\}/g);
const ED_DARK = blocks(OWN_CSS, /:root\[data-skin="editorial"\]\[data-theme="dark"\]\s*\{([^}]*)\}/g);
const ED_MEDIA = blocks(OWN_CSS, /@media \(prefers-color-scheme: dark\)\s*\{\s*:root\[data-skin="editorial"\]:not\(\[data-theme="light"\]\)\s*\{([^}]*)\}/g);

/** The cascade a shopper gets: the shop's root blocks (and its dark ones), then Editorial's light block, then Editorial's dark one. */
function tokensFor(theme: "light" | "dark"): Map<string, string> {
  const table = new Map<string, string>();
  const put = (list: Map<string, string>[]) => list.forEach((m) => m.forEach((v, k) => table.set(k, v)));
  put(blocks(SHOP, /(^|\n):root\s*\{([^}]*)\}/g));
  if (theme === "dark") put(blocks(SHOP, /:root\[data-theme="dark"\]\s*\{([^}]*)\}/g));
  put(ED_LIGHT);
  if (theme === "dark") put(ED_DARK);
  return table;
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
const hexOf = ({ r, g, b }: Rgba) => `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;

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
/** The colours the kit measures a skin's pairs on, resolved to hex per theme. */
const KIT_COLOURS = [...GROUNDS, "--border", "--border-strong", "--border-control", "--fg", "--fg-muted", "--fg-subtle", "--accent", "--accent-fg", "--accent-2", "--accent-2-fg", ...STATUSES];

/** The kit's colours of a theme as hex, each flattened onto the page. */
function kitColours(theme: "light" | "dark"): Record<string, string> {
  const t = tokensFor(theme);
  const page = flatten(resolve("var(--bg)", t), WHITE);
  return Object.fromEntries(KIT_COLOURS.map((n) => [n, hexOf(flatten(resolve(`var(${n})`, t), page))]));
}

/** The colours Editorial sets itself, light and again in dark: none may be the shop's showing through. */
const OWN = ["--bg", "--surface", "--surface-2", "--surface-3", "--border", "--border-strong", "--border-control", "--fg", "--fg-muted", "--fg-subtle", "--accent", "--accent-fg", "--accent-soft", "--accent-2", "--accent-2-fg", "--pos", "--pos-soft", "--warn", "--warn-soft", "--danger", "--danger-soft", "--info", "--info-soft", "--shadow-color", "--shadow", "--shadow-md", "--shadow-lg", "--scrim-photo", "--nl-on-danger"];

for (const theme of ["light", "dark"] as const) {
  describe(`Editorial's tokens, ${theme}`, () => {
    const tokens = tokensFor(theme);
    const color = (name: string) => resolve(`var(${name})`, tokens);
    const ground = (name: string) => flatten(color(name), flatten(color("--bg"), WHITE));
    const on = (fg: string, g: Rgba) => ratio(flatten(color(fg), g), g);
    const hex = kitColours(theme);

    it("sets every colour of its own in this theme", () => {
      const own = new Map<string, string>();
      for (const m of theme === "light" ? ED_LIGHT : ED_DARK) m.forEach((v, k) => own.set(k, v));
      // The photo scrim is one ink in both themes, as Maker Shop ships it: the light block's holds in dark.
      expect(OWN.filter((n) => !own.has(n) && !(theme === "dark" && n === "--scrim-photo"))).toEqual([]);
    });

    for (const g of GROUNDS) {
      it(`reads every text token on ${g} at 4.5:1`, () => {
        const low = TEXTS.map((t) => [t, on(t, ground(g))] as const).filter(([, r]) => r < 4.5);
        expect(low.map(([t, r]) => `${t} ${r.toFixed(2)}`)).toEqual([]);
      });
      it(`draws a control's edge and the focus ring on ${g} at 3:1`, () => {
        expect(on("--border-control", ground(g))).toBeGreaterThanOrEqual(3);
        expect(on("--focus-ring", ground(g))).toBeGreaterThanOrEqual(3);
      });
      it(`reads the accent on its own tint over ${g} at 4.5:1`, () => {
        expect(on("--accent", flatten(color("--accent-soft"), ground(g)))).toBeGreaterThanOrEqual(4.5);
      });
      it(`rings the contract button on ${g} at 3:1`, () => {
        expect(on("--app-contract-ring", ground(g))).toBeGreaterThanOrEqual(3);
      });
    }

    it("reads each accent's own words on it at 4.5:1", () => {
      expect(on("--accent-fg", ground("--accent"))).toBeGreaterThanOrEqual(4.5);
      expect(on("--accent-2-fg", ground("--accent-2"))).toBeGreaterThanOrEqual(4.5);
    });

    for (const s of STATUSES) {
      it(`reads ${s} on its chip at 4.5:1: the kit's 12% chip and Editorial's own ${s}-soft`, () => {
        const surface = ground("--surface");
        expect(ratio(color(s), flatten({ ...color(s), a: 0.12 }, surface))).toBeGreaterThanOrEqual(4.5);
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

    it("leaves the contract button in the shop's own colours (CD32): its words on it at 4.5:1", () => {
      expect(on("--app-contract-fg", ground("--app-contract-bg"))).toBeGreaterThanOrEqual(4.5);
      const shop = resolve("var(--accent-light)", tokensFor(theme));
      expect(hexOf(color("--app-contract-bg"))).toBe(theme === "light" ? hexOf(shop) : hexOf(resolve("var(--accent-dark)", tokens)));
      expect(hexOf(color("--app-contract-bg"))).not.toBe(EDITORIAL_LOOK.accent[theme]);
    });

    it("reads every pair the kit holds a skin to, with the contract's derived tokens and its own pairs", () => {
      const all = { light: kitColours("light"), dark: kitColours("dark") };
      const failures = aaFailures(all, { pairs: CONTRACT.aaPairs as AppAaPair[], derived: CONTRACT.derived as unknown as Record<string, Derivation> }).filter((p) => p.theme === theme);
      expect(failures.map((p) => `${p.fg} on ${p.on} ${p.ratio.toFixed(2)} < ${String(p.need)}`)).toEqual([]);
    });

    it("draws its tint as the contract derives it: the accent at 12% over --surface", () => {
      expect(tokens.get("--accent-soft")).toBe("color-mix(in srgb, var(--accent) 12%, var(--surface))");
      expect(EDITORIAL_LOOK.accentSoft[theme]).toBe(0.12);
    });

    it("keeps the shadow colour at .6 or under and every shadow on it", () => {
      expect(color("--shadow-color").a).toBeLessThanOrEqual(0.6);
      for (const s of ["--shadow", "--shadow-md", "--shadow-lg"]) for (const layer of topLevel(tokens.get(s)!)) expect(layer, `${s}: ${layer}`).toMatch(/var\(--shadow-color\)/);
    });

    it("writes its colours as #rrggbb and its radii in the kit's grammar", () => {
      for (const t of ["--bg", "--surface", "--surface-2", "--surface-3", "--border", "--border-strong", "--border-control", "--fg", "--fg-muted", "--fg-subtle", "--accent", "--accent-fg", "--accent-2", "--accent-2-fg", "--pos", "--warn", "--danger", "--info", "--scrim-fg"]) expect(tokens.get(t), t).toMatch(/^#[0-9a-f]{6}$/);
      for (const r of ["--radius-card", "--radius-control", "--radius-chip", "--radius-pill", "--radius-block"]) expect(tokens.get(r), r).toMatch(/^(\d{1,2}px|999px)$/);
    });

    it("is the colours `look.ts` gives the theme layer", () => {
      for (const [token, value] of Object.entries(EDITORIAL_LOOK.tokens[theme])) expect(value, `${theme} ${token}`).toBe(tokens.get(token));
      expect(EDITORIAL_LOOK.accent[theme]).toBe(tokens.get("--accent"));
    });

    it("holds the owner's accent to Editorial's grounds: whatever is typed reads on them", () => {
      for (const typed of ["#ffcc00", "#3366ff", "#8a1d14", "#f0f0f0", "#111111", "#7fd1b9"]) {
        const accent = holdOwnerTheme(EDITORIAL_LOOK, { accent: typed }).accentPair![theme];
        for (const g of ["--accent-fg", ...GROUNDS]) expect(contrast(accent, hex[g]!), `${typed} → ${accent} on ${g}`).toBeGreaterThanOrEqual(4.5);
      }
    });
  });
}

describe("Editorial's dark theme", () => {
  it("gives the same values for the device's preference as for the shopper's choice", () => {
    expect(ED_MEDIA.length).toBe(1);
    expect(ED_DARK.length).toBe(1);
    expect(Object.fromEntries(ED_MEDIA[0]!)).toEqual(Object.fromEntries(ED_DARK[0]!));
  });

  it("sets in dark every colour the light block sets, so no light value reaches a dark page", () => {
    const light = [...ED_LIGHT[0]!.keys()].filter((k) => !/^--(radius|font|nl-(tint|glyph|pic|hero|any))|^--scrim-(fg|photo)$|^--accent-border|^--focus-ring/.test(k));
    expect(light.filter((k) => !ED_DARK[0]!.has(k))).toEqual([]);
  });
});

describe("what Editorial never sets", () => {
  const all = [...ED_LIGHT, ...ED_DARK, ...ED_MEDIA];
  it("never the contract button's tokens, nor the accent pair they are written from (CD32)", () => {
    expect(all.some((m) => [...m.keys()].some((k) => k.startsWith("--app-") || k === "--accent-light" || k === "--accent-dark"))).toBe(false);
  });
  it("never the shop's figure face or its own text face", () => {
    expect(all.some((m) => m.has("--font-mono") || m.has("--app-font-mono") || m.has("--app-font-text"))).toBe(false);
  });
  it("never the shop's type scale or weights (the shop's `--text-4xl` is 50px, Maker's 44)", () => {
    expect(all.some((m) => [...m.keys()].some((k) => /^--(text|weight)-/.test(k)))).toBe(false);
  });
});

describe("Editorial's faces", () => {
  const faces = [...SHEET.matchAll(/@font-face\s*\{([^}]*)\}/g)].map((m) => {
    const body = m[1]!;
    return {
      family: /font-family:\s*"([^"]+)"/.exec(body)![1]!,
      url: /url\("([^"]+)"\)/.exec(body)![1]!,
      display: /font-display:\s*(\w+)/.exec(body)?.[1],
      weight: /font-weight:\s*([^;]+);/.exec(body)?.[1]?.trim(),
      range: /unicode-range:\s*([^;]+);/.exec(body)?.[1]?.replace(/\s+/g, " ").trim() ?? "",
    };
  });
  const light = tokensFor("light");

  it("names only families its own sheet serves, a device's Georgia, and generic keywords", () => {
    const served = new Set(faces.map((f) => `"${f.family}"`));
    for (const t of ["--font-display", "--font-heading", "--font-text"]) {
      const stray = light.get(t)!.split(",").map((f) => f.trim()).filter((f) => !served.has(f) && !["Georgia", "serif", "system-ui", "sans-serif"].includes(f));
      expect(stray, t).toEqual([]);
    }
  });

  it("offers the faces `look.ts` names, with the stacks `tokens.css` writes", () => {
    expect(EDITORIAL_FACES["newsreader"]!.stack).toBe(light.get("--font-display"));
    expect(EDITORIAL_FACES["newsreader"]!.stack).toBe(light.get("--font-heading"));
    expect(EDITORIAL_FACES["libre-franklin"]!.stack).toBe(light.get("--font-text"));
    expect(Object.values(EDITORIAL_FACES).some((f) => f.script === true)).toBe(false);
    for (const id of [...EDITORIAL_LOOK.faces.heading, ...EDITORIAL_LOOK.faces.text]) expect(EDITORIAL_FACES[id], id).toBeDefined();
  });

  it("serves each face from its own file, as Maker Shop ships it, swapped in, with its licence beside it", () => {
    expect(faces.length).toBe(7);
    for (const face of faces) {
      expect(face.url).toMatch(/^\/fonts\/editorial\/[a-z0-9-]+\.woff2$/);
      expect(existsSync(join(process.cwd(), "public", face.url)), face.url).toBe(true);
      expect(face.display).toBe("swap");
    }
    for (const licence of ["OFL-Newsreader.txt", "OFL-Fraunces.txt", "OFL-LibreFranklin.txt", "OFL-MarkaziText.txt"]) {
      expect(readFileSync(join(process.cwd(), "public/fonts/editorial", licence), "utf8"), licence).toContain("SIL Open Font License, Version 1.1");
    }
  });

  it("serves Libre Franklin at 600 at most, so the shop's bold and heavy words draw at 600 (P1 BN 18)", () => {
    const franklin = faces.filter((f) => f.family === "Libre Franklin");
    expect(franklin.length).toBe(2);
    for (const f of franklin) expect(f.weight).toBe("100 600");
  });

  it("serves Markazi Text for Arabic letters only, so Arabic figures stay in the shop's mono face", () => {
    const arabic = faces.filter((f) => f.family === "Markazi Text");
    expect(arabic.length).toBe(1);
    expect(arabic[0]!.range).toMatch(/^U\+0600-06FF/);
    expect(arabic[0]!.range).not.toMatch(/U\+00|U\+01|U\+02/);
  });
});
