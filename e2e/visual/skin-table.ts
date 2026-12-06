/**
 * ONE BUILT-IN SKIN, DRAWN IN A REAL BROWSER: THE REDUCED TABLE (plan 84 §7.3,
 * research G §4). Each skin's spec (`skin-<id>.visual.ts`) calls `skinTable`
 * once; Outfitter keeps its full table in `shop.visual.ts`.
 *
 * The demo wears the skin by its address (`?skin=<id>`, the demo only) and
 * shows its made-up product photos (`photos=1`), so a photo-led skin is judged
 * as drawn and Outfitter's own shots never move.
 *
 *   group   states                                  looks                                   shots
 *   A       home, a category, a product             light/dark × 390/1280 en-US, light 390 ar-EG   15
 *   B       about, a legal page, 404, an owner's    light 390, dark 1280 en-US                8
 *           page (`pages/our-story?pages=1`)
 *   C       basket page, checkout, your order       light 1280, dark 390 en-US                6
 *   D       phone menu (light 390 ar-EG: the skin's one Arabic overlay), filter sheet
 *           (light 390), size guide (dark 1280), basket drawer (light 390)                 4
 *   E       the announcement on, home's top         light 390 en-US                           1
 *   F       the contract button in German           light 390 de-DE                           1
 *                                                                                           35
 * (Group B's landing page joined with A5; `extra` takes states a skin's spec adds.)
 *
 * Long pages are drawn viewport-only; only the home at 1280 is a full page,
 * where the sections' rhythm is the point. Every shot is swept by axe with
 * colour contrast and target size on. Remake only the states a change moved:
 * `--update-snapshots` with `-g <state>`, never the whole folder.
 */
import { expect, test, type Page } from "@playwright/test";

import { go, open, shortcut, still, sweep, watchOutside, type Allowed, type Look } from "./harness.ts";

const L390: Look = { theme: "light", width: 390, lang: "en-US" };
const D390: Look = { theme: "dark", width: 390, lang: "en-US" };
const L1280: Look = { theme: "light", width: 1280, lang: "en-US" };
const D1280: Look = { theme: "dark", width: 1280, lang: "en-US" };
const AR390: Look = { theme: "light", width: 390, lang: "ar-EG" };
const DE390: Look = { theme: "light", width: 390, lang: "de-DE" };

const OWN = [L390, D390, L1280, D1280, AR390];

export interface SkinState {
  id: string;
  /** Where the page opens, relative to the demo's mount, without the query (the table adds the skin's). */
  path: string;
  drive?: (page: Page) => Promise<void>;
  /** The selector that proves the state was reached. */
  proof: string;
  looks: Look[];
  /** Screenshot the whole page (the home at 1280); else the viewport. */
  full?: (look: Look) => boolean;
  /** Before the shot: bring this into view (the contract button). */
  reveal?: string;
}

const click = (selector: string) => async (page: Page) => {
  await page.locator(selector).first().click();
};

