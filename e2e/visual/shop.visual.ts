/**
 * THE SHOP'S CUSTOMER SIDE, DRAWN IN A REAL BROWSER: A SCREENSHOT AND AXE PER STATE.
 *
 * Why this exists. The jsdom suites (`src/shop/*.a11y.test.tsx`) sweep every
 * screen with axe but must switch `color-contrast` and `target-size` off,
 * because jsdom lays nothing out; and nothing at all compared what the shop
 * LOOKS like. Plan 83's OS-A1 moves the shop's CSS onto shared tokens and
 * cuts its header, footer, home sections and product card into skin slots.
 * This run is how that change proves it moved nothing: every state below is
 * screenshotted against a Linux baseline, and swept by axe with both rules ON.
 *
 * What it drives. The demo build (`npm run build:demo`), served as the website
 * frames it (`adminium-app serve-demo`), with no Adminium anywhere: the demo's `ShopPort`
 * holds Northline in the page and mounts the same `ShopApp` a real shop does.
 * A state is reached by its address, by clicking what a shopper clicks, or by
 * the demo card's own messages (`adminium:demo:go` / `do` / `set`, the
 * protocol in `src/demo-types.ts`), which a top-level page may post to itself.
 *
 * Determinism. The demo's clock is its own (`DEMO_START`, Tue 18 Aug 11:40 in
 * Los Angeles); the browser's `Date` is pinned to the same moment. Fonts are
 * waited for (`document.fonts.ready`), motion is reduced, animations and the
 * caret are off in every screenshot, and the server answers nothing but the
 * built files. A fresh page is a fresh Northline (`bootDemo` clears the tab).
 *
 * ─── THE STATE TABLE ───────────────────────────────────────────────────────
 *
 *   matrix    themes         widths      languages            runs
 *   FULL      light, dark    390, 1280   en-US, ar-EG (RTL)   8
 *   REDUCED   light, dark    390, 1280   en-US                4
 *             light          390         ar-EG                +1 = 5
 *   PHONE     light, dark    390         en-US                2
 *             light          390         ar-EG                +1 = 3
 *
 *   FULL     home, shop (all products), a product (Basalt Rain Shell), the
 *            basket page (Priya's basket), the checkout (Priya's details in,
 *            delivery priced)
 *   REDUCED  every other routed view: search (results), the checkout's
 *            contact step, your order (NL-1053, shipped), send back, find your
 *            order, sign in, your account, gift cards, gift card balance,
 *            shipping & returns, size guides, contact us, about, privacy,
 *            terms, the newsletter's thanks page, 404;
 *            the overlays: the basket drawer, the sign-in sheet (over the
 *            checkout), the size guide, the checkout's refusal dialog (a
 *            price went up; it sold out while paying), and the paying states
 *            (on the pay page, the bank confirming, did not finish, paid: the
 *            confirmation)
 *   PHONE    the overlays only a phone has: the menu sheet, the filter sheet
 *
 * 22 screen states over the 21 routed views (the checkout twice), 7 overlays
 * and 4 paying states: 176 runs, each one screenshot and one axe sweep.
 *
 *   OWNER'S PAGES (plan 84 §1c, A5): the demo's live Landing page "Our story"
 *            at `pages/our-story` (REDUCED: it is named in the header's nav
 *            at 1280, the menu sheet and the footer), and a draft's address,
 *            the shop's own 404 (light 390, dark 1280). Served only with the
 *            demo's `?pages=1`, so no other state shows a page.
 *
 * ─── THE AXE ALLOW-LIST ────────────────────────────────────────────────────
 *
 * Northline as it is today is the baseline. Each violation it already has is
 * listed in `ALLOWED` with its rule, the element, and why it is there, so the
 * run is green today and red the moment anything adds a new one. The shop is
 * NOT fixed here (OS-A0 changes nothing visible); an entry is deleted when the
 * shop is fixed.
 */
import { expect, test, type Page } from "@playwright/test";

import { go, open, shortcut, still, sweep, watchOutside, type Allowed, type Look } from "./harness.ts";

// ── the matrix ──────────────────────────────────────────────────────────────

const FULL: Look[] = (["light", "dark"] as const).flatMap((theme) =>
  ([390, 1280] as const).flatMap((width) => (["en-US", "ar-EG"] as const).map((lang) => ({ theme, width, lang }))),
);
const REDUCED: Look[] = [
  { theme: "light", width: 390, lang: "en-US" },
  { theme: "dark", width: 390, lang: "en-US" },
  { theme: "light", width: 1280, lang: "en-US" },
  { theme: "dark", width: 1280, lang: "en-US" },
  { theme: "light", width: 390, lang: "ar-EG" },
];
/** The owner's theme layer's states (A4): light and dark at 1280. */
const THEMED: Look[] = [
  { theme: "light", width: 1280, lang: "en-US" },
  { theme: "dark", width: 1280, lang: "en-US" },
];
const PHONE: Look[] = [
  { theme: "light", width: 390, lang: "en-US" },
  { theme: "dark", width: 390, lang: "en-US" },
  { theme: "light", width: 390, lang: "ar-EG" },
];

