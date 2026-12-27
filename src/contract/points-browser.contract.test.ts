/**
 * POINTS IN A BROWSER, ON THE SERVED PAGES.
 *
 * The built shop and the desk as Adminium serves them: a customer signs in by
 * the e-mailed code, joins on their account with a press, swaps, puts the
 * reward on an order and places it, pressing "order" while the reward is still
 * being priced; the owner of the shop sees the customer's points beside that
 * order. A page whose files went with an update says so and offers to load
 * again. With `CONTRACT_SHOTS` a folder, each step leaves its picture there.
 */
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import type { Browser, Page } from "@playwright/test";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { ENGINES, missing, missingAddOn, PORTS_PER_ENGINE, until, type Engine } from "./harness.ts";
import { deskOf, hired, program, takeTransfers } from "./points.ts";
import { ADD_ONS, CLOCK, customer, inbox, num, standUp, type Stand } from "./stand.ts";

const REPO = fileURLToPath(new URL("../..", import.meta.url));
const built = existsSync(join(REPO, "dist-surface", "ecommerce-shop", "customer", "index.html"));
const why = missing() ?? ADD_ONS.map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? (built ? null : "no built sides (npm run build:surface)");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the points browser contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_POINTS_BROWSER_PORT_BASE"] ?? Number(process.env["CONTRACT_PORT_BASE"] ?? 4960) + 350);
const SHOTS = process.env["CONTRACT_SHOTS"] ?? "";

