/**
 * THE OWNER'S LANDING PAGES INSIDE THE SHOP, ON A BUILT ADMINIUM (plan 84
 * §1c, A5; Adminium 0.3.91).
 *
 * Northline installed with its built customer page (`npm run build:surface`);
 * then the Landing pages add-on installed on the same database and attached
 * to it, the privacy notice set (the pages door's rule), and two pages: "Our
 * story" live, "Winter guide" a draft. On each engine, on a server with
 * sites (`ADMINIUM_EXPERIMENTAL_SITES`, booted by `studio-server.mjs`: the
 * e2e script hands the server no switch), where the shop asks for the site
 * page format:
 *  - before the add-on, the config names no pages: the shop needs none, and
 *    `/pages/our-story` is its own not-found page;
 *  - with it, the config asked with `?pages=2` names the install's `_pages/`
 *    folder and a list in that format (`?v=2`), which names only the live
 *    page; asked as an older build asks, it names no pages at all;
 *  - a page read with `?v=2` is a one-page site document the kit reads; read
 *    as an older build reads it, it is the one same 404; the draft's
 *    document is the same 404 as an address nobody made;
 *  - the server sends the live page's own head at its address in the shop
 *    (the skin contract's `pages`, `format: 2`), and the draft's address the
 *    shop's page as it is;
 *  - in a real browser, `/pages/our-story` draws the site-format page inside
 *    the shop's header and footer, its title in the tab, the nav naming it as
 *    the page showing and the footer linking it; the nav opens it; the
 *    draft's address is the shop's own 404.
 * And on a server without sites, with a Landing pages that writes version 1
 * pages (skipped where the checkout's writes the site format, which needs
 * sites), the same shop shows the same page from version 1, as before.
 *
 * It runs with `CONTRACT=1` where a built Adminium (one that serves the site
 * format, 0.3.96) and a built add-ons checkout (with Landing pages) are,
 * after `npm run build:surface`, and says why it skipped otherwise. Its ports
 * start at `CONTRACT_PAGES_PORT_BASE` (5620), three an engine and a server
 * kind: clear of every other file's, and of 5060/5061, which fetch refuses to
 * dial.
 */
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { readShopPage } from "@adminiumjs/skin-kit";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { servedPage } from "../shop/pages-read.ts";
import { ADD_ONS_REPO, addOnBundle, appBundle, boot, Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, type Engine, type Server } from "./harness.ts";
import { engineAtLeast } from "./release.ts";

type Row = Record<string, unknown>;
const built = existsSync(join(__dirname, "..", "..", "dist-surface", "ecommerce-shop", "customer", "index.html"));
const why = missing() ?? missingAddOn("pages") ?? (built ? null : "no built customer surface (npm run build:surface)") ?? (engineAtLeast("0.3.96") ? null : "an Adminium before the site page format (0.3.96)");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the pages contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PAGES_PORT_BASE"] ?? 5620);
const DB = "p84_pages";
const ADMIN = { email: process.env["E2E_ADMIN_EMAIL"] ?? "e2e@adminium.local", password: process.env["E2E_ADMIN_PASSWORD"] ?? "adminium-e2e-password" };
/** Tuesday 18 August 2026, 11:40 in Portland. */
const CLOCK = Date.parse("2026-08-18T18:40:00Z");
const MOUNT = "/apps/ecommerce-shop/customer/";
/** Whether the checkout's Landing pages writes its pages in the site format (`addOn.landing.format: 2`), which needs sites. */
const pagesWritesSites = (() => {
  try {
    return (JSON.parse(readFileSync(join(ADD_ONS_REPO, "packages", "pages", "manifest.json"), "utf8")) as { addOn?: { landing?: { format?: unknown } } }).addOn?.landing?.format === 2;
  } catch {
    return false;
  }
})();

/** A Landing page's published document. */
const doc = (title: string, text: string) => ({
  v: 1,
  title,
  description: `${title}: how Northline began.`,
  blocks: [
    { id: "h", kind: "hero", heading: title, text },
    { id: "t", kind: "text", text: "We tested every rain shell on a November trail.\n\nWe still carry only what we have taken out ourselves." },
  ],
});

