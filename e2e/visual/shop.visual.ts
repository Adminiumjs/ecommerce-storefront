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
 * frames it (`serve.mjs`), with no Adminium anywhere: the demo's `ShopPort`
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
 * ─── THE AXE ALLOW-LIST ────────────────────────────────────────────────────
 *
 * Northline as it is today is the baseline. Each violation it already has is
 * listed in `ALLOWED` with its rule, the element, and why it is there, so the
 * run is green today and red the moment anything adds a new one. The shop is
 * NOT fixed here (OS-A0 changes nothing visible); an entry is deleted when the
 * shop is fixed.
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// ── the matrix ──────────────────────────────────────────────────────────────

type Theme = "light" | "dark";
type Lang = "en-US" | "ar-EG";
interface Look {
  theme: Theme;
  width: 390 | 1280;
  lang: Lang;
}

const HEIGHT = { 390: 844, 1280: 900 } as const;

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
const PHONE: Look[] = [
  { theme: "light", width: 390, lang: "en-US" },
  { theme: "dark", width: 390, lang: "en-US" },
  { theme: "light", width: 390, lang: "ar-EG" },
];

// ── the demo ────────────────────────────────────────────────────────────────

/** The demo's own "now" (`src/demo/sample.ts` `DEMO_START`): Tue 18 Aug 2026, 11:40 in Los Angeles. */
const DEMO_START = Date.parse("2026-08-18T18:40:00.000Z");

/** A message of the demo card's protocol (`src/demo-types.ts`), posted by the page to itself. */
type DemoMessage =
  | { type: "adminium:demo:go"; dv: 1; screen: string }
  | { type: "adminium:demo:do"; dv: 1; shortcut: string }
  | { type: "adminium:demo:set"; dv: 1; theme?: Theme; locale?: string };

async function card(page: Page, message: DemoMessage): Promise<void> {
  await page.evaluate((m) => window.postMessage(m, window.location.origin), message);
}
const go = (page: Page, screen: string) => card(page, { type: "adminium:demo:go", dv: 1, screen });
const shortcut = (page: Page, id: string) => card(page, { type: "adminium:demo:do", dv: 1, shortcut: id });

/** A fresh Northline at an address, in a look: the theme and language as the shopper's own saved choices. */
async function open(page: Page, look: Look, path: string): Promise<void> {
  await page.setViewportSize({ width: look.width, height: HEIGHT[look.width] });
  await page.emulateMedia({ colorScheme: look.theme, reducedMotion: "reduce" });
  await page.clock.setFixedTime(DEMO_START);
  await page.addInitScript(
    ([theme, lang]) => {
      try {
        localStorage.setItem("northline-theme", theme);
        localStorage.setItem("northline-locale", lang);
      } catch {
        // storage shut: the card's `set` below still says both
      }
    },
    [look.theme, look.lang] as const,
  );
  await page.goto(path);
  await expect(page.locator(".nl-app")).toBeVisible();
  await expect(page.locator(".nl-skeleton")).toHaveCount(0);
  // The card says the same theme and language, so the demo's own state agrees with the page's.
  await card(page, { type: "adminium:demo:set", dv: 1, theme: look.theme, locale: look.lang });
  await expect(page.locator("html")).toHaveAttribute("data-theme", look.theme);
  await expect(page.locator("html")).toHaveAttribute("dir", look.lang === "ar-EG" ? "rtl" : "ltr");
}

/** Everything drawn and still: fonts in, no toast passing, two frames painted. */
async function still(page: Page): Promise<void> {
  await expect(page.locator(".nl-toast")).toHaveCount(0, { timeout: 8_000 });
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  });
}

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
  // OS-L: the legal notice and the withdrawal information (the shop's own text pages), and "Cancel a contract" at step 1.
  // Northline is a US shop: its EU parts are off, so the band shows no "Cancel a contract"; the pages open by address.
  { id: "legal-notice", path: "legal-notice", proof: ".nl-legal-print", looks: REDUCED },
  { id: "withdrawal", path: "withdrawal", proof: "[data-model-form]", looks: REDUCED },
  { id: "withdraw", path: "withdraw", proof: "#wd-name", looks: REDUCED },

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
];

// ── axe ─────────────────────────────────────────────────────────────────────

/** The jsdom suites' tags, with the two rules jsdom cannot run switched ON. */
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];

interface Allowed {
  rule: string;
  /** The node's axe target, joined with a space; a pattern matches any part of it. */
  target: RegExp;
  /** Only in these states; every state when absent. */
  states?: string[];
  /** Only in this theme; both when absent. */
  theme?: Theme;
  why: string;
}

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
];

/** The two rules this run exists for: each must have looked at something, or the run proves nothing about it. */
const MUST_RUN = ["color-contrast", "target-size"];

function allowed(rule: string, target: string, state: string, theme: Theme): boolean {
  return ALLOWED.some((a) => a.rule === rule && a.target.test(target) && (a.states === undefined || a.states.includes(state)) && (a.theme === undefined || a.theme === theme));
}

// ── the run ─────────────────────────────────────────────────────────────────

for (const state of STATES) {
  test.describe(state.id, () => {
    for (const look of state.looks) {
      const name = `${state.id}--${look.theme}-${look.width}-${look.lang}`;
      test(name, async ({ page }, info) => {
        const outside: string[] = [];
        page.on("request", (r) => {
          const url = new URL(r.url());
          if (url.protocol !== "data:" && url.protocol !== "blob:" && url.host !== new URL(info.project.use.baseURL!).host) outside.push(r.url());
        });

        await open(page, look, state.path);
        await state.drive?.(page);
        await expect(page.locator(state.proof).first(), `never reached ${state.proof}`).toBeVisible({ timeout: 15_000 });
        await still(page);

        await expect(page).toHaveScreenshot(`${name}.png`, { fullPage: state.overlay !== true });

        const result = await new AxeBuilder({ page })
          .withTags(TAGS)
          .options({ rules: { "color-contrast": { enabled: true }, "target-size": { enabled: true } } })
          .analyze();
        const nodes = (rules: typeof result.violations) => rules.flatMap((v) => v.nodes.map((n) => ({ rule: v.id, impact: v.impact ?? "?", target: n.target.join(" "), summary: n.failureSummary ?? "" })));
        const found = nodes(result.violations);
        // What axe could not decide (text over a picture, a gradient) is kept for a reader, not failed on.
        await info.attach("axe.json", { body: JSON.stringify({ violations: found, incomplete: nodes(result.incomplete) }, null, 2), contentType: "application/json" });
        expect(result.passes.length, "axe examined nothing").toBeGreaterThan(0);
        const looked = new Set([...result.passes, ...result.violations, ...result.incomplete].map((r) => r.id));
        for (const rule of MUST_RUN) expect(looked.has(rule), `${rule} never ran`).toBe(true);
        expect(
          found.filter((f) => !allowed(f.rule, f.target, state.id, look.theme)).map((f) => `${f.rule} (${f.impact}): ${f.target}`),
          `${name}: axe found violations not in ALLOWED`,
        ).toEqual([]);

        expect(outside, "the page reached outside the static server").toEqual([]);
      });
    }
  });
}
