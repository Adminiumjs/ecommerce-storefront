/**
 * The message registry.
 *
 * The app's strings are split across area modules under `../strings/` so they
 * can be authored without one enormous file. This module is the only place that
 * knows they are separate: it flattens them into one bundle per locale, which
 * is what the runtime looks keys up in.
 *
 * Keys must be unique across areas — a later area silently wins a collision —
 * so they are namespaced (`shop.*`, `desk.*`, `pay.*`).
 *
 * PARITY IS A COMPILE ERROR, NOT A RUNTIME FALLBACK. The `Area<>` type below
 * takes English as the source of truth and requires all seven other locales to
 * carry a string for every one of its keys. A missing translation therefore
 * fails `tsc -b` rather than rendering an English sentence inside an Arabic
 * page.
 */
import type { Translated } from "../untranslated.ts";
import { LOCALE_TAGS, type LocaleTag } from "../locales.ts";
import { after } from "../strings/after.ts";
import { chrome } from "../strings/chrome.ts";
import { counter } from "../strings/counter.ts";
import { desk } from "../strings/desk.ts";
import { eu } from "../strings/eu.ts";
import { gate } from "../strings/gate.ts";
import { legal } from "../strings/legal.ts";
import { lettering } from "../strings/lettering.ts";
import { pages } from "../strings/pages.ts";
import { pagesOwn } from "../strings/pages-own.ts";
import { pay } from "../strings/pay.ts";
import { pictures } from "../strings/pictures.ts";
import { shop } from "../strings/shop.ts";
import { skins } from "../strings/skins.ts";
import { theme } from "../strings/theme.ts";

type Area<EN extends Record<string, string>> = { "en-US": EN } & Record<Exclude<LocaleTag, "en-US">, Translated<EN>>;

const AREAS: [
  Area<(typeof chrome)["en-US"]>,
  Area<(typeof shop)["en-US"]>,
  Area<(typeof pay)["en-US"]>,
  Area<(typeof after)["en-US"]>,
  Area<(typeof pages)["en-US"]>,
  Area<(typeof desk)["en-US"]>,
  Area<(typeof eu)["en-US"]>,

  // OS-L: the legal duties' words, on the shop and the desk.
  Area<(typeof legal)["en-US"]>,

  // Plan 84 §1b: the buyer's words printed on a piece.
  Area<(typeof lettering)["en-US"]>,

  // A customer surface's gate: closed, sign in, not invited.
  Area<(typeof gate)["en-US"]>,

  // Selling in person: the person's own language and look, gift cards in batches, orders at the counter.
  Area<(typeof counter)["en-US"]>,

  // Plan 84 §1c: the built-in skins and the owner's theme layer.
  Area<(typeof skins)["en-US"]>,

  // Plan 84 §1c (A5): the owner's Landing pages inside the shop.
  Area<(typeof pagesOwn)["en-US"]>,

  // Plan 84 §1c (A4): the owner's theme layer, its preview band and the desk's Skin pane.
  Area<(typeof theme)["en-US"]>,

  // The desk's product pictures, for somebody whose role opens only the desk.
  Area<(typeof pictures)["en-US"]>,
] = [chrome, shop, pay, after, pages, desk, eu, legal, lettering, gate, counter, skins, pagesOwn, theme, pictures];

export const MESSAGES = Object.fromEntries(
  LOCALE_TAGS.map((t) => [t, Object.assign({}, ...AREAS.map((a) => a[t] ?? {}))]),
) as Record<LocaleTag, Record<string, string>>;

/** Keys are typed off English — the source of truth — so a typo is a compile error. */
export type MessageKey =
  | keyof (typeof chrome)["en-US"]
  | keyof (typeof shop)["en-US"]
  | keyof (typeof pay)["en-US"]
  | keyof (typeof after)["en-US"]
  | keyof (typeof pages)["en-US"]
  | keyof (typeof desk)["en-US"]
  | keyof (typeof eu)["en-US"]
  | keyof (typeof legal)["en-US"]
  | keyof (typeof lettering)["en-US"]
  | keyof (typeof gate)["en-US"]
  | keyof (typeof counter)["en-US"]
  | keyof (typeof skins)["en-US"]
  | keyof (typeof pagesOwn)["en-US"]
  | keyof (typeof theme)["en-US"]
  | keyof (typeof pictures)["en-US"];
