/**
 * The reviews module (plan 91): one copy of the same files in every app that shows reviews, byte for byte.
 *
 * Never edit a copy in an app other than the Online Shop's: change the master in
 * `ecommerce-storefront/src/reviews-module/`, run `node scripts/reviews-module-hash.mjs`, and copy the folder whole.
 * Each app's tests check its copy against `HASHES`.
 *
 * The module imports nothing of an app. It is given what it reads (`RvSource`), the words in the app's own word
 * files (`RvWords`), the app's links, its language and its two settings, and it draws with the skin kit's tokens.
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
  // LEG-9: the fixed list a review may be taken down for, and never for its stars.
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
  "form.shownAs",
  "form.promisePrivate",
  "form.promiseChecked",
  "form.send",
  "form.failed",
  "form.takeDown",
  "thanks.title",
  "thanks.elsewhere",
  "thanks.back",
  "already.title",
  "expired.title",
  "loading",
] as const;
export type RvKey = (typeof RV_KEYS)[number];

/** A word, with its `{placeholders}` filled and, given a count, the plural form for it. */
export type RvWords = (key: RvKey, vars?: Readonly<Record<string, string | number>>, count?: number) => string;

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

/** The page's promise of what happens to a review, from the app's settings when it is sent (plan 91 §4.2). */
export type RvPromise = "private" | "checked";
