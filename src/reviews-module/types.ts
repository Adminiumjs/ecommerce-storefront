/**
 * The reviews module: one copy of the same files in every app that shows reviews, byte for byte.
 *
 * Never edit a copy in an app other than the Online Shop's: change the master in
 * `ecommerce-storefront/src/reviews-module/`, run `node scripts/reviews-module-hash.mjs`, and copy the folder whole.
 * Each app's tests check its copy against `HASHES`.
 *
 * The module imports nothing of an app. It is given what it reads (`RvSource`), the words in the app's own word
 * files (`RvWords`, and for staff `RvStaffWords`), the app's links, its language and its settings, and it draws with
 * the skin kit's tokens. Its staff parts (`Moderation.tsx`) draw with the app's own classes (`RvParts`).
 */

/** Every word the module shows. Each app keeps them in its own word files (8 languages, plurals with `|`). */
export const RV_KEYS = [
  "block.title",
  "block.count",
  "block.seeAll",
  "stars.label",
  "stars.count",
  "page.title",
  "page.stars",
  "page.allStars",
  "page.thing",
  "page.allThings",
  "page.noMatch",
  "page.newer",
  // The fixed list a review may be taken down for, and never for its stars.
  "page.takenDown",
  "page.older",
  "page.pages",
  "page.pageN",
  "page.shown",
  "card.reply",
  "form.title",
  "form.rating",
  "form.star",
  "form.errStars",
  "form.titleLabel",
  "form.body",
  "form.errAddress",
  // The name a private review is sent with (only the team sees it); a review that may go up names it in its promise.
  "form.sentAs",
  "form.promisePrivate",
  "form.promiseChecked",
  "form.promiseNow",
  // A patient's own say (a practice): the unticked box, what no tick means, and the name it shows with.
  "form.mayShow",
  "form.notTicked",
  "form.nameLegend",
  "form.send",
  "form.failed",
  "form.takeDown",
  "thanks.title",
  // What the engine said of it: on the site now, or waiting to be checked (never why).
  "thanks.published",
  "thanks.waiting",
  "thanks.elsewhere",
  "thanks.back",
  "already.title",
  "expired.title",
  "loading",
] as const;
export type RvKey = (typeof RV_KEYS)[number];

/** A word, with its `{placeholders}` filled and, given a count, the plural form for it. */
export type RvWords = (key: RvKey, vars?: Readonly<Record<string, string | number>>, count?: number) => string;

/** Every word the staff parts show: the mode, its one-time note, why a review waits, and Delete. */
export const RV_STAFF_KEYS = [
  "mode.label",
  "mode.check",
  "mode.checkHint",
  "mode.hold",
  "mode.holdHint",
  "mode.open",
  "mode.openHint",
  "mode.applies",
  "note.title",
  "note.body",
  "note.switch",
  "note.keep",
  "held.held",
  "held.advice",
  "held.siteOff",
  "held.notAllowed",
  "held.abuse",
  "held.webAddress",
  "held.phone",
  "held.copied",
  "held.shouting",
  "held.nameAbuse",
  "delete.open",
  "delete.title",
  "delete.why",
  "delete.cantUndo",
  "delete.err",
  "delete.confirm",
  "delete.cancel",
  "reason.abusive",
  "reason.namesSomeone",
  "reason.notAboutUs",
  "reason.looksFake",
  "reason.authorAsked",
] as const;
export type RvStaffKey = (typeof RV_STAFF_KEYS)[number];
export type RvStaffWords = (key: RvStaffKey, vars?: Readonly<Record<string, string | number>>, count?: number) => string;

/**
 * How a new review goes out, as the engine names it: `check` each first (every review waits), `hold` (published at
 * once, held when the filter finds something), `open` (published at once, no filter). Addresses are refused in all.
 */
export const RV_MODES = ["check", "hold", "open"] as const;
export type RvMode = (typeof RV_MODES)[number];

/** The fixed list a review is hidden or deleted for: never its stars. */
export const RV_REASONS = ["abusive", "names-someone", "not-about-us", "looks-fake", "author-asked"] as const;
export type RvReason = (typeof RV_REASONS)[number];