/** The reduced table's states, the same for every skin. */
export const SKIN_STATES: SkinState[] = [
  // A. The skin's own screens.
  { id: "home", path: "./", proof: "[data-slot='home.hero']", looks: OWN, full: (l) => l.width === 1280 },
  { id: "category", path: "shop/clothing", proof: "[data-slot='product.card']", looks: OWN },
  { id: "product", path: "p/basalt-shell", proof: ".nl-buy", looks: OWN },
  // B. Text and pages.
  { id: "about", path: "about", proof: "[data-slot='page.text']", looks: [L390, D1280] },
  { id: "legal-notice", path: "legal-notice", proof: ".nl-legal-print", looks: [L390, D1280] },
  { id: "missing", path: "no/such/page", proof: ".nl-missing-code", looks: [L390, D1280] },
  // A5: the owner's live Landing page inside the skin's header and footer (the demo serves it with `?pages=1`).
  { id: "pages", path: "pages/our-story?pages=1", proof: ".kit-page .kit-page-hero", looks: [L390, D1280] },
  // C. Rules screens: the skin's tokens only, and its header and footer.
  { id: "basket", path: "./", drive: (p) => shortcut(p, "fill-basket"), proof: ".nl-summary", looks: [L1280, D390] },
  { id: "checkout", path: "./", drive: (p) => shortcut(p, "fill-details"), proof: ".nl-co-speed--on", looks: [L1280, D390] },
  { id: "order", path: "./", drive: (p) => go(p, "order"), proof: ".nl-after-track", looks: [L1280, D390] },
  // D. Overlays, once each.
  { id: "menu-sheet", path: "./", drive: click('.nl-narrow[aria-haspopup="dialog"]'), proof: ".nl-menu", looks: [AR390] },
  {
    id: "filter-sheet",
    path: "shop",
    drive: async (p) => {
      await expect(p.locator("[data-slot='product.card']").first()).toBeVisible();
      await click('.nl-btn--quiet[aria-haspopup="dialog"]')(p);
    },
    proof: ".nl-filters--sheet",
    looks: [L390],
  },
  {
    id: "size-guide",
    path: "p/basalt-shell",
    drive: async (p) => {
      await expect(p.locator(".nl-buy")).toBeVisible();
      await click('.nl-text-btn[aria-haspopup="dialog"]')(p);
    },
    proof: "#guide-title",
    looks: [D1280],
  },
  {
    id: "basket-drawer",
    path: "./",
    drive: async (p) => {
      await shortcut(p, "fill-basket");
      await expect(p.locator(".nl-summary")).toBeVisible();
      await click(".nl-basket-btn")(p);
    },
    proof: ".nl-drawer",
    looks: [L390],
  },
  // E. The owner's announcement on, over the home's top.
  { id: "announcement", path: "./", drive: (p) => shortcut(p, "announce"), proof: "[data-slot='announcement']", looks: [L390] },
  // F. The contract button in German, at a phone's width: the shop's own face and words in every skin.
  // `fill-details` stops on the delivery step (the `checkout` state's proof); the button is on the pay step, one Continue on.
  {
    id: "contract-de",
    path: "./",
    drive: async (p) => {
      await shortcut(p, "fill-details");
      await expect(p.locator(".nl-co-speed--on")).toBeVisible();
      await click("button.nl-co-next")(p);
    },
    proof: ".kit-contract",
    looks: [DE390],
    reveal: ".kit-contract",
  },
];

/** The address with the skin worn and the demo's photos shown. */
export function withSkin(path: string, skin: string): string {
  const [base, query = ""] = path.split("?");
  const params = new URLSearchParams(query);
  params.set("skin", skin);
  params.set("photos", "1");
  return `${base}?${params.toString()}`;
}

/** Register the reduced table for one skin. `allowed` names the axe findings it keeps, each with its reason. */
export function skinTable(skin: string, opts: { allowed?: readonly Allowed[]; extra?: readonly SkinState[] } = {}): void {
  for (const state of [...SKIN_STATES, ...(opts.extra ?? [])]) {
    test.describe(`${skin} ${state.id}`, () => {
      for (const look of state.looks) {
        const name = `skin-${skin}--${state.id}--${look.theme}-${look.width}-${look.lang}`;
        test(name, async ({ page }, info) => {
          const outside = watchOutside(page, info);
          await open(page, look, withSkin(state.path, skin));
          if (skin !== "northline") await expect(page.locator("html")).toHaveAttribute("data-skin", skin);
          await state.drive?.(page);
          await expect(page.locator(state.proof).first(), `never reached ${state.proof}`).toBeVisible({ timeout: 15_000 });
          if (state.reveal !== undefined) await page.locator(state.reveal).first().scrollIntoViewIfNeeded();
          if (state.id === "contract-de") {
            // The button keeps the shop's own face, corners and colours in every skin (CD32): Outfitter's tokens.
            const look = await page.locator(".kit-contract").first().evaluate((el) => {
              const s = getComputedStyle(el);
              const root = getComputedStyle(document.documentElement);
              return { face: s.fontFamily, radius: s.borderTopLeftRadius, caps: s.textTransform, faceWant: root.getPropertyValue("--app-font-text").trim(), radiusWant: root.getPropertyValue("--app-contract-radius").trim() };
            });
            // Chrome drops the quotes of a one-word family in a computed value: compare without quotes or spaces.
            expect(look.face.replace(/["\s]/g, "")).toBe(look.faceWant.replace(/["\s]/g, ""));
            expect(look.radius).toBe(look.radiusWant);
            expect(look.caps).toBe("none");
          }
          await still(page);
          await expect(page).toHaveScreenshot(`${name}.png`, { fullPage: state.full?.(look) === true });
          await sweep(page, info, name, state.id, look.theme, opts.allowed ?? []);
          expect(outside, "the page reached outside the static server").toEqual([]);
        });
      }
    });
  }
}
