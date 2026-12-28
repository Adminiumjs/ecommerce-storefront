// SPDX-License-Identifier: MIT
/**
 * WHAT THE PAGE KNOWS OF FIELD KIT, AS PLAIN DATA: its colours in each theme
 * (the grounds an owner's colours are held to, every text token drawn on
 * them, its accents and their words), its tint's share, and its faces.
 * `tokens.test.ts` holds these equal to `tokens.css`.
 */
import type { Face, SkinLook } from "../look-type.ts";

/** The faces Field Kit offers, by id: its stacks as `tokens.css` writes them, with Mada for Arabic letters. */
export const FIELDKIT_FACES: Record<string, Face> = {
  archivo: { stack: '"Archivo", "Mada", system-ui, sans-serif', name: "Archivo" },
  barlow: { stack: '"Barlow", "Mada", system-ui, sans-serif', name: "Barlow" },
};

export const FIELDKIT_LOOK: SkinLook = {
  accent: { light: "#0e4d5e", dark: "#8fcfe0" },
  tokens: {
    light: { "--bg": "#eceff0", "--surface": "#ffffff", "--surface-2": "#f3f5f6", "--surface-3": "#dfe4e6", "--border-control": "#6b777c", "--fg": "#0f1719", "--fg-muted": "#3d494d", "--fg-subtle": "#4f5b60", "--accent-fg": "#ffffff", "--accent-2": "#ff6b1a", "--accent-2-fg": "#1a0d04", "--pos": "#0a6349", "--warn": "#854500", "--danger": "#a81d2e", "--info": "#1a4fbd" },
    dark: { "--bg": "#0c1214", "--surface": "#141c1f", "--surface-2": "#1a2427", "--surface-3": "#243034", "--border-control": "#7f9097", "--fg": "#edf2f3", "--fg-muted": "#becacd", "--fg-subtle": "#a1afb4", "--accent-fg": "#0c1214", "--accent-2": "#ff7d33", "--accent-2-fg": "#1a0d04", "--pos": "#72cc8a", "--warn": "#e3ad55", "--danger": "#ff8f7d", "--info": "#8cb8f5" },
  },
  faces: { heading: ["archivo", "barlow"], text: ["barlow", "archivo"] },
  // 12% in both themes, over `--surface`, as the comp and the contract's `derived` give it.
  accentSoft: { light: 0.12, dark: 0.12 },
};
