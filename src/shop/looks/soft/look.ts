// SPDX-License-Identifier: MIT
/**
 * SOFT, AS PLAIN DATA: its colours in each theme (the grounds an owner's
 * colours are held to, every text token drawn on them, its accents and their
 * words), its accent's share in its tint, and the faces it offers. The values
 * are `tokens.css`'s, and `tokens.test.ts` holds the two equal; they are the
 * family's, as Ordering's `SOFT_LOOK` measured them.
 *
 * The faces are Soft's own, served by its sheet while it is worn: Figtree for headings and text; Nunito, and Pacifico
 * for headings only (a script), stay for an owner who chose one of them before the look was drawn anew. The faces
 * every skin shares (Manrope, the device's stacks) are the theme layer's to add beside them.
 */
import type { Face, SkinLook } from "../look-type.ts";

export const SOFT_FACES: Record<string, Face> = {
  figtree: { stack: '"Figtree", "Baloo Bhaijaan 2", ui-rounded, sans-serif', name: "Figtree" },
  nunito: { stack: '"Nunito", "Baloo Bhaijaan 2", ui-rounded, sans-serif', name: "Nunito" },
  pacifico: { stack: '"Pacifico", "Baloo Bhaijaan 2", ui-rounded, cursive', name: "Pacifico", script: true },
};

export const SOFT_LOOK: SkinLook = {
  accent: { light: "#2c5a48", dark: "#a3d1b9" },
  tokens: {
    light: { "--bg": "#fcfbf8", "--surface": "#ffffff", "--surface-2": "#f5f3ed", "--surface-3": "#eae7de", "--fg": "#1f2b26", "--fg-muted": "#47544e", "--fg-subtle": "#56625c", "--pos": "#0a6b4c", "--warn": "#8c4a00", "--danger": "#b01e32", "--info": "#1a52cc", "--border-control": "#7b8078", "--accent-fg": "#ffffff", "--accent-2": "#efdccd", "--accent-2-fg": "#4a2a1a" },
    dark: { "--bg": "#131a17", "--surface": "#1a221e", "--surface-2": "#1f2823", "--surface-3": "#2a352f", "--fg": "#f1f3ec", "--fg-muted": "#c3ccc4", "--fg-subtle": "#a9b4ac", "--pos": "#3ecf8e", "--warn": "#e0a458", "--danger": "#ff6b6b", "--info": "#6ea8ff", "--border-control": "#829087", "--accent-fg": "#12201a", "--accent-2": "#4a3527", "--accent-2-fg": "#f4dcc9" },
  },
  faces: { heading: ["figtree", "nunito", "pacifico"], text: ["figtree", "nunito"] },
  // The contract's derived tint: the accent at 12% over `--surface`, both themes.
  accentSoft: { light: 0.12, dark: 0.12 },
};