// ── the states ──────────────────────────────────────────────────────────────

interface State {
  id: string;
  /** Where the page opens, relative to the demo's mount. */
  path: string;
  /** What a shopper (or the card) does after it opens. */
  drive?: (page: Page) => Promise<void>;
  /** The selector that proves the state was reached. */
  proof: string;
  looks: Look[];
  /** An overlay is screenshotted as the viewport shows it; a screen whole. */
  overlay?: boolean;
}

const click = (selector: string) => async (page: Page) => {
  await page.locator(selector).first().click();
};

const STATES: State[] = [
  // The routed views (`src/shop/route.ts`): 24.
  { id: "home", path: "./", proof: ".nl-hero", looks: FULL },
  { id: "shop", path: "shop", proof: ".nl-grid .nl-card", looks: FULL },
  { id: "search", path: "search?q=shell", proof: ".nl-grid .nl-card", looks: REDUCED },
  { id: "product", path: "p/basalt-shell", proof: ".nl-buy", looks: FULL },
  { id: "basket", path: "./", drive: (p) => shortcut(p, "fill-basket"), proof: ".nl-summary", looks: FULL },
  { id: "checkout-contact", path: "./", drive: (p) => go(p, "checkout"), proof: "#co-email", looks: REDUCED },
  { id: "checkout", path: "./", drive: (p) => shortcut(p, "fill-details"), proof: ".nl-co-speed--on", looks: FULL },
  { id: "order", path: "./", drive: (p) => go(p, "order"), proof: ".nl-after-track", looks: REDUCED },
  { id: "order-return", path: "./", drive: (p) => go(p, "sendback"), proof: ".nl-ret-form", looks: REDUCED },
  { id: "find", path: "find", proof: ".nl-code-form", looks: REDUCED },
  { id: "sign-in", path: "sign-in", proof: "#nl-code-signIn-email", looks: REDUCED },
  { id: "account", path: "./", drive: (p) => go(p, "account"), proof: ".nl-acc-news", looks: REDUCED },
  // A member's points on the account, their reward in hand after a swap, and that reward on an order at checkout.
  {
    id: "account-reward",
    path: "./",
    drive: async (p) => {
      await go(p, "account");
      await p.locator(".nl-pts-row .nl-btn").first().click();
      await p.locator("[role='alertdialog'] .nl-btn--accent").click();
    },
    proof: ".nl-pts--held",
    looks: REDUCED,
  },
  {
    id: "checkout-reward",
    path: "./",
    drive: async (p) => {
      await go(p, "account");
      await expect(p.locator(".nl-pts-row").first()).toBeVisible();
      await shortcut(p, "fill-details");
      await p.locator(".nl-pts-offer .nl-btn").first().click();
      await p.locator("[role='alertdialog'] .nl-btn--accent").click();
      await expect(p.locator(".nl-pts-brings")).toBeVisible();
      // The header sticks where the page was scrolled to: a picture of the whole page begins at its top.
      await p.evaluate(() => window.scrollTo(0, 0));
    },
    proof: ".nl-applied",
    looks: REDUCED,
  },
  { id: "gift-cards", path: "gift-cards", proof: ".nl-amount[aria-pressed='true']", looks: REDUCED },
  { id: "gift-balance", path: "gift-cards/balance", proof: "#gc-code", looks: REDUCED },
  { id: "help-shipping", path: "help/shipping", proof: ".nl-ship-table", looks: REDUCED },
  { id: "help-sizes", path: "help/sizes", proof: ".nl-guide", looks: REDUCED },
  { id: "help-contact", path: "help/contact", proof: "#ct-topic", looks: REDUCED },
  { id: "about", path: "about", proof: ".nl-prose--text", looks: REDUCED },
  { id: "privacy", path: "privacy", proof: ".nl-prose--text", looks: REDUCED },
  { id: "terms", path: "terms", proof: ".nl-prose--text", looks: REDUCED },
  { id: "news-thanks", path: "news/thanks", proof: ".nl-plain", looks: REDUCED },
  { id: "missing", path: "no/such/page", proof: ".nl-missing-code", looks: REDUCED },
  // Plan 91: every published review (the reviews module's full page), in both directions at both widths, and the
  // "How was it?" page a review e-mail opens. The demo's stand-in link reviews the dearest line of Priya's shipped
  // NL-1053 (`src/demo/shop.ts`, `DEMO_REVIEW_LINK`), four stars chosen in the e-mail.
  { id: "reviews", path: "reviews", proof: ".rv-page .rv-card", looks: FULL },
  { id: "review-link", path: "review#northline-demo-review-link-for-order-NL-1053&star=4", proof: ".rv-form [aria-checked='true']", looks: [...REDUCED, { theme: "dark", width: 390, lang: "ar-EG" }] },
  // The review e-mail seen from both sides: the checkout's box and its line once the shop asks (the card's shortcut,
  // as Settings switches it on), the desk's Reviews screen as an install starts (asking off: it points at the switch),
  // and Settings' Reviews card with its two switches.
  {
    id: "checkout-reviews",
    path: "./",
    drive: async (p) => {
      await go(p, "checkout");
      await expect(p.locator("#co-email")).toBeVisible();
      await shortcut(p, "reviews-asking");
    },
    proof: "#co-reviews-line",
    looks: REDUCED,
  },
  { id: "desk-reviews", path: "./", drive: (p) => go(p, "reviews"), proof: ".dk-review", looks: REDUCED },
  // How new reviews go out: the Reviews screen's one-time note (the demo checks each first, unanswered), and Delete's
  // sheet with its fixed reasons and "This can't be undone".
  {
    id: "desk-review-delete",
    path: "./",
    drive: async (p) => {
      await go(p, "reviews");
      await expect(p.locator(".dk-review").first()).toBeVisible();
      await p.locator(".dk-review button.dk-btn--danger").first().click();
    },
    proof: "[role='alertdialog'] .rv-st-reasons",
    looks: REDUCED,
    overlay: true,
  },
  {
    id: "desk-settings-reviews",
    path: "./",
    drive: async (p) => {
      await go(p, "settings");
      await p.locator("#set-reviews").evaluate((card) => card.scrollIntoView({ block: "center" }));
    },
    proof: "#set-reviews",
    looks: REDUCED,
    overlay: true,
  },
  // OS-L: the legal notice and the withdrawal information (the shop's own text pages), and "Cancel a contract" at step 1.
  // Northline is a US shop: its EU parts are off, so the band shows no "Cancel a contract"; the pages open by address.
  { id: "legal-notice", path: "legal-notice", proof: ".nl-legal-print", looks: REDUCED },
  { id: "withdrawal", path: "withdrawal", proof: "[data-model-form]", looks: REDUCED },
  { id: "withdraw", path: "withdraw", proof: "#wd-name", looks: REDUCED },
  // A5: one of the owner's pages, a live Landing page inside the shop's header and footer; a draft's address is the 404.
  { id: "owner-page", path: "pages/our-story?pages=1", proof: ".kit-page .site-section", looks: REDUCED },
  { id: "owner-page-draft", path: "pages/winter-guide?pages=1", proof: ".nl-missing-code", looks: [REDUCED[0]!, REDUCED[3]!] },

  // The overlays.
  {
    id: "basket-drawer",
    path: "./",
    drive: async (p) => {
      await shortcut(p, "fill-basket");
      await expect(p.locator(".nl-summary")).toBeVisible();
      await click(".nl-basket-btn")(p);
    },
    proof: ".nl-drawer",
    looks: REDUCED,
    overlay: true,
  },
  { id: "menu-sheet", path: "./", drive: click('.nl-narrow[aria-haspopup="dialog"]'), proof: ".nl-menu", looks: PHONE, overlay: true },
  {
    id: "filter-sheet",
    path: "shop",
    drive: async (p) => {
      await expect(p.locator(".nl-grid .nl-card").first()).toBeVisible();
      await click('.nl-btn--quiet[aria-haspopup="dialog"]')(p);
    },
    proof: ".nl-filters--sheet",
    looks: PHONE,
    overlay: true,
  },
  {
    id: "sign-in-sheet",
    path: "./",
    drive: async (p) => {
      await go(p, "checkout");
      await click(".nl-co-signin")(p);
    },
    proof: "#nl-si-sheet-title",
    looks: REDUCED,
    overlay: true,
  },
  {
    id: "size-guide",
    path: "p/basalt-shell",
    drive: async (p) => {
      await expect(p.locator(".nl-buy")).toBeVisible();
      await click('.nl-text-btn[aria-haspopup="dialog"]')(p);
    },
    proof: "#guide-title",
    looks: REDUCED,
    overlay: true,
  },
  { id: "refusal-price", path: "./", drive: (p) => shortcut(p, "price-up"), proof: "[role='alertdialog'] .nl-co-was", looks: REDUCED, overlay: true },
  { id: "refusal-sold-out", path: "./", drive: (p) => shortcut(p, "sells-out"), proof: "[role='alertdialog'] .nl-co-remove", looks: REDUCED, overlay: true },

  // The paying states (`src/shop/screens/CheckoutDone.tsx`), as the way back from the pay page shows them.
  { id: "paying-open", path: "./", drive: (p) => go(p, "paying"), proof: ".nl-co-paying-spin", looks: REDUCED },
  { id: "paying-bank", path: "./", drive: (p) => shortcut(p, "bank"), proof: ".nl-co-paying-icon--warn", looks: REDUCED },
  { id: "paying-failed", path: "./", drive: (p) => shortcut(p, "didnt"), proof: ".nl-co-paying-icon--danger", looks: REDUCED },
  { id: "confirmation", path: "./", drive: (p) => go(p, "confirmation"), proof: ".nl-co-thanks", looks: REDUCED },

  // A4 (plan 84 §1c): the owner's theme layer. The home in the owner's own look (a line under the name, a green accent,
  // a warm page, a serif, round corners, the promises hidden, the announcement's own link words, the footer's contact
  // lines and links, the hero picture); the shop as a skin preview, under its band; and the desk's Skin pane with that
  // theme live. New states only: every state above is drawn with every theme column empty, as the demo's row has them.
  { id: "theme-home", path: "./", drive: (p) => shortcut(p, "owner-theme"), proof: ".nl-footer-own", looks: [THEMED[0]!, THEMED[1]!, PHONE[0]!] },
  { id: "theme-preview", path: "./", drive: (p) => shortcut(p, "skin-preview"), proof: ".nl-preview", looks: [THEMED[0]!, PHONE[0]!] },
  {
    id: "skin-pane",
    path: "./",
    drive: async (p) => {
      await shortcut(p, "owner-theme");
      await expect(p.locator(".nl-footer-own")).toBeVisible();
      await go(p, "skin");
    },
    proof: ".sk-bar",
    looks: [THEMED[0]!, THEMED[1]!, PHONE[0]!],
  },
];

