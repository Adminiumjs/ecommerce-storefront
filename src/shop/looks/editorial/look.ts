// SPDX-License-Identifier: MIT
/**
 * EDITORIAL, AS PLAIN DATA: its colours in each theme (the grounds an owner's
 * colours are held to, every text token drawn on them, its accents and their
 * words), its accent's share in its tint, and the faces it offers. The values
 * are `tokens.css`'s, and `tokens.test.ts` holds the two equal; they are the
 * family's, as Maker Shop and Hotel Reservations wear them.
 *
 * The faces are Editorial's own two, served by its sheet while it is worn:
 * Fraunces for headings, Libre Franklin for text and headings, each with
 * Markazi Text for Arabic letters. The faces every skin shares (Manrope, the
 * device's stacks) are the theme layer's to add beside them.
 */
import type { Face, SkinLook } from "../look-type.ts";

export const EDITORIAL_FACES: Record<string, Face> = {
  fraunces: { stack: '"Fraunces", "Markazi Text", Georgia, serif', name: "Fraunces" },
  "libre-franklin": { stack: '"Libre Franklin", "Markazi Text", system-ui, sans-serif', name: "Libre Franklin" },
};

export const EDITORIAL_LOOK: SkinLook = {
  accent: { light: "#8a1d14", dark: "#f2a091" },
  tokens: {
    light: { "--bg": "#f4f0e8", "--surface": "#fbf9f4", "--surface-2": "#f7f3ec", "--surface-3": "#ebe5d9", "--border-control": "#8c8270", "--fg": "#17150f", "--fg-muted": "#47423a", "--fg-subtle": "#57513f", "--accent-fg": "#ffffff", "--accent-2": "#1f3a5f", "--accent-2-fg": "#ffffff", "--pos": "#0a6b4c", "--warn": "#8c4a00", "--danger": "#b01e32", "--info": "#1a52cc" },
    dark: { "--bg": "#12110e", "--surface": "#1a1915", "--surface-2": "#211f1a", "--surface-3": "#2b2822", "--border-control": "#8d8676", "--fg": "#f2eee4", "--fg-muted": "#c8c1b2", "--fg-subtle": "#ada596", "--accent-fg": "#17150f", "--accent-2": "#a9c2e3", "--accent-2-fg": "#12110e", "--pos": "#3ecf8e", "--warn": "#e0a458", "--danger": "#ff6b6b", "--info": "#6ea8ff" },
  },
  faces: { heading: ["fraunces", "libre-franklin"], text: ["libre-franklin", "fraunces"] },
  // The contract's derived tint: the accent at 12% over `--surface`, both themes.
  accentSoft: { light: 0.12, dark: 0.12 },
};
