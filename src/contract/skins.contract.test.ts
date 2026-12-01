/**
 * A PARTNER SHOP'S OWN SKIN, ON A BUILT ADMINIUM (plan 83 OS-T08).
 *
 * One engine, the shop on two databases (two partners), two different
 * `local-…-skin` packages uploaded as an owner uploads them:
 *  - each install's config hands out its own skin, and each file route serves
 *    only its own files at its own pin;
 *  - Studio says which shop wears which skin;
 *  - the hostile packages (T08b) never reach a shopper: a catalogue key under
 *    another publisher, an SVG, a path out of the package, an input field, a
 *    skin for another contract, a second skin on one shop;
 *  - in a real browser the skinned shop draws the skin's slots with the shop's
 *    own controls whole, the legal band after the footer, the checkout bare,
 *    and `?skin=off` draws Northline.
 *
 * It runs with `CONTRACT=1` where a built Adminium is, and after
 * `npm run build:surface` (the customer build carries the contract and the kit).
 */
import { existsSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { appBundle, boot, Caller, ENGINES, missing, ok, PORTS_PER_ENGINE, skinBundle, type Engine, type Server } from "./harness.ts";

const built = existsSync(join(__dirname, "..", "..", "dist-surface", "ecommerce-shop", "customer", "skin-contract.json"));
const why = missing() ?? (built ? null : "no built customer surface with its skin contract (npm run build:surface)");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the skins contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5500);
const ADMIN = { email: process.env["E2E_ADMIN_EMAIL"] ?? "e2e@adminium.local", password: process.env["E2E_ADMIN_PASSWORD"] ?? "adminium-e2e-password" };
const CLOCK = Date.parse("2026-11-30T10:00:00Z");

type Json = Record<string, unknown>;
const edit = (files: Record<string, Buffer>, path: string, change: (doc: Json) => void) => {
  const doc = JSON.parse((files[path] as Buffer).toString("utf8")) as Json;
  change(doc);
  files[path] = Buffer.from(JSON.stringify(doc));
};
/** Fernlight under another key and name: the second partner's own skin. */
const renamed = (key: string, name: string) => (files: Record<string, Buffer>) => {
  edit(files, "manifest.json", (m) => {
    m["key"] = key;
    m["name"] = name;
  });
  edit(files, "skin.json", (s) => {
    s["name"] = name;
  });
};

/** Where the home page's hero and story boxes sit, against the page (`.nl-app`) and the header's bottom edge. */
const homeBoxes = () => {
  const box = (selector: string) => document.querySelector(selector)?.getBoundingClientRect() ?? null;
  const page = box(".nl-app")!;
  const hero = box('[data-slot="home.hero"] > [data-kit-slot]');
  const story = box('[data-slot="home.story"] > [data-kit-slot]');
  return { page: page.width, hero: hero === null ? null : { left: hero.left, width: hero.width, top: hero.top }, story: story === null ? null : { left: story.left, width: story.width }, header: box('[data-slot="header"] > *')?.bottom ?? null, wide: document.querySelector("main#main")?.hasAttribute("data-wide-home") ?? false };
};

/** The page's finite animations (the screen's own fade-in) finished, so boxes are measured where they rest. */
const settled = async () => {
  await Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => null)));
};