// ── axe ─────────────────────────────────────────────────────────────────────

/**
 * TODAY'S VIOLATIONS, EACH ONE NAMED. Northline as it is on main; OS-A0 fixes
 * nothing in the shop. Delete an entry when the shop is fixed; never widen one
 * to let a new element through.
 */
const ALLOWED: Allowed[] = [
  {
    // Shipping & returns at 390: the services × zones table is wider than the
    // phone, so its wrapper scrolls sideways, and a keyboard cannot reach that
    // scroll (the wrapper has no tabindex and the table nothing focusable).
    // The fix is the shop's (a focusable, labelled region), not this run's.
    rule: "scrollable-region-focusable",
    target: /^\.nl-table-wrap$/,
    states: ["help-shipping"],
    why: "the shipping table's sideways scroll on a phone is not keyboard-reachable",
  },
  {
    // The desk's Settings at 390: the shipping services table scrolls sideways
    // in its wrapper, which has no tabindex. The same fix as the shop's table.
    rule: "scrollable-region-focusable",
    target: /^\.dk-scroll$/,
    states: ["desk-settings-reviews"],
    why: "the desk's shipping table's sideways scroll on a phone is not keyboard-reachable",
  },
];

// ── the run ─────────────────────────────────────────────────────────────────

/** The states shot with the sample's photographs; every other one shows the shop before its owner added a picture, which is lighter to keep. */
const PICTURED = new Set(["home", "product", "order", "order-return", "theme-home"]);

/** The address with the demo's pictures turned off, before its hash. */
function withoutPhotos(path: string): string {
  const [base = "", hash] = path.split("#");
  return `${base}${base.includes("?") ? "&" : "?"}photos=0${hash === undefined ? "" : `#${hash}`}`;
}

for (const state of STATES) {
  test.describe(state.id, () => {
    for (const look of state.looks) {
      const name = `${state.id}--${look.theme}-${look.width}-${look.lang}`;
      test(name, async ({ page }, info) => {
        const outside = watchOutside(page, info);

        await open(page, look, PICTURED.has(state.id) ? state.path : withoutPhotos(state.path));
        await state.drive?.(page);
        await expect(page.locator(state.proof).first(), `never reached ${state.proof}`).toBeVisible({ timeout: 15_000 });
        await still(page);

        await expect(page).toHaveScreenshot(`${name}.png`, { fullPage: state.overlay !== true });

        await sweep(page, info, name, state.id, look.theme, ALLOWED);

        expect(outside, "the page reached outside the static server").toEqual([]);
      });
    }
  });
}
