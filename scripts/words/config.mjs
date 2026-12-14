// SPDX-License-Identifier: AGPL-3.0-only
/**
 * THIS APP'S WORDS.
 *
 * `adminium-app words` (the kit's) reads this. The old modules are gone: the screens' words and the manifest's labels
 * are the folder's own (`translations/`), so no layout is read.
 */
import { KIT_LINES } from '../../src/i18n/kit-lines.ts';

export default {
  /** `|` plural forms, one per plural category of the language. */
  plural: 'pipe',

  /**
   * The plural categories the app's own runtime wrote each language's `|` forms in before the folder (its
   * `PLURAL_ORDER`): a word moves with every category given the form that runtime showed.
   */
  pluralOrder: {
    'en-US': ['one', 'other'],
    'de-DE': ['one', 'other'],
    'fr-FR': ['one', 'other'],
    'da-DK': ['one', 'other'],
    'cs-CZ': ['one', 'few', 'other'],
    'zh-CN': ['other'],
    'zh-TW': ['other'],
    'ar-EG': ['zero', 'one', 'two', 'few', 'many', 'other'],
  },

  /**
   * The keys the old modules took from the legal kit: the screens read them through the kit (`src/i18n/kit-lines.ts`),
   * so they are not written into the folder.
   */
  kitLines: KIT_LINES,

  /**
   * The source files a key is looked for in, and those that name nothing: tests, the words' own modules, the
   * manifest, test kits, and the vendored add-ons (their words are their own).
   */
  scan: { root: 'src', skip: ['src/i18n', 'src/manifest', 'src/testing', 'src/contract', 'src/add-ons/vendor'] },

  /**
   * The files only one side draws. The shop is the customer side, the desk the staff side; every other file (the
   * demo, the add-ons' slots, the surface's nav) may be drawn by either, so its words are `shared`.
   */
  sides: {
    customer: ['src/shop/'],
    staff: ['src/desk/'],
  },

  /** No review ledger: the app kept none before the folder, so there is no `translations/status/` to write. */
  status: undefined,

  /**
   * Keys nobody may change on a server in the languages the app ships: the sentences beside the box a customer ticks
   * for news e-mails (at the checkout, in the Landing pages' box, and their own "Send me news e-mails"), and the line
   * under each. The consent log keeps the tick's wording with each yes (`NEWS_TICK`, `src/manifest/people.ts`), so the
   * words beside the box must be the words shipped. A first run writes these into `index.json`; after that the
   * folder's own list stands.
   */
  locked: ['pay.news.tick', 'pay.news.line', 'pages.news.tick', 'pages.news.line', 'after.news.start', 'after.news.line'],

  /** Keys read on signed-out screens, or announced: none named. */
  sensitive: [],
  accessibleNames: [],
};
