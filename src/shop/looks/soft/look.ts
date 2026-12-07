// SPDX-License-Identifier: MIT
/**
 * SOFT, AS PLAIN DATA: its colours in each theme (the grounds an owner's
 * colours are held to, every text token drawn on them, its accents and their
 * words), its accent's share in its tint, and the faces it offers. The values
 * are `tokens.css`'s, and `tokens.test.ts` holds the two equal; they are the
 * family's, as Ordering's `SOFT_LOOK` measured them.
 *
 * The faces are Soft's own two, served by its sheet while it is worn: Nunito
 * for headings and text, Pacifico for headings only (a script). The faces
 * every skin shares (Manrope, the device's stacks) are the theme layer's to
 * add beside them.
 */
import type { Face, SkinLook } from "../look-type.ts";

export const SOFT_FACES: Record<string, Face> = {
  nunito: { stack: '"Nunito", "Baloo Bhaijaan 2", ui-rounded, sans-serif', name: "Nunito" },
  pacifico: { stack: '"Pacifico", "Baloo Bhaijaan 2", ui-rounded, cursive', name: "Pacifico", script: true },
};

export const SOFT_LOOK: SkinLook = {
  accent: { light: "#a83c62", dark: "#f4a9c3" },
  tokens: {
    light: { "--bg": "#fbf6f2", "--surface": "#ffffff", "--surface-2": "#fdf9f6", "--surface-3": "#f6ece6", "--fg": "#2b2131", "--fg-muted": "#584b5c", "--fg-subtle": "#66596a", "--pos": "#0a6b4c", "--warn": "#8c4a00", "--danger": "#b01e32", "--info": "#1a52cc", "--border-control": "#8e7870", "--accent-fg": "#ffffff", "--accent-2": "#dfeee4", "--accent-2-fg": "#244a37" },
    dark: { "--bg": "#16121a", "--surface": "#1f1a24", "--surface-2": "#26202c", "--surface-3": "#2f2836", "--fg": "#f7eff4", "--fg-muted": "#d2c4cd", "--fg-subtle": "#b8aab3", "--pos": "#3ecf8e", "--warn": "#e0a458", "--danger": "#ff6b6b", "--info": "#6ea8ff", "--border-control": "#8a7c8f", "--accent-fg": "#1d1219", "--accent-2": "#2a3b31", "--accent-2-fg": "#b9e3c9" },
  },
  faces: { heading: ["nunito", "pacifico"], text: ["nunito"] },
  // The contract's derived tint: the accent at 12% over `--surface`, both themes.
  accentSoft: { light: 0.12, dark: 0.12 },
};
