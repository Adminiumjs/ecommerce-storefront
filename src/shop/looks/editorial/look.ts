// SPDX-License-Identifier: MIT
/**
 * EDITORIAL, AS PLAIN DATA: its colours in each theme (the grounds an owner's
 * colours are held to, every text token drawn on them, its accents and their
 * words), its accent's share in its tint, and the faces it offers. The values
 * are `tokens.css`'s, and `tokens.test.ts` holds the two equal; they are the
 * family's, for every app that offers Editorial.
 *
 * The faces are Editorial's own, served by its sheet while it is worn: Newsreader for headings, Libre Franklin for
 * text, each with Markazi Text for Arabic letters; Fraunces stays for an owner who chose it before the look was drawn
 * anew. The faces every skin shares (Manrope, the device's stacks) are the theme layer's to add beside them.
 */
import type { Face, SkinLook } from "../look-type.ts";

export const EDITORIAL_FACES: Record<string, Face> = {
  newsreader: { stack: '"Newsreader", "Markazi Text", Georgia, serif', name: "Newsreader" },
  fraunces: { stack: '"Fraunces", "Markazi Text", Georgia, serif', name: "Fraunces" },
  "libre-franklin": { stack: '"Libre Franklin", "Markazi Text", system-ui, sans-serif', name: "Libre Franklin" },
};

export const EDITORIAL_LOOK: SkinLook = {
  accent: { light: "#101313", dark: "#f0f3f3" },
  tokens: {
    light: { "--bg": "#f9fafa", "--surface": "#ffffff", "--surface-2": "#eff1f1", "--surface-3": "#e3e6e6", "--border-control": "#757c7c", "--fg": "#101313", "--fg-muted": "#3f4646", "--fg-subtle": "#555c5c", "--accent-fg": "#ffffff", "--accent-2": "#1d3b45", "--accent-2-fg": "#ffffff", "--pos": "#0a6b4c", "--warn": "#8c4a00", "--danger": "#b01e32", "--info": "#1a52cc" },
    dark: { "--bg": "#0f1212", "--surface": "#171b1b", "--surface-2": "#1e2323", "--surface-3": "#293030", "--border-control": "#838c8c", "--fg": "#f0f3f3", "--fg-muted": "#c1c8c8", "--fg-subtle": "#a5adad", "--accent-fg": "#101313", "--accent-2": "#a9c9d3", "--accent-2-fg": "#0f1212", "--pos": "#3ecf8e", "--warn": "#e0a458", "--danger": "#ff6b6b", "--info": "#6ea8ff" },
  },
  faces: { heading: ["newsreader", "libre-franklin", "fraunces"], text: ["libre-franklin", "newsreader", "fraunces"] },
  // The contract's derived tint: the accent at 12% over `--surface`, both themes.
  accentSoft: { light: 0.12, dark: 0.12 },
};
