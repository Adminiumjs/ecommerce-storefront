/**
 * THE OWNER'S THEME OVER THE SKIN THE SHOP WEARS, FROM ITS SETTINGS ROW: the
 * accent and the second accent, the page and card grounds (each a light and
 * an optional dark value), the heading and text faces, the corners
 * (`theme.ts` reads them; the desk's Skin pane writes them). Whatever the
 * owner leaves empty stays as the worn skin draws it, and a shop that sets
 * nothing gets no sheet at all.
 *
 * EVERY COLOUR IS HELD TO AA IN BOTH THEMES, WHATEVER IS TYPED, by the skin
 * kit's own hold (`holdOwnerTheme`), over the worn skin's colours
 * (`looks/data.ts`): the accent darkened or lightened until its words read on
 * it and it reads as words on every ground and on its own tint (at the skin's
 * own share); a ground moved toward the skin's own until every text and
 * control edge reads on it. A colour that already reads is kept as it is;
 * anything that is no colour is ignored. A face is one of the worn skin's
 * list (`allowedFace`), the corners one of the kit's three shapes
 * (`SHAPE_RADII`, `--radius-block` too).
 *
 * THE CONTRACT BUTTON KEEPS THE SHOP'S OWN LOOK (CD32, `contract-lock.css`):
 * its colours are `--app-contract-*`, written from `--accent-light` and
 * `--accent-dark`, its face `--app-font-text` and its corners
 * `--app-contract-radius`. The sheet below writes none of those: the owner's
 * accent is `--accent` itself (as every skin writes it), so Outfitter's own
 * `--accent: var(--accent-light)` gives way and the button does not.
 *
 * WRITTEN AS ONE SHEET OF ITS OWN, never a `style`: per theme, only the
 * tokens the hold changed, and the accent (with its words) only in a theme
 * where it moved (`moved`, engine O7); the faces and corners whatever the
 * theme. On four `:root`s, so it outweighs `tokens.css` and a worn skin's
 * blocks (`:root[data-skin=…]` and its dark one) whatever order the sheets
 * load in. The shop names its theme on `<html>` only when the shopper chose
 * one (`Preferences.tsx`); otherwise the device's preference decides, as in
 * `tokens.css`. Every value is one the hold wrote, never what was typed. The
 * desk keeps the page's own: the sheet is set while the shop is drawn
 * (`ShopApp`) and taken away after.
 *
 * Over an install's own skin package (the kit's, `skin/kit.tsx`), the
 * colours and corners are held to the package's own colours
 * (`packageLook`); its faces stand (a package lists none).
 */
import { holdOwnerTheme, parseHex, type HeldTheme, type HoldLook, type OwnerTheme, type ResolvedTokens } from "@adminiumjs/skin-kit";

import { FACE_CATALOGUE, LOOKS, type SkinLook } from "./looks/data.ts";

/** The share of the accent in its tint per theme, as each skin draws it (`--accent-soft`). */
const softOf = (look: HoldLook): Readonly<Record<"light" | "dark", number>> => (look as Partial<SkinLook>).accentSoft ?? { light: 0.1, dark: 0.2 };

/** The owner's theme held over a look: the kit's hold, with the look's faces and its tint's share. */
export function holdTheme(theme: OwnerTheme | null, look: HoldLook = LOOKS.northline): HeldTheme {
  return holdOwnerTheme(look, theme ?? {}, { faces: FACE_CATALOGUE, accentSoft: softOf(look) });
}

/**
 * A worn skin package's own colours over the look beneath it, as the hold reads them: each of the look's tokens the
 * package sets as `#rrggbb` (its `ResolvedTokens`), and its accent. The owner's colours are then held to what a
 * shopper really sees under the package.
 */
export function packageLook(look: HoldLook, tokens: ResolvedTokens | null): HoldLook {
  if (tokens === null) return look;
  const theirs = (theme: "light" | "dark"): Readonly<Record<string, string>> => tokens[theme] ?? {};
  const over = (theme: "light" | "dark") => Object.fromEntries(Object.entries(look.tokens[theme]).map(([name, own]) => [name, parseHex(theirs(theme)[name]) ?? own]));
  return {
    ...look,
    tokens: { light: over("light"), dark: over("dark") },
    accent: { light: parseHex(theirs("light")["--accent"]) ?? look.accent.light, dark: parseHex(theirs("dark")["--accent"]) ?? look.accent.dark },
  };
}