/** One server, with sites or without: the same shop and pages on each engine. */
function onAServer(sites: boolean, slot: number) {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available || (!sites && pagesWritesSites))(`on ${engine}${!sites && pagesWritesSites ? " — skipped: the checkout's Landing pages writes the site format, which needs sites" : ""}`, () => {
      let server: Server;
      let staff: Caller;
      let connectionId = "";
      let before: { pages?: unknown } = {};
      let keep: string | undefined;

      beforeAll(async () => {
        const port = PORT_BASE + (slot * ENGINES.length + index) * PORTS_PER_ENGINE;
        const kind = sites ? "sites" : "v1";
        // The e2e script seals the server's environment: the switch reaches a server only booted as a studio's, afresh.
        keep = sites ? mkdtempSync(join(tmpdir(), `${DB}-sites-${engine}-`)) : undefined;
        server = await boot(engine as Engine, port, CLOCK, { database: `${DB}_${kind}_${engine}${process.env["CONTRACT_DB_SUFFIX"] ?? ""}`, env: { ADMINIUM_EXPERIMENTAL_SITES: sites ? "true" : "false" }, ...(keep === undefined ? {} : { keep }) });
        staff = new Caller(server.base, { origin: server.base });
        await staff.signIn(ADMIN.email, ADMIN.password);
        if (engine === "sqlite") {
          const file = join(tmpdir(), `${DB}-${kind}-${engine}-${String(port)}.db`);
          rmSync(file, { force: true });
          writeFileSync(file, "");
          connectionId = ok(await staff.post<{ id: string }>("/api/v1/connections", { name: "northline", engine: "sqlite", dsn: `sqlite:${file}` }), 201).id;
        } else {
          connectionId = ok(await staff.get<{ connections: { id: string; name: string }[] }>("/api/v1/connections")).connections.find((c) => c.name === "northwind")!.id;
        }
        // The shop as a release packs it: its built customer page, which reads the pages.
        const app = appBundle({ built: true });
        const staged = await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer);
        if (![200, 201].includes(staged.status)) throw new Error(`upload: ${JSON.stringify(staged.body).slice(0, 1500)}`);
        const body = { key: app.key, version: app.version, connectionId };
        const plan = ok(await staff.post<{ plan: { checksum: string; installable: boolean } }>("/api/v1/apps/plan", body)).plan;
        if (!plan.installable) throw new Error(`not installable: ${JSON.stringify(plan).slice(0, 2000)}`);
        ok(await staff.post("/api/v1/apps/install", { ...body, planChecksum: plan.checksum, shippingUnticked: [], addOns: [] }));
        ok(await staff.put("/api/v1/public-api", { enabled: true }));
        before = ok(await new Caller(server.base).get<{ pages?: unknown }>(`${MOUNT}surface-config.json?pages=2`));

        // The Landing pages add-on, on the shop's database and attached to it; the privacy notice its pages need.
        const pages = addOnBundle("pages");
        const up = await staff.post(`/api/v1/add-ons/upload?expectedSha512=${encodeURIComponent(pages.integrity)}`, pages.buffer);
        if (![200, 201].includes(up.status)) throw new Error(`pages upload: ${JSON.stringify(up.body).slice(0, 800)}`);
        ok(await staff.post("/api/v1/add-ons", { key: pages.key, version: pages.version, attachTo: ["ecommerce-shop"], connectionId }));
        ok(await staff.put("/api/v1/privacy/notice", { businessName: "Northline", noticeUrl: "https://northline.example/privacy" }));
        // Its pages table, as the database has it (never one of the shop's own `ecommerce_shop_` tables).
        const schema = JSON.stringify(ok(await staff.get<unknown>(`/api/v1/connections/${connectionId}/schema`)));
        const table = [...new Set([...schema.matchAll(/"([a-z0-9_]*pages)"/g)].map((m) => m[1]!))].find((name) => !name.startsWith("ecommerce_shop_") && !name.startsWith("adminium")) ?? "";
        if (table === "") throw new Error(`no pages table in ${schema.slice(0, 1500)}`);
        // A page starts as a draft; "Our story" is then published and switched live, as its editor does.
        const add = async (values: Row) => ok(await staff.post<{ data: Row }>(`/api/v1/data/${connectionId}/${table}`, { values }), 201).data;
        const story = doc("Our story", "A small outdoor-gear shop in Portland, Oregon.");
        const row = await add({ name: "Our story", slug: "our-story", language: "en-US", draft: JSON.stringify(story) });
        ok(await staff.patch(`/api/v1/data/${connectionId}/${table}/${String(row["id"])}`, { values: { state: "live", published: JSON.stringify(story), published_at: "2026-08-14 09:00:00" }, from: "draft" }));
        await add({ name: "Winter guide", slug: "winter-guide", language: "en-US", draft: JSON.stringify(doc("Winter guide", "Still being written.")) });
      }, 600_000);

      afterAll(async () => {
        await server?.stop();
        if (keep !== undefined) rmSync(keep, { recursive: true, force: true });
      });

      it("names no pages before the add-on is attached: the shop needs none", () => {
        expect(before.pages).toBeUndefined();
      });

      it("names its pages folder in the config once attached, lists the live page only, and serves a draft as an unmade address", async () => {
        const visitor = new Caller(server.base);
        const config = ok(await visitor.get<{ pages?: { base: string; list: string } }>(`${MOUNT}surface-config.json?pages=2`));
        expect(config.pages).toEqual({ base: `${MOUNT}_pages/`, list: `${MOUNT}_pages/index.json${sites ? "?v=2" : ""}` });
        // A build that does not ask for the site format is named no pages on a server with sites.
        const older = ok(await visitor.get<{ pages?: unknown }>(`${MOUNT}surface-config.json`));
        if (sites) expect(older.pages).toBeUndefined();
        else expect(older.pages).toEqual(config.pages);
        const list = ok(await visitor.get<{ pages: { address: string; title: string }[] }>(config.pages!.list));
        expect(list.pages.map((p) => [p.address, p.title])).toEqual([["our-story", "Our story"]]);
        // The live page's document, as the shop reads it (`?v=2`): the site format with sites, version 1 without.
        const live = await fetch(`${server.base}${MOUNT}_pages/our-story?v=2`);
        const body = (await live.json()) as unknown;
        expect(live.status, JSON.stringify(body).slice(0, 1500)).toBe(200);
        const read = servedPage(body);
        expect(read, JSON.stringify(body).slice(0, 1500)).not.toBeNull();
        expect(read?.v).toBe(sites ? 2 : 1);
        expect(readShopPage(read, { kind: "served" }), JSON.stringify(body).slice(0, 1500)).toMatchObject({ ok: true, format: sites ? 2 : 1, title: "Our story" });
        // Read as an older build reads it: the one same 404 on a server with sites.
        const asBefore = await fetch(`${server.base}${MOUNT}_pages/our-story`);
        expect(asBefore.status).toBe(sites ? 404 : 200);
        const draft = await fetch(`${server.base}${MOUNT}_pages/winter-guide?v=2`);
        const nobody = await fetch(`${server.base}${MOUNT}_pages/nobody-made-this?v=2`);
        expect([draft.status, nobody.status]).toEqual([404, 404]);
        // The same answer either way, but for the request's own id.
        const bare = async (res: Response) => ({ ...((await res.json()) as { error: Row }).error, requestId: null });
        expect(await bare(draft)).toEqual(await bare(nobody));
      });

      it("sends the live page's own head at its address in the shop, and the draft's address the shop's page as it is", async () => {
        const live = await fetch(`${server.base}${MOUNT}pages/our-story`);
        expect(live.status).toBe(200);
        const html = await live.text();
        expect(html).toMatch(/<title>Our story[^<]*<\/title>/);
        expect(html).toContain("Our story: how Northline began.");
        const draft = await (await fetch(`${server.base}${MOUNT}pages/winter-guide`)).text();
        expect(draft).not.toContain("Winter guide");
        expect(draft).toContain('id="root"');
      });

      it("draws the live page at /pages/our-story inside the shop, and the draft as its own 404", async () => {
        const { chromium } = await import("@playwright/test");
        const browser = await chromium.launch();
        try {
          const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, locale: "en-US" });
          const errors: string[] = [];
          page.on("pageerror", (e) => errors.push(String(e)));
          /** Wait for a part of the page; on a timeout, say what the page drew and what it said. */
          const drawn = (selector: string) =>
            page.waitForSelector(selector, { timeout: 30_000 }).catch(async (error: unknown) => {
              throw new Error(`${String(error)}\nthe page at ${page.url()} drew: ${(await page.locator("body").innerText()).slice(0, 1500)}\nerrors: ${errors.join("; ")}`);
            });
          await page.goto(`${server.base}${MOUNT}pages/our-story`);
          await drawn("main#main .kit-page h1");
          expect(await page.locator("main#main .kit-page").getAttribute("data-format")).toBe(sites ? "2" : "1");
          expect(await page.locator("main#main .kit-page h1").textContent()).toBe("Our story");
          expect(await page.locator("main#main .kit-page").textContent()).toContain("We still carry only what we have taken out ourselves.");
          // A free screen: no rules mark on the main content.
          expect(await page.locator("[data-kit-rules-main]").count()).toBe(0);
          expect(await page.locator("[data-slot='header']").count()).toBe(1);
          expect(await page.locator("[data-slot='footer'] a", { hasText: "Our story" }).getAttribute("href")).toBe(`${MOUNT}pages/our-story`);
          expect(await page.title()).toMatch(/^Our story/);
          // The nav names it after the shop's own places, and says it is the page showing; nothing of it is markup or a script.
          const navLink = page.locator(".nl-header .nl-nav-item", { hasText: "Our story" });
          expect(await navLink.getAttribute("aria-current")).toBe("page");
          expect(await page.locator("main .kit-page script, main .kit-page [onclick]").count()).toBe(0);
          // From the shop's own nav, the same page, at its own address.
          await page.goto(`${server.base}${MOUNT}`);
          await drawn(".nl-header .nl-nav-item >> text=Our story");
          await page.locator(".nl-header .nl-nav-item", { hasText: "Our story" }).click();
          await drawn("main#main .kit-page h1");
          await page.waitForURL((url) => url.pathname === `${MOUNT}pages/our-story`, { timeout: 10_000 });
          // The draft: the shop's own 404, and it is named nowhere.
          await page.goto(`${server.base}${MOUNT}pages/winter-guide`);
          await drawn("main#main .nl-missing-code");
          expect(await page.locator(".kit-page").count()).toBe(0);
          expect(await page.locator(".nl-header .nl-nav-item", { hasText: "Winter guide" }).count()).toBe(0);
          expect(errors).toEqual([]);
        } finally {
          await browser.close();
        }
      }, 180_000);
    });
  });
}

describe.skipIf(why !== null)(`the owner's Landing pages inside the shop on a built Adminium${why === null ? "" : ` — skipped: ${why}`}`, () => {
  describe("with sites, in the site page format", () => onAServer(true, 0));
  describe("without sites, in version 1 as before", () => onAServer(false, 1));
});
