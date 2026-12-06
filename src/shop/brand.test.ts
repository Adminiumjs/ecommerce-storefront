/**
 * THE OWNER'S THEME HELD OVER EVERY SKIN (`brand.ts`): whatever an owner
 * types, every text reads at 4.5:1 and every control edge at 3:1 on every
 * ground, the accent reads as words on every ground and on its own tint (at
 * the skin's share), the words on the accent and on the second accent read;
 * a face is one of the worn skin's list; the corners are the kit's. The sheet
 * writes only what the hold wrote, never a typed value, and never the
 * contract button's own colours, face or corners (CD32).
 */
import { contrast, mix, SHAPE_RADII, type OwnerTheme } from "@adminiumjs/skin-kit";
import { describe, expect, it } from "vitest";

import { applyBrand, brandCss, holdTheme, NEVER_WRITTEN, packageLook } from "./brand.ts";
import { FACE_CATALOGUE, LOOKS } from "./looks/data.ts";
import { SKIN_IDS } from "./looks/ids.ts";

const THEMES: Record<string, OwnerTheme> = {
  none: {},
  "a dark green accent": { accent: "#2f6f4f" },
  "a bright yellow accent": { accent: "#ffe14d" },
  "a pale accent, its dark one black": { accent: "#f5f5f5", accentDark: "#000000" },
  "a grey page": { bg: "#777777" },
  "a near-black page in light": { bg: "#111111", surface: "#222222" },
  "a white page in dark": { bgDark: "#ffffff", surfaceDark: "#fafafa" },
  "a warm page and a red accent": { bg: "#f3efe6", accent: "#d62828", accent2: "#f2c14e" },
  "every colour at once": { accent: "#0055ff", accentDark: "#88aaff", accent2: "#00ff00", accent2Dark: "#003300", bg: "#fff0f0", bgDark: "#200000", surface: "#ffffff", surfaceDark: "#300000" },
  "an accent-2 of the page's own colour": { accent2: "#ffffff", accent2Dark: "#000000" },
  "faces and round corners": { headingFace: "serif", textFace: "pacifico", shape: "round" },
};

const TEXTS = ["--fg", "--fg-muted", "--fg-subtle", "--pos", "--warn", "--danger", "--info"];
const GROUNDS = ["--bg", "--surface", "--surface-2", "--surface-3"];

describe("the owner's theme, held over each skin", () => {
  for (const skin of SKIN_IDS) {
    const look = LOOKS[skin];
    for (const [name, theme] of Object.entries(THEMES)) {
      it(`${skin}: ${name}`, () => {
        const held = holdTheme(theme, look);
        for (const t of ["light", "dark"] as const) {
          const tk = held.tokens[t];
          const share = look.accentSoft[t] * 100;
          for (const ground of GROUNDS) {
            for (const text of TEXTS) expect(contrast(tk[text]!, tk[ground]!), `${t} ${text} on ${ground}`).toBeGreaterThanOrEqual(4.5);
            expect(contrast(tk["--border-control"]!, tk[ground]!), `${t} edge on ${ground}`).toBeGreaterThanOrEqual(3);
            expect(contrast(tk["--accent"], tk[ground]!), `${t} accent as words on ${ground}`).toBeGreaterThanOrEqual(4.5);
          }
          // The accent as words on its own tint: a built-in skin's is mixed over the surface (the contract's derived
          // tint); Outfitter's is the accent over nothing, so over whichever ground it lies on.
          for (const ground of skin === "northline" ? GROUNDS : ["--surface"]) expect(contrast(tk["--accent"], mix(tk["--accent"], tk[ground]!, share)), `${t} accent on its tint over ${ground}`).toBeGreaterThanOrEqual(4.5);
          expect(contrast(tk["--accent-fg"]!, tk["--accent"]), `${t} words on the accent`).toBeGreaterThanOrEqual(4.5);
          expect(contrast(tk["--accent-2-fg"]!, tk["--accent-2"]!), `${t} words on the second accent`).toBeGreaterThanOrEqual(4.5);
        }
        // A face is the skin's own list's, never a heading-only face as text.
        if (held.faces.heading !== null) expect(look.faces.heading).toContain(held.faces.heading);
        if (held.faces.text !== null) {
          expect(look.faces.text).toContain(held.faces.text);
          expect(FACE_CATALOGUE[held.faces.text]!.script).not.toBe(true);
        }
      });
    }
  }

  it("keeps a colour that already reads as it is, and says what it shows where it moved", () => {
    const held = holdTheme({ accent: "#2f6f4f", bg: "#777777" }, LOOKS.northline);
    expect(held.held.accent.light).toEqual({ typed: "#2f6f4f", shown: "#2f6f4f" });
    expect(held.held.bg.light.typed).toBe("#777777");
    expect(held.held.bg.light.shown).not.toBe("#777777");
  });
});