/** The tokens the sheet never writes: the contract button's own and the shop's own faces (CD32). */
export const NEVER_WRITTEN: readonly string[] = ["--accent-light", "--accent-dark", "--app-contract-bg", "--app-contract-fg", "--app-contract-edge", "--app-contract-ring", "--app-contract-radius", "--app-font-text", "--app-font-mono", "--font-mono"];

const rule = (selector: string, vars: Readonly<Record<string, string>>) => `${selector} { ${Object.entries(vars).map(([name, value]) => `${name}: ${value};`).join(" ")} }`;

/** Four `:root`s: outweighs `tokens.css` and a worn skin's blocks. */
const ROOT = ":root:root:root:root";

/** Each theme's selectors, as `tokens.css` writes its own: the shopper's choice on `<html>`, else the device's. */
const THEMED: Record<"light" | "dark", (body: string) => string> = {
  light: (body) => `@media not (prefers-color-scheme: dark) { ${ROOT}:not([data-theme="dark"]) { ${body} } }\n${ROOT}[data-theme="light"] { ${body} }`,
  dark: (body) => `@media (prefers-color-scheme: dark) { ${ROOT}:not([data-theme="light"]) { ${body} } }\n${ROOT}[data-theme="dark"] { ${body} }`,
};

/**
 * The rules the owner's theme sets on the page, or null when it sets none. Every value is one the hold wrote, never
 * what was typed, so nothing but these properties can reach the page. `packageWorn`: a skin package's faces stand.
 */
export function brandCss(theme: OwnerTheme | null, look: HoldLook = LOOKS.northline, options: { packageWorn?: boolean } = {}): string | null {
  const owner: OwnerTheme = theme ?? {};
  const held = holdTheme(options.packageWorn === true ? { ...owner, headingFace: null, textFace: null } : owner, look);
  const rules: string[] = [];
  for (const t of ["light", "dark"] as const) {
    const vars: Record<string, string> = {};
    for (const [name, value] of Object.entries(held.vars[t])) if (name !== "--accent-fg" && !NEVER_WRITTEN.includes(name)) vars[name] = value;
    // The accent of a theme the hold left as the look's own keeps the look's own (and its words).
    if (held.accentPair !== null && held.moved?.[t] === true) {
      vars["--accent"] = held.accentPair[t];
      vars["--accent-fg"] = held.tokens[t]["--accent-fg"] ?? look.tokens[t]["--accent-fg"]!;
    }
    if (Object.keys(vars).length === 0) continue;
    rules.push(THEMED[t](Object.entries(vars).map(([name, value]) => `${name}: ${value};`).join(" ")));
  }
  const common = Object.fromEntries(Object.entries(held.common).filter(([name]) => !NEVER_WRITTEN.includes(name)));
  if (Object.keys(common).length > 0) rules.push(rule(ROOT, common));
  return rules.length === 0 ? null : rules.join("\n");
}

/** A sheet of its own on the page (no inline style): adopted where the browser can, a `<style>` element otherwise. */
function putCss(css: string): () => void {
  const doc = document as Document & { adoptedStyleSheets?: CSSStyleSheet[] };
  try {
    if (Array.isArray(doc.adoptedStyleSheets) && typeof CSSStyleSheet === "function" && "replaceSync" in CSSStyleSheet.prototype) {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(css);
      doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, sheet];
      return () => {
        doc.adoptedStyleSheets = (doc.adoptedStyleSheets ?? []).filter((s) => s !== sheet);
      };
    }
  } catch {
    // an older browser: the element below
  }
  const el = document.createElement("style");
  el.dataset["brand"] = "shop";
  el.textContent = css;
  document.head.append(el);
  return () => el.remove();
}

/** Set the owner's theme on the page, held over the look it wears; gives back what puts the page as it was. */
export function applyBrand(theme: OwnerTheme | null, look: HoldLook = LOOKS.northline, options: { packageWorn?: boolean } = {}): () => void {
  if (typeof document === "undefined") return () => {};
  const css = brandCss(theme, look, options);
  return css === null ? () => {} : putCss(css);
}
