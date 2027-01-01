/**
 * POINTS TO CHECK: what this shop decided for every business that runs it, where the law or the tax office may ask
 * something else of one of them. Adminium lists them for the owner in Studio, beside the legal texts, each until
 * somebody marks it as checked. Nothing is blocked while one is open.
 *
 * Not customers' points: those (`points.*`, `src/shop/points.ts`) are what a buyer collects and swaps.
 *
 * The words are in `points-to-check.json`, in the eight languages. They are product research, not legal advice.
 * When a text here changes, raise its point's `rev`: a mark is for the words somebody read. A key is never used again
 * for another matter.
 */
import type { ShippedTag } from "../i18n/locales.ts";

import FILE from "./points-to-check.json" with { type: "json" };

export type InEveryLanguage = Record<ShippedTag, string>;

export interface PointToCheck {
  key: string;
  rev: number;
  ask: "lawyer" | "tax";
  /** ISO codes, or "EU"; none: everywhere. */
  countries?: string[];
  /** What it is about, for the links beside it: a legal text, words of the shop, an e-mail, a setting. */
  where?: string[];
  title: InEveryLanguage;
  does: InEveryLanguage;
  why: InEveryLanguage;
  choice: InEveryLanguage;
}

/** The manifest's `points` block: where a better wording is suggested, the shop's country, and the list. */
export const POINTS_TO_CHECK = FILE as { repository: string; country: { table: string; column: string }; list: PointToCheck[] };
