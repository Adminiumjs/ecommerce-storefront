// SPDX-License-Identifier: AGPL-3.0-only
/**
 * THIS APP'S WORDS: WHERE THEY WERE, AND WHICH FILES ARE WHICH SIDE'S.
 *
 * `convert.mjs` reads this. The other scripts here are the same in every app;
 * an app that copies them writes its own of this file.
 */
import { KIT_LINES } from '../../src/i18n/kit-lines.ts';

/** The desk's modules, one per language, and the language each is in (the English one is `en.ts`). */
const DESK_FILES = {
  'en.ts': 'en-US',
  'de-DE.ts': 'de-DE',
  'fr-FR.ts': 'fr-FR',
  'da-DK.ts': 'da-DK',
  'cs-CZ.ts': 'cs-CZ',
  'ar-EG.ts': 'ar-EG',
  'zh-CN.ts': 'zh-CN',
  'zh-TW.ts': 'zh-TW',
};

export default {
  /** `|` plural forms, one per plural category of the language. */
  plural: 'pipe',

  /**
   * The plural categories the app's own runtime wrote each language's `|` forms in before the folder (its
   * `PLURAL_ORDER`): a word moves with every category given the form that runtime showed (`pipe.mjs`).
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
   * The screens' words before the folder, in the registry's order: area modules, every language in one (layout
   * `areas`), with the desk's area between them kept as one module per language (layout `per-language`).
   */
  screens: [
    { layout: 'areas', dir: 'src/i18n/strings', areas: ['chrome', 'shop', 'pay', 'after', 'pages'] },
    { layout: 'per-language', dir: 'src/i18n/strings/desk', area: 'desk', files: DESK_FILES },
    { layout: 'areas', dir: 'src/i18n/strings', areas: ['eu', 'legal', 'lettering', 'gate', 'counter', 'skins', 'pages-own', 'theme', 'pictures'] },
  ],

  /**
   * The keys the old modules took from the legal kit: the screens read them through the kit (`src/i18n/kit-lines.ts`),
   * so they are not written into the folder.
   */
  kitLines: KIT_LINES,

  /** The manifest's labels before the folder: modules keyed by the English label (layout `english-keyed`). */
  manifest: {
    layout: 'english-keyed',
    modules: [
      { file: 'src/manifest/words.ts', name: 'WORDS' },
      { file: 'src/manifest/words-legal.ts', name: 'LEGAL_WORDS' },
      { file: 'src/manifest/words-theme.ts', name: 'THEME_WORDS' },
    ],
  },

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
