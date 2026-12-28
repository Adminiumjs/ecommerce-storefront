/**
 * WHAT EVERY VISUAL SPEC SHARES: the demo's clock and card protocol, opening a
 * fresh shop in a look, waiting for it to be still, and the axe sweep with
 * the two rules jsdom cannot run. `shop.visual.ts` (Outfitter's full table)
 * and `skin-table.ts` (each built-in skin's reduced table) both use it.
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, type TestInfo } from "@playwright/test";

export type Theme = "light" | "dark";
export type Lang = "en-US" | "ar-EG" | "de-DE";
export interface Look {
  theme: Theme;
  width: 390 | 1280;
  lang: Lang;
}

export const HEIGHT = { 390: 844, 1280: 900 } as const;


/** The demo's own "now" (`src/demo/sample.ts` `DEMO_START`): Tue 18 Aug 2026, 11:40 in Los Angeles. */
export const DEMO_START = Date.parse("2026-08-18T18:40:00.000Z");

/** A message of the demo card's protocol (`src/demo-types.ts`), posted by the page to itself. */
type DemoMessage =
  | { type: "adminium:demo:go"; dv: 1; screen: string }
  | { type: "adminium:demo:do"; dv: 1; shortcut: string }
  | { type: "adminium:demo:set"; dv: 1; theme?: Theme; locale?: string };

export async function card(page: Page, message: DemoMessage): Promise<void> {
  await page.evaluate((m) => window.postMessage(m, window.location.origin), message);
}
export const go = (page: Page, screen: string) => card(page, { type: "adminium:demo:go", dv: 1, screen });
export const shortcut = (page: Page, id: string) => card(page, { type: "adminium:demo:do", dv: 1, shortcut: id });

/** A fresh Northline at an address, in a look: the theme and language as the shopper's own saved choices. */
export async function open(page: Page, look: Look, path: string): Promise<void> {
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

/** Everything drawn and still: fonts and pictures in, no toast passing, two frames painted. */
export async function still(page: Page): Promise<void> {
  await expect(page.locator(".nl-toast")).toHaveCount(0, { timeout: 8_000 });
  await page.evaluate(async () => {
    await document.fonts.ready;
    // A picture below the fold is loaded only as it nears: a whole-page shot has them all.
    await Promise.all(
      Array.from(document.images).map((img) => {
        img.loading = "eager";
        return img.decode().catch(() => undefined);
      }),
    );
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  });
}

// ── axe ─────────────────────────────────────────────────────────────────────

/** The jsdom suites' tags, with the two rules jsdom cannot run switched ON. */
export const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];

/** The two rules this run exists for: each must have looked at something, or the run proves nothing about it. */
export const MUST_RUN = ["color-contrast", "target-size"];

/** A violation a spec allows, named: its rule, the node, and whether it holds only in some states or a theme. */
export interface Allowed {
  rule: string;
  /** The node's axe target, joined with a space; a pattern matches any part of it. */
  target: RegExp;
  /** Only in these states; every state when absent. */
  states?: string[];
  /** Only in this theme; both when absent. */
  theme?: Theme;
  why: string;
}

/** Sweep the page with axe (both rules on): attach what it found, and fail on anything `allowed` does not name. */
export async function sweep(page: Page, info: TestInfo, name: string, state: string, theme: Theme, allowed: readonly Allowed[]): Promise<void> {
  const ok = (rule: string, target: string) => allowed.some((a) => a.rule === rule && a.target.test(target) && (a.states === undefined || a.states.includes(state)) && (a.theme === undefined || a.theme === theme));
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
    found.filter((f) => !ok(f.rule, f.target)).map((f) => `${f.rule} (${f.impact}): ${f.target}`),
    `${name}: axe found violations not allowed`,
  ).toEqual([]);
}

/** Record every request that leaves the static server; the spec expects none. */
export function watchOutside(page: Page, info: TestInfo): string[] {
  const outside: string[] = [];
  page.on("request", (r) => {
    const url = new URL(r.url());
    if (url.protocol !== "data:" && url.protocol !== "blob:" && url.host !== new URL(info.project.use.baseURL!).host) outside.push(r.url());
  });
  return outside;
}
