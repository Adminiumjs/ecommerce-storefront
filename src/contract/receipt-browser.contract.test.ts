/**
 * THE RECEIPT IN A BROWSER, ON THE SERVED PAGES.
 *
 * Adminium gives an order's receipt only to a request with the shop's key and
 * the customer's session, which a link, a tab or a download of its address
 * does not send. So on the built shop as Adminium serves it, a customer
 * presses "Receipt" and the file they get is opened and read: a guest right
 * after the order and from the e-mail's link, and a signed-in customer, at a
 * desktop's and a phone's width, in Chrome's engine and in Safari's. An order
 * not paid offers none, and pressing it again draws no second one. With
 * `CONTRACT_SHOTS` a folder, each step leaves its picture there.
 */
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import type { Browser, Page } from "@playwright/test";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, until, type Engine } from "./harness.ts";
import { order, takeTransfers } from "./points.ts";
import { ADD_ONS, CLOCK, customer, inbox, receiptsOf, standUp, type Row, type Stand } from "./stand.ts";

const REPO = fileURLToPath(new URL("../..", import.meta.url));
const built = existsSync(join(REPO, "dist-surface", "ecommerce-shop", "customer", "index.html"));
const why = missing() ?? ADD_ONS.map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? (built ? null : "no built sides (npm run build:surface)");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the receipt browser contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_RECEIPT_BROWSER_PORT_BASE"] ?? Number(process.env["CONTRACT_PORT_BASE"] ?? 4960) + 380);
const SHOTS = process.env["CONTRACT_SHOTS"] ?? "";
const WIDTHS = [1280, 390];
/** Chrome's engine on every database, Safari's on one: how a file is saved is the browser's own, not the database's. */
const browsersOn = (engine: string) => (engine === "sqlite" ? (["chromium", "webkit"] as const) : (["chromium"] as const));

/** The words of a PDF, as a reader finds them. */
async function wordsOf(path: string): Promise<string> {
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const pdf = await getDocument({ data: new Uint8Array(readFileSync(path)), useSystemFonts: true }).promise;
  const out: string[] = [];
  for (let at = 1; at <= pdf.numPages; at += 1) out.push((await (await pdf.getPage(at)).getTextContent()).items.map((item) => ("str" in item ? item.str : "")).join(" "));
  return out.join(" ").replace(/\s+/g, " ");
}

