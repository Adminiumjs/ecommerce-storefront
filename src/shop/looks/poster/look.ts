// SPDX-License-Identifier: MIT
/**
 * WHAT THE PAGE KNOWS OF POSTER, AS PLAIN DATA: its colours in each theme
 * (the grounds an owner's colours are held to, every text token drawn on
 * them, its accents and their words), its tint's share, and its faces.
 * `tokens.test.ts` holds these equal to `tokens.css`. The values are the
 * family's. Bricolage Grotesque stays for an owner who chose it before the look was drawn anew.
 */
import type { Face, SkinLook } from "../look-type.ts";

/** The faces Poster offers, by id: its stacks as `tokens.css` writes them, with Changa for Arabic letters. */
export const POSTER_FACES: Record<string, Face> = {
  "sofia-condensed": { stack: '"Sofia Sans Extra Condensed", "Changa", system-ui, sans-serif', name: "Sofia Sans Extra Condensed" },
  bricolage: { stack: '"Bricolage Grotesque", "Changa", system-ui, sans-serif', name: "Bricolage Grotesque" },
  "dm-sans": { stack: '"DM Sans", "Changa", system-ui, sans-serif', name: "DM Sans" },
};

export const POSTER_LOOK: SkinLook = {
  accent: { light: "#a52705", dark: "#ff9874" },
  tokens: {
    light: { "--bg": "#ffffff", "--surface": "#ffffff", "--surface-2": "#f3f1ea", "--surface-3": "#e8e5da", "--border-control": "#77736a", "--fg": "#141311", "--fg-muted": "#45433d", "--fg-subtle": "#58554d", "--accent-fg": "#ffffff", "--accent-2": "#ffc629", "--accent-2-fg": "#141311", "--pos": "#0a6b4c", "--warn": "#8c4a00", "--danger": "#b01e32", "--info": "#1a52cc" },
    dark: { "--bg": "#141311", "--surface": "#1c1b18", "--surface-2": "#242320", "--surface-3": "#302e2a", "--border-control": "#8f8b80", "--fg": "#f7f5ee", "--fg-muted": "#cbc8bd", "--fg-subtle": "#b0ada2", "--accent-fg": "#141311", "--accent-2": "#ffc629", "--accent-2-fg": "#141311", "--pos": "#3ecf8e", "--warn": "#e0a458", "--danger": "#ff6b6b", "--info": "#6ea8ff" },
  },
  faces: { heading: ["sofia-condensed", "dm-sans", "bricolage"], text: ["dm-sans", "bricolage"] },
  // 12% in both themes, as the contract derives it: the family's dark 20% read 4.22:1 over `--surface-3`.
  accentSoft: { light: 0.12, dark: 0.12 },
};
