/**
 * WHAT THE THEME LAYER KNOWS OF EVERY BUILT-IN SKIN, GATHERED: each skin's
 * colours in each theme, its accent's share in its tint, and the faces an
 * owner may choose over it for headings and for text. Plain data, no drawing
 * and no sheet: the shop's hold (`../brand.ts`) and the desk's Skin pane read
 * the same values each skin's `tokens.css` writes (each skin's
 * `tokens.test.ts` holds its `look.ts` equal to them; `data.test.ts` holds
 * Outfitter's below equal to `../../styles/tokens.css`), so what an owner
 * reads in the pane is what a shopper sees.
 *
 * THE FACES. A skin offers its own faces (the ones its sheet serves while it
 * is worn, so a chosen face is always loaded), then Manrope (always served by
 * `base.css`) and three stacks every device has. A
 * heading-only face (Soft's Pacifico) is never the text. The first of each
 * list is the skin's own. Outfitter's is Instrument Sans.
 */
import type { FaceCatalogue, HoldLook } from "@adminiumjs/skin-kit";

import { EDITORIAL_FACES, EDITORIAL_LOOK } from "./editorial/look.ts";
import { FIELDKIT_FACES, FIELDKIT_LOOK } from "./fieldkit/look.ts";
import type { Face, SkinLook } from "./look-type.ts";
import { POSTER_FACES, POSTER_LOOK } from "./poster/look.ts";
import { SOFT_FACES, SOFT_LOOK } from "./soft/look.ts";
import { SKIN_IDS, type SkinId } from "./ids.ts";

/** The faces every skin offers beside its own: Manrope and the device's three. */
export const SHARED_FACES: Readonly<Record<string, Face>> = {
  manrope: { stack: '"Manrope", "Noto Sans Arabic", system-ui, sans-serif', name: "Manrope" },
  system: { stack: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', name: null },
  serif: { stack: 'ui-serif, "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, Cambria, "Times New Roman", serif', name: null },
  rounded: { stack: 'ui-rounded, "Hiragino Maru Gothic ProN", Quicksand, Comfortaa, Manjari, "Arial Rounded MT", "Arial Rounded MT Bold", Calibri, sans-serif', name: null },
};
const SHARED = Object.keys(SHARED_FACES);

/** Outfitter's own face, which `base.css` serves whatever is worn: the app's text face and the contract button's. */
export const OUTFITTER_FACES: Readonly<Record<string, Face>> = {
  instrument: { stack: '"Instrument Sans", "Noto Sans Arabic", system-ui, sans-serif', name: "Instrument Sans" },
};

/** Every face any skin offers, by the id the settings keep (`heading_face`, `text_face`). */
export const FACES: Readonly<Record<string, Face>> = { ...SHARED_FACES, ...OUTFITTER_FACES, ...SOFT_FACES, ...EDITORIAL_FACES, ...POSTER_FACES, ...FIELDKIT_FACES };
export const FACE_IDS: readonly string[] = Object.keys(FACES);
export const isFaceId = (value: unknown): value is string => typeof value === "string" && Object.hasOwn(FACES, value);

/** The catalogue as the skin kit reads it (`holdOwnerTheme`'s `faces`, `allowedFace`). */
export const FACE_CATALOGUE: FaceCatalogue = Object.fromEntries(FACE_IDS.map((id) => [id, FACES[id]!.script === true ? { stack: FACES[id]!.stack, script: true } : { stack: FACES[id]!.stack }]));

/**
 * Outfitter's own colours, as `../../styles/tokens.css` writes them, flattened: the hold's grounds, every text and
 * edge token drawn on them, and its accents' words. Its accent pair is `--accent-light`/`--accent-dark` (the
 * contract button's too, which the owner's accent never moves); its tint is the accent at 10% light, 20% dark.
 */
export const NORTHLINE_LOOK: SkinLook = {
  accent: { light: "#17191a", dark: "#f2f2ee" },
  tokens: {
    light: { "--bg": "#ffffff", "--surface": "#ffffff", "--surface-2": "#f5f5f2", "--surface-3": "#f0f0ec", "--border-control": "#7c7f7c", "--fg": "#17191a", "--fg-muted": "#474b4d", "--fg-subtle": "#5c6062", "--accent-fg": "#ffffff", "--accent-2": "#a83b0e", "--accent-2-fg": "#ffffff", "--pos": "#0b7956", "--warn": "#a45500", "--danger": "#c8263a", "--info": "#1c59e0" },
    dark: { "--bg": "#121314", "--surface": "#191a1c", "--surface-2": "#202224", "--surface-3": "#2b2d30", "--border-control": "#82857f", "--fg": "#f2f2ee", "--fg-muted": "#c0c2be", "--fg-subtle": "#a6a9a5", "--accent-fg": "#121314", "--accent-2": "#ff9a6b", "--accent-2-fg": "#121314", "--pos": "#3ecf8e", "--warn": "#e0a458", "--danger": "#ff6b6b", "--info": "#6ea8ff" },
  },
  faces: { heading: ["instrument"], text: ["instrument"] },
  accentSoft: { light: 0.1, dark: 0.2 },
};

/** A skin's look with the shared faces after its own. */
const withShared = (look: SkinLook): SkinLook => ({ ...look, faces: { heading: [...look.faces.heading, ...SHARED], text: [...look.faces.text, ...SHARED] } });

/** Each built-in skin as the theme layer reads it, Outfitter's first. */
export const LOOKS: Readonly<Record<SkinId, SkinLook>> = {
  northline: withShared(NORTHLINE_LOOK),
  soft: withShared(SOFT_LOOK),
  editorial: withShared(EDITORIAL_LOOK),
  poster: withShared(POSTER_LOOK),
  fieldkit: withShared(FIELDKIT_LOOK),
};

/** Every skin's look, in the switch's order. */
export const ALL_LOOKS: readonly [SkinId, SkinLook][] = SKIN_IDS.map((id) => [id, LOOKS[id]]);

export type { HoldLook, SkinLook };