describe.skipIf(why !== null)(`the receipt on the served pages${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let stand: Stand;
      const browsers = new Map<string, Browser>();
      const wrong: string[] = [];
      /** What a browser stopped asking for because its page was left, and how it said so. */
      const failed: { path: string; how: string }[] = [];
      const root = () => `${stand.server.base}/apps/ecommerce-shop/customer`;
      const files = mkdtempSync(join(tmpdir(), "nl-receipts-"));

      const shot = async (of: Page, name: string) => {
        if (SHOTS === "") return;
        mkdirSync(SHOTS, { recursive: true });
        await of.screenshot({ path: join(SHOTS, `${engine}-${name}.png`), fullPage: true });
      };

      /** A visitor of their own, and everything their browser asked for, showed in an address or wrote to its console. */
      const visitor = async (kind: string, width: number) => {
        const context = await browsers.get(kind)!.newContext({ viewport: { width, height: width < 500 ? 844 : 900 }, locale: "en-US", deviceScaleFactor: 2, ...(width < 500 ? { isMobile: true, hasTouch: true } : {}) });
        const page = await context.newPage();
        // The server's day is the browser's: a kept session ends by the server's clock.
        await page.clock.setSystemTime(CLOCK + 60_000);
        const said: string[] = [];
        const secrets = new Set<string>();
        page.on("pageerror", (e) => wrong.push(String(e)));
        page.on("requestfailed", (r) => failed.push({ path: new URL(r.url()).pathname, how: r.failure()?.errorText ?? "" }));
        page.on("console", (m) => said.push(m.text()));
        page.on("framenavigated", (f) => said.push(f.url().replace(/#.*$/, "")));
        context.on("request", (r) => {
          said.push(r.url());
          const headers = r.headers();
          if (headers["x-adminium-public-session"] !== undefined) secrets.add(headers["x-adminium-public-session"]);
          if (headers["authorization"] !== undefined) secrets.add(headers["authorization"].replace(/^Bearer /, ""));
        });
        return { context, page, said, secrets };
      };
      type Visitor = Awaited<ReturnType<typeof visitor>>;

      /** "Receipt" pressed on the order's page: the file it saved, opened in a tab and looked into. */
      const receipt = async (who: Visitor, made: Row, name: string) => {
        const { page, context, said, secrets } = who;
        const button = page.getByRole("button", { name: "Receipt", exact: true });
        await button.waitFor({ timeout: 30_000 });
        await shot(page, name);
        const before = { url: page.url(), history: await page.evaluate(() => window.history.length), pages: context.pages().length };
        const [saved] = await Promise.all([page.waitForEvent("download", { timeout: 60_000 }), button.click()]);
        expect(await saved.failure()).toBeNull();
        expect(saved.suggestedFilename()).toMatch(/\.pdf$/);
        const path = join(files, `${name}.pdf`);
        copyFileSync(await saved.path(), path);
        expect(readFileSync(path).subarray(0, 5).toString("latin1")).toBe("%PDF-");
        // Looked into, not only saved: what it says, as a PDF reader reads it.
        const words = await wordsOf(path);
        expect(words).toContain(String(made["number"]));
        expect(words).toContain(Number(made["total"]).toFixed(2));
        // The address it came from gives it to nobody who only has the address.
        const from = said.filter((line) => line.endsWith("/content")).at(-1)!;
        expect(await page.evaluate(async (url) => (await fetch(url)).status, from)).toBe(401);
        // The page stayed where it was, and nothing it asked for, showed or wrote says whose receipt it is.
        expect({ url: page.url(), history: await page.evaluate(() => window.history.length), pages: context.pages().length }).toEqual(before);
        expect(await page.locator(".nl-danger-line").count()).toBe(0);
        expect(secrets.size).toBeGreaterThan(0);
        for (const secret of [...secrets, String((await order(stand, made["id"]))["link_token"] ?? "-no-code-")]) expect(said.filter((line) => line.includes(secret))).toEqual([]);
        for (const secret of secrets) expect(stand.server.log().includes(secret)).toBe(false);
      };

      const paid = async (of: Row) => {
        const { due } = await order(stand, of["id"]);
        await stand.create("payments", { order_id: of["id"], method: "transfer", amount: due, paid_at: new Date(CLOCK + 60_000).toISOString() });
        const now = await order(stand, of["id"]);
        if (now["status"] !== "paid") await stand.patch("orders", of["id"], { status: "paid" });
      };

      const placed = async ({ page }: Visitor, to: string | null): Promise<Row> => {
        const before = new Set((await stand.rows("orders")).map((o) => String(o["id"])));
        await page.goto(`${root()}/p/wool-beanie`);
        await page.locator(".nl-btn--add").first().click();
        await page.locator(".nl-overlay, [role='dialog']").first().waitFor();
        await page.goto(`${root()}/checkout`);
        const next = () => page.getByRole("button", { name: "Continue", exact: true }).first().click();
        if (to !== null) await page.locator("#co-email").fill(to);
        await next();
        await page.locator("#co-ship-name").waitFor();
        await page.locator("#co-ship-name").fill("Ama Boateng");
        await page.locator("#co-line1").fill("3410 Fir Ave");
        await page.locator("#co-city").fill("Portland");
        await page.locator("#co-zip").fill("97214");
        await page.locator("#co-region").selectOption({ label: "Oregon" });
        await next();
        await page.locator(".nl-co-pay").waitFor();
        await expect.poll(() => page.locator(".nl-co-pay").getAttribute("aria-disabled"), { timeout: 30_000 }).not.toBe("true");
        await page.locator(".nl-co-pay").click();
        return until(async () => (await stand.rows("orders")).find((o) => !before.has(String(o["id"]))), "the order", 60_000);
      };

      beforeAll(async () => {
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, "receipt_web", { built: true });
        const playwright = await import("@playwright/test");
        for (const kind of browsersOn(engine)) browsers.set(kind, await playwright[kind].launch());
      }, 600_000);
      afterAll(async () => {
        for (const browser of browsers.values()) await browser.close();
        await stand?.server.stop();
      });

      // Every visitor here comes from one address, and Adminium counts what one address asks for in a minute: each
      // waits for the one before to be forgotten, or the page says "Try again in a moment".
      let visited = false;
      beforeEach(async () => {
        if (visited) await new Promise((resolve) => setTimeout(resolve, 45_000));
        visited = true;
      }, 60_000);

      for (const [kind, width] of browsersOn(engine).flatMap((k) => WIDTHS.map((w) => [k, w] as const))) {
        it(`a guest has it right after the order, and from the order's link in the e-mail, ${kind}, ${String(width)} px wide`, async () => {
          const guest = `guest.${kind}.${String(width)}.${engine}@northline-shoppers.dev`;
          const first = await visitor(kind, width);
          // A guest pays online, and the demo service is there for who manages payments: their sign-in is on the tab until it is paid.
          ok(await stand.staff.put("/api/v1/payments/rehearsal", { on: true }));
          await first.context.addCookies(stand.staff.cookies.split("; ").map((pair) => ({ name: pair.slice(0, pair.indexOf("=")), value: pair.slice(pair.indexOf("=") + 1), url: stand.server.base })));
          const made = await placed(first, guest);
          await first.page.waitForURL(/\/pay\//, { timeout: 60_000 });
          await stand.payDemo(first.page.url());
          await until(async () => ((await order(stand, made["id"]))["status"] === "paid" ? true : undefined), "the order paid", 60_000);
          await first.context.clearCookies();
          // Back from the pay page, on the order's own address: thanked, then "See your order".
          await first.page.goto(`${root()}/o`);
          await first.page.locator("a[href*='/o#']").first().click();
          await receipt(first, made, `guest-${kind}-${String(width)}`);
          await first.context.close();

          const mail = await until(async () => (await inbox(stand.server)).filter((m) => `${m.subject} ${m.text}`.includes(String(made["number"]))).map((m) => /https?:\/\/[^\s"'<>]+\/o#[^\s"'<>]+/.exec(`${m.text} ${m.html}`)?.[0]).find((x) => x !== undefined), "the order's link", 120_000);
          const later = await visitor(kind, width);
          await later.page.goto(mail);
          await receipt(later, made, `mail-${kind}-${String(width)}`);
          await later.context.close();
        }, 300_000);

        it(`a signed-in customer has it on their account, ${kind}, ${String(width)} px wide`, async () => {
          // A customer of their own each time: one address gets only so many codes in a while.
          const email = `ama.${kind}.${String(width)}.${engine}@northline-shoppers.dev`;
          await customer(stand, "Ama Boateng", email);
          ok(await stand.staff.put("/api/v1/payments/rehearsal", { on: false }));
          await takeTransfers(stand);
          const who = await visitor(kind, width);
          const { page } = who;
          await page.goto(`${root()}/sign-in`);
          await page.locator("#nl-code-signIn-email").fill(email);
          const before = (await inbox(stand.server)).length;
          await page.locator(".nl-code-form button[type='submit']").click();
          const mail = await until(async () => (await inbox(stand.server)).slice(before).find((m) => m.to.includes(email)), "the code", 120_000);
          await page.locator("#nl-code-signIn-box-0").fill(/\b(\d{6})\b/.exec(mail.text)![1]!);
          await page.locator(".nl-code-form button[type='submit']").click();
          await page.locator("#nl-code-signIn-box-0").waitFor({ state: "detached", timeout: 30_000 });
          const made = await placed(who, null);
          expect(made["email"]).toBe(email);
          const open = async () => {
            await page.goto(`${root()}/account`);
            await page.locator(".nl-acc-row").filter({ hasText: String(made["number"]) }).first().click();
            await page.getByRole("button", { name: "Cancel the order", exact: true }).waitFor({ timeout: 30_000 });
          };
          // Waiting for its transfer: no receipt is offered, and none is drawn.
          await open();
          expect(await page.getByRole("button", { name: "Receipt", exact: true }).count()).toBe(0);
          expect(await receiptsOf(stand, made["id"])).toEqual([]);
          await paid(made);
          await open();
          // Pressed again and again, it is one document.
          for (let time = 0; time < 3; time += 1) await receipt(who, made, `signed-in-${kind}-${String(width)}`);
          expect(await receiptsOf(stand, made["id"])).toHaveLength(1);
          await who.context.close();
        }, 300_000);
      }

      it("the page never failed", () => {
        // A page left for the pay page may still be asking for its price. Safari's engine reports that as an error of
        // the page ("due to access control checks"); only a request the browser itself cancelled counts as that.
        const left = failed.filter((f) => /cancel/i.test(f.how));
        const real = wrong.filter((line) => !(line.includes("due to access control checks") && left.some((f) => line.includes(f.path))));
        expect(real, JSON.stringify(failed)).toEqual([]);
      });
    });
  });
});