/** What the engine's filter found, as codes, in its order. */
export const RV_HOLD_CODES = ["abuse", "web-address", "phone", "copied", "shouting", "name-abuse"] as const;
export type RvHoldCode = (typeof RV_HOLD_CODES)[number];

/** Why one review waits, as the engine keeps it beside the review (codes only). */
export interface RvHold {
  id: string;
  /** The filter's codes; one the module does not know is left out. */
  reasons: RvHoldCode[];
  /** Never published: taken while the site showed none, or its person did not say it may be shown. */
  private: "site-off" | "not-allowed" | null;
  /** How reviews went out when it was taken. */
  mode: RvMode;
  /** Kept waiting for its reasons (only in `hold`). */
  held: boolean;
}

/**
 * The class names of the app's own look, for the staff parts: each is laid beside the module's own `rv-st-` class.
 * One left out is simply not set.
 */
export interface RvParts {
  button?: string;
  primary?: string;
  danger?: string;
  note?: string;
  warn?: string;
  hint?: string;
  title?: string;
  strong?: string;
  fieldset?: string;
  check?: string;
  error?: string;
  buttons?: string;
}

/** One published review, as Forms & surveys keeps it. */
export interface RvReview {
  id: string;
  stars: number;
  title: string | null;
  body: string | null;
  /** The name it shows ("Ava R."); empty for none, when the module shows the app's fallback word. */
  name: string | null;
  at: string | null;
  /** What it is about: its key, as the app's catalogue names it. */
  about: string | null;
  reply: string | null;
}

/** The totals of the app (about nothing) or of one thing: how many, their sum, and how many of each star, five first. */
export interface RvTotals {
  count: number;
  sum: number;
  bars: readonly [number, number, number, number, number];
}

/** A thing reviews are about (a product, a room type, a show): its key, and the app's own name for it. */
export interface RvThing {
  key: string;
  name: string;
}

export interface RvQuery {
  /** One thing's reviews, or the app's. */
  about: string | null;
  /** Reviews with this many stars, or all. */
  stars: number | null;
  limit: number;
  /** Reviews skipped first: an offset, or with `after`, the ones past that cursor (read on, 50 at a time). */
  offset: number;
  /**
   * Past the numbered pages: the engine's cursor to read on from (an earlier page's `next`), or "" for the newest.
   * Never made here: the engine writes it from the values it stores, which are not always the ones it answers.
   */
  after?: string | null;
}

export interface RvPage {
  list: RvReview[];
  /** The rows the filters match, counted on the first page only (capped by the server: `atLeast`). */
  count: { rows: number; atLeast: boolean } | null;
  /** Read by cursor (`after`): the engine's cursor to the page after this one, null at the end. Else null. */
  next: string | null;
}

/** What the module reads: published reviews and their totals. A null is "reviews are not shown here". */
export interface RvSource {
  /** The totals of one thing, or of the app (`null`): null when there are none to show. */
  totals(about: string | null): Promise<RvTotals | null>;
  /** The totals of every thing with a review: which a filter offers. */
  things(): Promise<Map<string, RvTotals>>;
  page(query: RvQuery): Promise<RvPage>;
}

/** A review the "How was it?" page sends. */
export interface RvSent {
  stars: number;
  title: string | null;
  body: string | null;
  /** Only with a person's own say (`consent`): whether they ticked "You may show my review", and with which name. */
  mayShow?: boolean;
  /** Shown with their name ("Ava R."), or with the app's fallback word ("A patient", the default). */
  showName?: boolean;
}

/** What the engine answered a review sent: on the site now, or waiting (an engine before it said neither: null). */
export interface RvTaken {
  state: "published" | "waiting" | null;
}

/** What a review link (or a row a person holds) says before the form shows. */
export interface RvOpen {
  open: boolean;
  reviewedAt: string | null;
  /** The name a published review would show; empty for none. */
  shownName: string;
  /** What it is about, as the server names it ("Trail shell"), and its detail ("Slate · M"). */
  about: string;
  detail: string | null;
}

/**
 * The page's promise of what happens to a review, from the app's settings when it is sent: only the team reads it
 * (the site shows no reviews), every one is read first (`check`), or it goes on the site now (`hold`, `open`).
 */
export type RvPromise = "private" | "checked" | "now";
