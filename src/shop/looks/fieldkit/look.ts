// SPDX-License-Identifier: MIT
/**
 * WHAT THE PAGE KNOWS OF FIELD KIT, AS PLAIN DATA: its colours in each theme
 * (the grounds an owner's colours are held to, every text token drawn on
 * them, its accents and their words), its tint's share, and its faces.
 * `tokens.test.ts` holds these equal to `tokens.css`. The values are the
 * comp's (`Northline Field Kit.dc.html`, its Tokens screen), which measured
 * 45 pairs per theme, none under AA.
 */
import type { Face, SkinLook } from "../look-type.ts";

/** The faces Field Kit offers, by id: its stacks as `tokens.css` writes them, with Mada for Arabic letters. */
export const FIELDKIT_FACES: Record<string, Face> = {
  archivo: { stack: '"Archivo", "Mada", system-ui, sans-serif', name: "Archivo" },
  barlow: { stack: '"Barlow", "Mada", system-ui, sans-serif', name: "Barlow" },
};

export const FIELDKIT_LOOK: SkinLook = {
  accent: { light: "#435320", dark: "#aec26c" },
  tokens: {
    light: { "--bg": "#ece6d8", "--surface": "#f6f2e8", "--surface-2": "#f0eadd", "--surface-3": "#e2dac8", "--border-control": "#756b57", "--fg": "#1b1d15", "--fg-muted": "#43473a", "--fg-subtle": "#55594a", "--accent-fg": "#f8f5ec", "--accent-2": "#e2f032", "--accent-2-fg": "#16180f", "--pos": "#22622f", "--warn": "#7f4500", "--danger": "#a3231b", "--info": "#1d4f8a" },
    dark: { "--bg": "#13140f", "--surface": "#1b1d16", "--surface-2": "#22251c", "--surface-3": "#2b2f24", "--border-control": "#8e947c", "--fg": "#eeeadc", "--fg-muted": "#cac6b3", "--fg-subtle": "#aaa691", "--accent-fg": "#13140f", "--accent-2": "#e2f032", "--accent-2-fg": "#16180f", "--pos": "#72cc8a", "--warn": "#e3ad55", "--danger": "#ff8f7d", "--info": "#8cb8f5" },
  },
  faces: { heading: ["archivo", "barlow"], text: ["barlow", "archivo"] },
  // 12% in both themes, over `--surface`, as the comp and the contract's `derived` give it.
  accentSoft: { light: 0.12, dark: 0.12 },
};