describe.skipIf(why !== null)(`a partner shop's own skin on a built Adminium${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let server: Server;
      let staff: Caller;
      const db: Record<"fern" | "moss", string> = { fern: "", moss: "" };
      let mossSlug = "";

      const upload = async (bundle: { buffer: Buffer; integrity: string }) => staff.post(`/api/v1/add-ons/upload?expectedSha512=${encodeURIComponent(bundle.integrity)}`, bundle.buffer);
      const installSkin = (key: string, connectionId: string) => staff.post("/api/v1/add-ons", { key, version: "1.0.0", attachTo: ["ecommerce-shop"], connectionId });

      beforeAll(async () => {
        server = await boot(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, CLOCK, { database: `northline_skins_${engine}` });
        staff = new Caller(server.base, { origin: server.base });
        await staff.signIn(ADMIN.email, ADMIN.password);
        for (const partner of ["fern", "moss"] as const) {
          const file = join(tmpdir(), `northline-skins-${engine}-${partner}-${String(PORT_BASE)}.db`);
          rmSync(file, { force: true });
          writeFileSync(file, "");
          db[partner] = ok(await staff.post<{ id: string }>("/api/v1/connections", { name: partner, engine: "sqlite", dsn: `sqlite:${file}` }), 201).id;
        }
        const app = appBundle({ built: true });
        const staged = await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer);
        if (![200, 201].includes(staged.status)) throw new Error(`upload: ${JSON.stringify(staged.body).slice(0, 1500)}`);
        for (const partner of ["fern", "moss"] as const) {
          const body = { key: app.key, version: app.version, connectionId: db[partner] };
          const plan = ok(await staff.post<{ plan: { checksum: string; installable: boolean } }>("/api/v1/apps/plan", body)).plan;
          if (!plan.installable) throw new Error(`not installable: ${JSON.stringify(plan).slice(0, 2000)}`);
          ok(await staff.post("/api/v1/apps/install", { ...body, planChecksum: plan.checksum, shippingUnticked: [], addOns: [] }));
        }
        ok(await staff.put("/api/v1/public-api", { enabled: true }));
        const installs = ok(await staff.get<{ apps: { key: string; slug?: string; connectionName?: string | null }[] }>("/api/v1/apps")).apps.filter((a) => a.key === "ecommerce-shop");
        mossSlug = installs.find((a) => a.connectionName === "moss")?.slug ?? "";
        expect(mossSlug).not.toBe("");
        ok(await upload(skinBundle("skins/fernlight")));
        ok(await upload(skinBundle("skins/fernlight", renamed("local-moss-skin", "Moss"))));
        ok(await installSkin("local-fernlight-skin", db.fern));
        ok(await installSkin("local-moss-skin", db.moss));
      }, 480_000);

      afterAll(async () => {
        await server?.stop();
      });

      const config = async (path: string) => ok(await new Caller(server.base).get<{ skin?: { key: string; base: string; data: { path: string }; files: Record<string, string> } }>(path));

      it("hands each partner's shop its own skin, and serves each only its own files", async () => {
        const fern = (await config("/apps/ecommerce-shop/customer/surface-config.json")).skin;
        const moss = (await config(`/apps/ecommerce-shop/${mossSlug}/customer/surface-config.json`)).skin;
        expect(fern?.key).toBe("local-fernlight-skin");
        expect(moss?.key).toBe("local-moss-skin");
        const read = async (url: string) => fetch(`${server.base}${url}`);
        expect(((await (await read(`${fern!.base}skin.json`)).json()) as Json)["name"]).toBe("Fernlight");
        expect(((await (await read(`${moss!.base}skin.json`)).json()) as Json)["name"]).toBe("Moss");
        const font = await read(`${fern!.base}fonts/archivo.woff2`);
        expect([font.status, font.headers.get("content-type"), font.headers.get("x-content-type-options")]).toEqual([200, "font/woff2", "nosniff"]);
        // One partner's pin on the other's path, and a file the package doesn't serve: nothing.
        expect((await read(`/apps/ecommerce-shop/${mossSlug}/customer/_skin/${fern!.base.split("/_skin/")[1]!}skin.json`)).status).toBe(404);
        expect((await read(`${fern!.base}manifest.json`)).status).toBe(404);
      });

      it("says in Studio which shop wears which skin", async () => {
        const fern = ok(await staff.get<{ shops: { wears: boolean; slug: string }[] }>("/api/v1/add-ons/local-fernlight-skin/skin"));
        expect(fern.shops).toEqual([expect.objectContaining({ wears: true, slug: "" })]);
        const moss = ok(await staff.get<{ shops: { wears: boolean; slug: string }[] }>("/api/v1/add-ons/local-moss-skin/skin"));
        expect(moss.shops).toEqual([expect.objectContaining({ wears: true, slug: mossSlug })]);
      });

      it("never lets a hostile package reach a shopper (T08b)", async () => {
        // A catalogue key (one this harness does not trust by name) under Adminium's name, from a file: refused, nothing kept.
        const squat = await upload(skinBundle("skins/fernlight", (f) => edit(f, "manifest.json", (m) => { m["key"] = "customiser"; m["publisher"] = { id: "adminium", name: "Adminium" }; })));
        expect([squat.status, squat.details["reason"]]).toEqual([422, "UPLOAD_NOT_LOCAL"]);
        // An SVG, and a path out of the package: the manifest is refused.
        const svg = await upload(skinBundle("skins/fernlight", (f) => { renamed("local-svg-skin", "Svg")(f); f["img/logo.svg"] = Buffer.from("<svg onload=alert(1)/>"); edit(f, "manifest.json", (m) => { ((m["addOn"] as Json)["skin"] as { assets: string[] }).assets.push("img/logo.svg"); }); }));
        expect(svg.status).toBe(422);
        const climb = await upload(skinBundle("skins/fernlight", (f) => { renamed("local-climb-skin", "Climb")(f); edit(f, "manifest.json", (m) => { ((m["addOn"] as Json)["skin"] as { assets: string[] }).assets.push("../manifest.json"); }); }));
        expect(climb.status).toBe(422);
        // A second skin on a shop that wears one (from Adminium 0.3.83, one per customer surface): attached, and the
        // shop keeps wearing the first one attached until a surface picks the second.
        ok(await upload(skinBundle("skins/fernlight", renamed("local-second-skin", "Second"))));
        const second = await installSkin("local-second-skin", db.fern);
        expect(second.status).toBe(200);
        expect((await config("/apps/ecommerce-shop/customer/surface-config.json")).skin?.key).toBe("local-fernlight-skin");
        // An input field in a block: the package installs on a shop of its own, and the shop never serves it.
        const third = join(tmpdir(), `northline-skins-${engine}-input-${String(PORT_BASE)}.db`);
        rmSync(third, { force: true });
        writeFileSync(third, "");
        const inputDb = ok(await staff.post<{ id: string }>("/api/v1/connections", { name: "inputs", engine: "sqlite", dsn: `sqlite:${third}` }), 201).id;
        const app = appBundle({ built: true });
        const plan = ok(await staff.post<{ plan: { checksum: string } }>("/api/v1/apps/plan", { key: app.key, version: app.version, connectionId: inputDb })).plan;
        ok(await staff.post("/api/v1/apps/install", { key: app.key, version: app.version, connectionId: inputDb, planChecksum: plan.checksum, shippingUnticked: [], addOns: [] }));
        // A skin for another major: refused at attach, by the contract the shop speaks.
        ok(await upload(skinBundle("skins/fernlight", (f) => { renamed("local-future-skin", "Future")(f); edit(f, "manifest.json", (m) => { ((m["addOn"] as Json)["skin"] as Json)["of"] = { app: "ecommerce-shop", contract: "2.0" }; }); })));
        const future = await installSkin("local-future-skin", inputDb);
        expect(future.status).toBe(422);
        expect(JSON.stringify(future.body)).toContain("SKIN_CONTRACT");
        ok(await upload(skinBundle("skins/fernlight", (f) => { renamed("local-input-skin", "Input")(f); edit(f, "skin.json", (s) => { ((s["slots"] as Json)["header"] as { c: unknown[] }).c.push({ t: "input", name: "card" }); }); })));
        ok(await installSkin("local-input-skin", inputDb));
        const slug = ok(await staff.get<{ apps: { key: string; slug?: string; connectionName?: string | null }[] }>("/api/v1/apps")).apps.find((a) => a.key === "ecommerce-shop" && a.connectionName === "inputs")?.slug ?? "";
        expect((await config(`/apps/ecommerce-shop/${slug}/customer/surface-config.json`)).skin).toBeUndefined();
        const state = ok(await staff.get<{ shops: { wears: boolean; problems: { path: string; message: string }[] }[] }>("/api/v1/add-ons/local-input-skin/skin"));
        expect(state.shops[0]?.wears).toBe(false);
        expect(state.shops[0]?.problems.some((p) => p.message.includes('block type "input"'))).toBe(true);
      });

      it("draws the skin in a real browser, keeps the shop's controls whole, and steps aside where it must", async () => {
        const { chromium } = await import("@playwright/test");
        const browser = await chromium.launch();
        try {
          const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
          const errors: string[] = [];
          page.on("pageerror", (e) => errors.push(String(e)));
          await page.goto(`${server.base}/apps/ecommerce-shop/customer/`);
          await page.waitForSelector('[data-kit-slot="header"]', { timeout: 15_000 });
          expect(await page.getAttribute("html", "data-kit-skin")).toBe("local-fernlight-skin");
          expect(await page.locator('[data-kit-slot="header"] .kit-host[data-kit-host="basket"]').isVisible()).toBe(true);
          expect(await page.locator("[data-kit-band]").isVisible()).toBe(true);
          // The skin's colours reached the page; the guard's containment holds.
          expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--accent").trim())).toBe("#1f4b36");
          // Written for contract 1.0: its hero keeps the page's inset, below the page's top padding.
          await page.waitForSelector('[data-slot="home.hero"] > [data-kit-slot]', { timeout: 15_000 });
          await page.evaluate(settled);
          const inset = await page.evaluate(homeBoxes);
          expect(inset.wide).toBe(false);
          expect(inset.hero!.width).toBeLessThanOrEqual(1200);
          expect(inset.hero!.left).toBeGreaterThan(0);
          expect(await page.evaluate(() => getComputedStyle(document.querySelector('[data-kit-slot="header"]')!).contain)).toContain("paint");
          await page.setViewportSize({ width: 390, height: 844 });
          await expect.poll(() => page.locator('[data-kit-slot="header"] .kit-host[data-kit-host="menu"]').isVisible(), { timeout: 5_000 }).toBe(true);
          // The shop without its skin.
          await page.goto(`${server.base}/apps/ecommerce-shop/customer/?skin=off`);
          await page.waitForSelector("header", { timeout: 15_000 });
          expect(await page.locator("[data-kit-slot]").count()).toBe(0);
          // The basket is a rules screen: only the header, announcement and footer draw from the skin.
          await page.goto(`${server.base}/apps/ecommerce-shop/customer/basket`);
          await page.waitForSelector('[data-kit-slot="header"]', { timeout: 15_000 });
          expect(await page.locator('[data-kit-slot="home.hero"]').count()).toBe(0);
          expect(await page.locator("[data-kit-rules-main]").count()).toBe(1);
          // The second partner's shop wears its own.
          await page.goto(`${server.base}/apps/ecommerce-shop/${mossSlug}/customer/`);
          await page.waitForSelector('[data-kit-slot="header"]', { timeout: 15_000 });
          expect(await page.getAttribute("html", "data-kit-skin")).toBe("local-moss-skin");
          // A skin that hides the block holding the basket: the header draws the shop's own, never a shop without a basket.
          const hide = join(tmpdir(), `northline-skins-${engine}-hide-${String(PORT_BASE)}.db`);
          rmSync(hide, { force: true });
          writeFileSync(hide, "");
          const hideDb = ok(await staff.post<{ id: string }>("/api/v1/connections", { name: "hide", engine: "sqlite", dsn: `sqlite:${hide}` }), 201).id;
          const app = appBundle({ built: true });
          const plan = ok(await staff.post<{ plan: { checksum: string } }>("/api/v1/apps/plan", { key: app.key, version: app.version, connectionId: hideDb })).plan;
          ok(await staff.post("/api/v1/apps/install", { key: app.key, version: app.version, connectionId: hideDb, planChecksum: plan.checksum, shippingUnticked: [], addOns: [] }));
          ok(await upload(skinBundle("skins/fernlight", (f) => { renamed("local-hide-skin", "Hide")(f); f["css/header.css"] = Buffer.from(`${(f["css/header.css"] as Buffer).toString("utf8")}\n.tools{display:none}\n`); })));
          ok(await installSkin("local-hide-skin", hideDb));
          const hideSlug = ok(await staff.get<{ apps: { key: string; slug?: string; connectionName?: string | null }[] }>("/api/v1/apps")).apps.find((a) => a.key === "ecommerce-shop" && a.connectionName === "hide")?.slug ?? "";
          await page.setViewportSize({ width: 1280, height: 900 });
          await page.goto(`${server.base}/apps/ecommerce-shop/${hideSlug}/customer/`);
          await page.waitForSelector('[data-kit-slot="footer"]', { timeout: 15_000 });
          expect(await page.getAttribute("html", "data-kit-skin")).toBe("local-hide-skin");
          expect(await page.locator('[data-kit-slot="header"]').count()).toBe(0);
          expect(await page.getByRole("button", { name: /basket/i }).first().isVisible()).toBe(true);
          expect(errors).toEqual([]);
        } finally {
          await browser.close();
        }
      }, 120_000);

      it("hands a 1.1 skin the shop's own free-shipping amount, and follows the offer as the owner edits it", async () => {
        // A shop of its own: its settings, one zone, its home region, a service and the offer the basket is priced with.
        const file = join(tmpdir(), `northline-skins-${engine}-free-${String(PORT_BASE)}.db`);
        rmSync(file, { force: true });
        writeFileSync(file, "");
        const freeDb = ok(await staff.post<{ id: string }>("/api/v1/connections", { name: "free", engine: "sqlite", dsn: `sqlite:${file}` }), 201).id;
        const app = appBundle({ built: true });
        const plan = ok(await staff.post<{ plan: { checksum: string } }>("/api/v1/apps/plan", { key: app.key, version: app.version, connectionId: freeDb })).plan;
        ok(await staff.post("/api/v1/apps/install", { key: app.key, version: app.version, connectionId: freeDb, planChecksum: plan.checksum, shippingUnticked: [], addOns: [] }));
        const path = (real: string, id?: unknown) => `/api/v1/data/${freeDb}/ecommerce_shop_${real}${id === undefined ? "" : `/${encodeURIComponent(String(id))}`}`;
        const create = async (real: string, values: Json): Promise<Json> => ok(await staff.post<{ data: Json }>(path(real), { values }), 201).data;
        const settings = (ok(await staff.get<{ data: Json[] }>(path("settings"))).data)[0];
        const ours = { shop_name: "Free Line", email: "hello@free-line.example", address_line1: "1 Main St", city: "Portland", state_code: "OR", zip: "97209", announcement_on: true, announcement_text: "Thank you for shopping with us" };
        if (settings === undefined) await create("settings", ours);
        else ok(await staff.patch(path("settings", settings["id"]), { values: ours }));
        const zone = await create("zones", { code: "contiguous", label: "Contiguous US" });
        await create("regions", { code: "OR", name: "Oregon", zone_id: zone["id"], tax_rate: 0 });
        const standard = await create("shipping_services", { code: "standard", label: "Standard", transit_min: 3, transit_max: 5, position: 0 });
        const offer = await create("shipping_offers", { service_id: standard["id"], zone_id: zone["id"], price: 7, free_from: 100 });

        // Fernlight, asking for 1.1, drawing "Free shipping from {freeFrom}" under `when`.
        ok(await upload(skinBundle("skins/fernlight", (f) => {
          renamed("local-free-skin", "Free")(f);
          edit(f, "manifest.json", (m) => { ((m["addOn"] as Json)["skin"] as Json)["of"] = { app: "ecommerce-shop", contract: "1.1" }; });
          edit(f, "skin.json", (s) => {
            s["of"] = { app: "ecommerce-shop", contract: "1.1" };
            const words = s["words"] as Record<string, Record<string, string>>;
            for (const language of Object.keys(words)) words[language] = { ...words[language], freeShipping: "Free shipping from " };
            ((s["slots"] as Json)["announcement"] as { c: unknown[] }).c.push({ t: "text", inline: true, when: "freeFrom", cls: "free", text: "{w.freeShipping}{freeFrom}" });
          });
        })));
        ok(await installSkin("local-free-skin", freeDb));
        const slug = ok(await staff.get<{ apps: { key: string; slug?: string; connectionName?: string | null }[] }>("/api/v1/apps")).apps.find((a) => a.key === "ecommerce-shop" && a.connectionName === "free")?.slug ?? "";
        expect((await config(`/apps/ecommerce-shop/${slug}/customer/surface-config.json`)).skin?.key).toBe("local-free-skin");

        const { chromium } = await import("@playwright/test");
        const browser = await chromium.launch();
        try {
          const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
          const errors: string[] = [];
          page.on("pageerror", (e) => errors.push(String(e)));
          const line = async () => {
            await page.goto(`${server.base}/apps/ecommerce-shop/${slug}/customer/`);
            await page.waitForSelector('[data-kit-slot="announcement"]', { timeout: 15_000 });
            const free = page.locator('[data-kit-slot="announcement"] .sk-announcement-free');
            return (await free.count()) === 0 ? null : [await free.textContent(), await free.locator(".kit-figure").textContent()];
          };
          expect(await line()).toEqual(["Free shipping from $100.00", "$100.00"]);
          // Written for 1.1: its hero and story span the page, the hero flush under the header (wide home sections).
          await page.waitForSelector('[data-slot="home.hero"] > [data-kit-slot]', { timeout: 15_000 });
          await page.waitForSelector('[data-slot="home.story"] > [data-kit-slot]', { timeout: 15_000 });
          await page.evaluate(settled);
          const wide = await page.evaluate(homeBoxes);
          expect(wide.wide).toBe(true);
          expect([wide.hero!.left, wide.hero!.width, wide.story!.left, wide.story!.width]).toEqual([0, wide.page, 0, wide.page]);
          expect(Math.abs(wide.hero!.top - wide.header!)).toBeLessThan(1);
          expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
          // On a phone too.
          await page.setViewportSize({ width: 390, height: 844 });
          await page.evaluate(settled);
          const phone = await page.evaluate(homeBoxes);
          expect([phone.hero!.left, phone.hero!.width]).toEqual([0, phone.page]);
          expect(Math.abs(phone.hero!.top - phone.header!)).toBeLessThan(1);
          await page.setViewportSize({ width: 1280, height: 900 });
          // The owner changes the offer: the line says so on the next visit.
          ok(await staff.patch(path("shipping_offers", offer["id"]), { values: { free_from: 150 } }));
          expect(await line()).toEqual(["Free shipping from $150.00", "$150.00"]);
          // No free-from amount: the skin's line has nothing to say, and the owner's words stay.
          ok(await staff.patch(path("shipping_offers", offer["id"]), { values: { free_from: null } }));
          expect(await line()).toBeNull();
          expect(await page.locator('[data-kit-slot="announcement"]').textContent()).toContain("Thank you for shopping with us");
          expect(errors).toEqual([]);
        } finally {
          await browser.close();
        }
      }, 180_000);
    });
  });
});
