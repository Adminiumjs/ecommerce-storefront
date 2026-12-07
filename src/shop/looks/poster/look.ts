// SPDX-License-Identifier: MIT
/**
 * WHAT THE PAGE KNOWS OF POSTER, AS PLAIN DATA: its colours in each theme
 * (the grounds an owner's colours are held to, every text token drawn on
 * them, its accents and their words), its tint's share, and its faces.
 * `tokens.test.ts` holds these equal to `tokens.css`. The values are the
 * family's, as Online Ordering's `POSTER_LOOK` measured them.
 */
import type { Face, SkinLook } from "../look-type.ts";

/** The faces Poster offers, by id: its stacks as `tokens.css` writes them, with Changa for Arabic letters. */
export const POSTER_FACES: Record<string, Face> = {
  bricolage: { stack: '"Bricolage Grotesque", "Changa", system-ui, sans-serif', name: "Bricolage Grotesque" },
  "dm-sans": { stack: '"DM Sans", "Changa", system-ui, sans-serif', name: "DM Sans" },
};

export const POSTER_LOOK: SkinLook = {
  accent: { light: "#1c3dd1", dark: "#93a8ff" },
  tokens: {
    light: { "--bg": "#fff8e6", "--surface": "#ffffff", "--surface-2": "#fff2d1", "--surface-3": "#ffe6a6", "--border-control": "#18181c", "--fg": "#111114", "--fg-muted": "#3b3b43", "--fg-subtle": "#4a4a53", "--accent-fg": "#ffffff", "--accent-2": "#ff6a3d", "--accent-2-fg": "#111114", "--pos": "#0a6b4c", "--warn": "#8c4a00", "--danger": "#b01e32", "--info": "#1a52cc" },
    dark: { "--bg": "#0e0e11", "--surface": "#18181d", "--surface-2": "#202027", "--surface-3": "#2b2b34", "--border-control": "#f3f1ea", "--fg": "#f8f6f0", "--fg-muted": "#cecbc3", "--fg-subtle": "#b3b0a8", "--accent-fg": "#0e0e11", "--accent-2": "#ff8c66", "--accent-2-fg": "#0e0e11", "--pos": "#3ecf8e", "--warn": "#e0a458", "--danger": "#ff6b6b", "--info": "#6ea8ff" },
  },
  faces: { heading: ["bricolage", "dm-sans"], text: ["dm-sans", "bricolage"] },
  // 12% in both themes, as the contract derives it: the family's dark 20% read 4.22:1 over `--surface-3`.
  accentSoft: { light: 0.12, dark: 0.12 },
};
