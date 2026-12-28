/**
 * THE THEME LAYER'S DATA OF EVERY SKIN (`data.ts`): Outfitter's colours as
 * `../../styles/tokens.css` writes them (each built-in skin's own are held to
 * its sheet by its `tokens.test.ts`), and the faces each skin offers: its
 * own first, then Manrope and the device's three, never a
 * heading-only face as text, each one a face the catalogue knows.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { FACE_CATALOGUE, FACES, LOOKS, NORTHLINE_LOOK, OUTFITTER_FACES, SHARED_FACES } from "./data.ts";
import { SKIN_IDS } from "./ids.ts";

const SOURCE = readFileSync(join(process.cwd(), "src/styles/tokens.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

const declarations = (block: string) => new Map([...block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim()]));

/** As the cascade resolves `tokens.css`: every `:root` block, then (dark) every `:root[data-theme="dark"]` block. */
function tokens(theme: "light" | "dark"): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of SOURCE.matchAll(/(^|\n):root\s*\{([^}]*)\}/g)) for (const [k, v] of declarations(m[2]!)) out.set(k, v);
  if (theme === "dark") for (const m of SOURCE.matchAll(/:root\[data-theme="dark"\]\s*\{([^}]*)\}/g)) for (const [k, v] of declarations(m[1]!)) out.set(k, v);
  return out;
}

describe("Outfitter's look", () => {
  for (const theme of ["light", "dark"] as const) {
    it(`is tokens.css's, ${theme}`, () => {
      const css = tokens(theme);
      for (const [name, value] of Object.entries(NORTHLINE_LOOK.tokens[theme])) expect(css.get(name), name).toBe(value);
      // Its accent pair is the one the contract button is drawn in too, which no owner's accent moves.
      expect(css.get("--accent-light")).toBe(NORTHLINE_LOOK.accent.light);
      expect(css.get("--accent-dark")).toBe(NORTHLINE_LOOK.accent.dark);
    });
  }

  it("tints its accent at 10% light, 20% dark", () => {
    expect(NORTHLINE_LOOK.accentSoft).toEqual({ light: 0.1, dark: 0.2 });
    expect(SOURCE).toContain("--accent-soft: color-mix(in srgb, var(--accent) 10%, transparent)");
    expect(SOURCE).toContain("--accent-soft: color-mix(in srgb, var(--accent) 20%, transparent)");
  });
});

describe("the faces each skin offers", () => {
  it("are its own first, then Manrope and the device's three, each in the catalogue", () => {
    for (const id of SKIN_IDS) {
      const { heading, text } = LOOKS[id].faces;
      expect(heading.slice(-4), id).toEqual(Object.keys(SHARED_FACES));
      expect(text.slice(-4), id).toEqual(Object.keys(SHARED_FACES));
      for (const face of [...heading, ...text]) expect(FACE_CATALOGUE[face], `${id} ${face}`).toBeDefined();
    }
    expect(LOOKS.northline.faces.heading[0]).toBe("instrument");
    expect(LOOKS.soft.faces.heading.slice(0, 3)).toEqual(["figtree", "nunito", "pacifico"]);
  });

  it("never offers a heading-only face as text", () => {
    for (const id of SKIN_IDS) for (const face of LOOKS[id].faces.text) expect(FACES[face]!.script, `${id} ${face}`).not.toBe(true);
    expect(FACE_CATALOGUE["pacifico"]!.script).toBe(true);
  });

  it("names Outfitter's face as the shop's own sheet serves it", () => {
    expect(tokens("light").get("--app-font-text")).toBe(OUTFITTER_FACES["instrument"]!.stack);
  });
});
