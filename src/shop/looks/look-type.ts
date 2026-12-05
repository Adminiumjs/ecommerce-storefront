/**
 * WHAT THE PAGE KNOWS OF A BUILT-IN SKIN, AS PLAIN DATA: its colours in each
 * theme (the grounds an owner's colours are held to, every text token drawn
 * on them, its accents and their words), the share of its accent in its tint,
 * and the faces it offers. No drawing and no stylesheet: the owner's theme
 * layer and the desk's Skin pane read the same values the skin's
 * `tokens.css` writes, and each skin's `tokens.test.ts` holds the two equal.
 *
 * Each skin exports its own from `<id>/look.ts`; `data.ts` gathers them.
 */
import type { HoldLook } from "@adminiumjs/skin-kit";

/** A face a skin offers: its CSS stack as the skin's `tokens.css` writes it, its own name (null for a device's), heading only. */
export interface Face {
  stack: string;
  name: string | null;
  /** A heading face only (a script, tall capitals): never the text. */
  script?: true;
}

export interface SkinLook extends HoldLook {
  /** The faces it offers for headings and for text, by id, its own first (`FACES` in each skin's `look.ts`). */
  faces: { heading: readonly string[]; text: readonly string[] };
  /** The accent's share in its tint (`--accent-soft`) per theme, a fraction (0.12 = 12%). */
  accentSoft: Readonly<Record<"light" | "dark", number>>;
}