describe.skipIf(why !== null)(`points on the served pages${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      const email = `ama.pages.${engine}@northline-shoppers.dev`;
      let stand: Stand;
      let browser: Browser;
      let page: Page;
      const wrong: string[] = [];

      const shot = async (of: Page, name: string) => {
        if (SHOTS === "") return;
        mkdirSync(SHOTS, { recursive: true });
        await of.screenshot({ path: join(SHOTS, `${engine}-${name}.png`), fullPage: true });
      };
      const card = () => page.locator(".nl-pts-stack");

      beforeAll(async () => {
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, "points_web", { built: true });
        await takeTransfers(stand);
        await program(stand, { points_state: "on", points_by: "money", points_each: "1.00", points_terms: "You can leave at any time.", points_terms_version: "1" });
        await stand.create("offers_points_rewards", { name: "$5.00 off", points: 50, worth: "amount", value: "5.00" });
        await (await deskOf(stand, stand.staff)).carryPoints();
        await customer(stand, "Ama Boateng", email);
        const { chromium } = await import("@playwright/test");
        browser = await chromium.launch();
        page = await browser.newPage({ viewport: { width: 1280, height: 900 }, locale: "en-US" });
        // The server's day is the browser's: a kept sign-in ends by the server's clock.
        await page.clock.setSystemTime(CLOCK + 60_000);
        page.on("pageerror", (e) => wrong.push(String(e)));
      }, 600_000);
      afterAll(async () => {
        await browser?.close();
        await stand?.server.stop();
      });

      it("a customer signs in by the code, and joins on their account with a press of their own", async () => {
        await page.goto(`${stand.server.base}/apps/ecommerce-shop/customer/account`);
        await page.locator("#nl-code-signIn-email").or(page.locator("main a[href$='sign-in'], main button").filter({ hasText: /sign in/i })).first().waitFor();
        if (!(await page.locator("#nl-code-signIn-email").isVisible())) await page.goto(`${stand.server.base}/apps/ecommerce-shop/customer/sign-in`);
        await page.locator("#nl-code-signIn-email").fill(email);
        const before = (await inbox(stand.server)).length;
        await page.locator(".nl-code-form button[type='submit']").click();
        const mail = await until(async () => (await inbox(stand.server)).slice(before).find((m) => m.to.includes(email)), "the code", 120_000);
        // The first box takes the whole code, as a phone's suggestion fills it.
        await page.locator("#nl-code-signIn-box-0").fill(/\b(\d{6})\b/.exec(mail.text)![1]!);
        await page.locator(".nl-code-form button[type='submit']").click();
        await card().getByRole("heading", { name: "Collect points" }).waitFor();
        await shot(page, "1-join");
        expect(await stand.rows("offers_points_members")).toEqual([]);
        await card().getByRole("button", { name: "Join" }).click();
        await card().getByText("You are in.").waitFor();
        expect((await stand.rows("offers_points_members")).map((one) => one["email"])).toEqual([email]);
      }, 240_000);

      it("swaps there, puts the reward on an order, and the press at once waits for the price with it", async () => {
        const member = (await stand.rows("offers_points_members"))[0]!;
        await stand.create("offers_points_adjustments", { member_id: member["id"], points: 60, reason: "Welcome" });
        await page.reload();
        await card().getByText("60", { exact: true }).first().waitFor();
        await card().getByRole("button", { name: "Swap 50 points for $5.00 off" }).click();
        await page.getByRole("alertdialog").getByRole("button", { name: "Swap", exact: true }).click();
        await card().getByText("Swapped. You have 10 points left.").waitFor();
        await shot(page, "2-held");
        await page.goto(`${stand.server.base}/apps/ecommerce-shop/customer/p/wool-beanie`);
        await page.locator(".nl-btn--add").first().click();
        await page.locator(".nl-overlay, [role='dialog']").first().waitFor();
        await page.goto(`${stand.server.base}/apps/ecommerce-shop/customer/checkout`);
        const next = () => page.getByRole("button", { name: "Continue", exact: true }).first();
        await next().click();
        await page.locator("#co-ship-name").fill("Ama Boateng");
        await page.locator("#co-line1").fill("3410 Fir Ave");
        await page.locator("#co-city").fill("Portland");
        await page.locator("#co-zip").fill("97214");
        await page.locator("#co-region").selectOption({ label: "Oregon" });
        await next().click();
        await page.locator(".nl-co-pay").waitFor();
        await expect.poll(() => page.locator(".nl-co-pay").getAttribute("aria-disabled"), { timeout: 30_000 }).not.toBe("true");
        const orders = (await stand.rows("orders")).length;
        await page.getByRole("button", { name: "Use it on this order" }).click();
        // Pressed at once, while the reward is being priced: nothing goes at the price without it.
        await page.locator(".nl-co-pay").click({ force: true });
        await page.locator(".nl-applied").getByText("−$5.00").waitFor();
        await shot(page, "3-checkout");
        const early = (await stand.rows("orders")).length;
        if (early === orders) await page.locator(".nl-co-pay").click();
        await until(async () => ((await stand.rows("orders")).length > orders ? true : undefined), "the order", 60_000);
        const made = (await stand.rows("orders")).sort((a, b) => num(b["id"]) - num(a["id"]));
        expect(made.length).toBe(orders + 1);
        expect([made[0]!["email"], num(made[0]!["discount"])]).toEqual([email, 5]);
      }, 240_000);

      it("the owner of the shop, holding that role alone, reads the customer's points beside the order", async () => {
        const owner = await hired(stand, "owner", "Robin");
        const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: "en-US" });
        await context.addCookies(owner.cookies.split("; ").map((pair) => ({ name: pair.slice(0, pair.indexOf("=")), value: pair.slice(pair.indexOf("=") + 1), url: stand.server.base })));
        const desk = await context.newPage();
        desk.on("pageerror", (e) => wrong.push(String(e)));
        const order = (await stand.rows("orders")).find((one) => one["email"] === email)!;
        await desk.goto(`${stand.server.base}/apps/ecommerce-shop/staff/orders`);
        await desk.getByText(String(order["number"])).first().click();
        await desk.locator(".dk-points").getByText(/^10 points/).waitFor();
        expect(await desk.locator("main").innerText()).not.toContain("held:");
        await shot(desk, "4-desk");
        await context.close();
        expect(wrong).toEqual([]);
      }, 240_000);

      it("a page whose files went with an update offers Load again, and loads", async () => {
        const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "en-US" });
        const left = await context.newPage();
        let gone = true;
        // The page's first script is there, what it asks for next is not.
        await left.route(/\/assets\/boot[^/]*\.js/, (route) => (gone ? route.fulfill({ status: 404, body: "" }) : route.continue()));
        await left.goto(`${stand.server.base}/apps/ecommerce-shop/customer/`);
        await left.locator("[data-load-again]").waitFor();
        await shot(left, "5-load-again");
        gone = false;
        await left.getByRole("button", { name: "Load again" }).click();
        await left.locator("main h1").first().waitFor();
        await context.close();
      }, 120_000);
    });
  });
});