describe("the sheet", () => {
  it("is nothing at all while the owner sets nothing", () => {
    for (const skin of SKIN_IDS) expect(brandCss({}, LOOKS[skin])).toBeNull();
    expect(brandCss(null)).toBeNull();
    expect(applyBrand(null)).toBeTypeOf("function");
  });

  it("never names the contract button's colours, face or corners, nor the shop's own faces", () => {
    for (const skin of SKIN_IDS) {
      for (const theme of Object.values(THEMES)) {
        const css = brandCss(theme, LOOKS[skin]) ?? "";
        for (const name of NEVER_WRITTEN) expect(css, `${skin} ${name}`).not.toContain(`${name}:`);
      }
    }
  });

  it("writes the accent under `--accent` in a theme where it moved, and only there", () => {
    // A dark value only: the light theme keeps the skin's own accent, unwritten.
    const css = brandCss({ accentDark: "#ffe14d" }, LOOKS.soft)!;
    const lines = css.split("\n");
    const light = lines.filter((r) => r.startsWith("@media not") || r.includes('[data-theme="light"] {'));
    const dark = lines.filter((r) => r.startsWith("@media (prefers-color-scheme: dark)") || r.includes('[data-theme="dark"] {'));
    expect(light.join("")).not.toContain("--accent:");
    expect(dark.join("")).toContain("--accent:");
    expect(dark.join("")).toContain("--accent-fg:");
  });

  it("follows the shopper's theme on `<html>`, else the device's, as tokens.css does, over a worn skin's blocks", () => {
    const css = brandCss({ accent: "#2f6f4f", bgDark: "#202020" }, LOOKS.northline)!;
    expect(css).toContain('@media not (prefers-color-scheme: dark) { :root:root:root:root:not([data-theme="dark"])');
    expect(css).toContain(':root:root:root:root[data-theme="light"]');
    expect(css).toContain('@media (prefers-color-scheme: dark) { :root:root:root:root:not([data-theme="light"])');
    expect(css).toContain(':root:root:root:root[data-theme="dark"]');
  });

  it("writes only values the hold wrote: a typed colour that does not read is never on the page", () => {
    // The yellow on Poster's light page, and the grey under its black words: both moved in the light theme. (On a dark
    // page the yellow reads as it is, and is drawn as typed.)
    const css = brandCss({ accent: "#ffe14d", bg: "#777777" }, LOOKS.poster)!;
    const light = css.split("\n").filter((r) => r.startsWith("@media not") || r.includes('[data-theme="light"] {'));
    expect(light.join("")).not.toContain("#ffe14d");
    expect(light.join("")).not.toContain("#777777");
    expect(holdTheme({ accent: "#ffe14d" }, LOOKS.poster).held.accent.dark.shown).toBe("#ffe14d");
  });

  it("writes the faces from the skin's list and the kit's corners, whatever the theme", () => {
    const css = brandCss({ headingFace: "fraunces", textFace: "libre-franklin", shape: "square" }, LOOKS.editorial)!;
    expect(css).toContain(`--font-heading: ${FACE_CATALOGUE["fraunces"]!.stack}`);
    expect(css).toContain(`--font-text: ${FACE_CATALOGUE["libre-franklin"]!.stack}`);
    for (const [name, value] of Object.entries(SHAPE_RADII.square)) expect(css).toContain(`${name}: ${value};`);
    // Another skin's face is not this skin's to wear: left as the skin's own.
    expect(brandCss({ headingFace: "fraunces" }, LOOKS.soft)).toBeNull();
  });
});

describe("over a skin package", () => {
  it("holds the owner's colours to the package's own, and leaves its faces standing", () => {
    const look = packageLook(LOOKS.northline, { light: { "--bg": "#101010", "--accent": "#ff00aa" }, dark: {} });
    expect(look.tokens.light["--bg"]).toBe("#101010");
    expect(look.accent.light).toBe("#ff00aa");
    expect(look.tokens.dark["--bg"]).toBe(LOOKS.northline.tokens.dark["--bg"]);
    expect(packageLook(LOOKS.northline, null)).toBe(LOOKS.northline);
    expect(brandCss({ headingFace: "serif" }, look, { packageWorn: true })).toBeNull();
  });
});
