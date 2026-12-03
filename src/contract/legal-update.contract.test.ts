/**
 * THE LEGAL TEXTS' UPDATE CONTRACT (Adminium 0.3.86): earlier shops updated in place, and two shops on one server.
 *
 * On SQLite, Postgres and MySQL, along the paths a server takes:
 *
 *   A. THE PARTNER SERVER'S PATH. The shop as one partner server runs it (0.2.17, `CONTRACT_FROM_0217`) installed on
 *      the Adminium it ran on (0.3.85, `CONTRACT_FROM_ADMINIUM`), German, with its legal texts in its settings and an
 *      order taken; that Adminium stopped and 0.3.86 (`ADMINIUM_REPO`) started on the same data, the shop still
 *      0.2.17 and still taking orders; then THIS build: the settings texts are the install's version 1 in Studio, the
 *      shop's config says where an order sends its version, and a shopper's order stamps it.
 *
 *   B. FROM THE LAST RELEASE (0.2.31, `CONTRACT_FROM_0231`) on 0.3.86: the four settings texts become version 1; the
 *      business the shop's settings name is the install's identity and shows on the pay page; an order placed before
 *      the update keeps its e-mail as it was and is never sent today's texts (its later mail has one line instead);
 *      after the owner publishes version 2, a new order stamps version 2 and its mail prints that version's terms.
 *
 *   C. TWO SHOPS ON ONE SERVER (V9): a second install of 0.2.31 beside B's, left on 0.2.31 while B's is updated.
 *      One customer build serves both: through THIS build's own door (`src/shop/door.ts`), the shop not updated is
 *      told by its config that it takes no version, sends none, and keeps taking orders; B's sends its version.
 *
 * Every order a shopper places here goes through the shop's own door, as its pages send it (the payment rehearsed by
 * someone who manages payments, Adminium's demo provider). It runs with `CONTRACT=1` where the checkouts and the
 * earlier versions are (a package from downloads.adminium.dev, checked against RELEASES.json, or a built checkout of
 * that version), and says why it skipped otherwise. Its ports start at `CONTRACT_PORT_BASE` (4700), six an engine.
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { AdminiumShop, type ShopServed } from "../shop/door.ts";
import type { OrderBody } from "../shop/port.ts";
import { readShop } from "../shop/served.ts";
import { ADMINIUM_REPO, appBundle, boot, Caller, earlierBundle, earlierMissing, ENGINES, FROM_ADMINIUM, fromAdminiumMissing, missing, ok, releaseOf, solve, until, type Bundle, type Engine, type Server } from "./harness.ts";
import { plain, sinkMail } from "./mail.ts";
import { MANIFEST_TEXT } from "./release.ts";

type Row = Record<string, unknown>;

const REQUIRED = process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1";
const whyB = missing() ?? earlierMissing("CONTRACT_FROM_0231");
const whyA = whyB ?? earlierMissing("CONTRACT_FROM_0217") ?? fromAdminiumMissing();
// Asked for (CI), the checkouts must be there; the earlier versions are given by hand (a released package or a built
// checkout of each), so without them the update paths say why they skipped.
if (REQUIRED && missing() !== null) throw new Error(`the legal update contract must run here, and cannot: ${missing() ?? ""}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 4700);
const ADMIN = { email: process.env["E2E_ADMIN_EMAIL"] ?? "e2e@adminium.local", password: process.env["E2E_ADMIN_PASSWORD"] ?? "adminium-e2e-password" };
/** Tuesday 18 August 2026, 11:40 in Portland. */
const CLOCK = Date.parse("2026-08-18T18:40:00Z");
const SUFFIX = process.env["CONTRACT_DB_SUFFIX"] ?? "";

/** A German shop's settings: its business, and its four legal texts as the owner wrote them in Settings. */
const TEXTS = {
  legal_notice: "Werkstatt Nordlicht GmbH\n\nLindenstr. 4, 10969 Berlin",
  privacy: "We keep what we need to send your order.",
  terms: "Our terms of sale, version one, as the shop wrote them in Settings.",
  withdrawal_info: "You may withdraw within fourteen days, in the shop's own words.",
};
const TERMS_2 = "Our terms of sale, version two, published in Studio.";
const SHOP = {
  shop_name: "Werkstatt Nordlicht",
  email: "desk@nordlicht-mail.dev",
  address_line1: "Lindenstr. 4",
  city: "Berlin",
  state_code: "BE",
  zip: "10969",
  home_country: "DE",
  sells_eu: true,
  transfer_name: "Werkstatt Nordlicht GmbH",
  transfer_bank: "Beispielbank",
  transfer_iban: "DE02120300000000202051",
  transfer_bic: "BYLADEM1001",
  ...TEXTS,
};

const isOn = (v: unknown) => v === 1 || v === "1" || v === true;

/** One shop on one connection of a server: the operator's calls and the shop's rows. */
class ShopOn {
  ids: Record<string, Row> = {};
  readonly server: Server;
  readonly staff: Caller;
  readonly connectionId: string;
  /** The install's own mount (`/apps/ecommerce-shop/` or `/apps/ecommerce-shop/<slug>/`). */
  readonly mount: string;
  constructor(server: Server, staff: Caller, connectionId: string, mount: string) {
    this.server = server;
    this.staff = staff;
    this.connectionId = connectionId;
    this.mount = mount;
  }
  private path = (ref: string, id?: unknown) => `/api/v1/data/${this.connectionId}/ecommerce_shop_${ref}${id === undefined ? "" : `/${String(id)}`}`;
  async create(ref: string, values: Row): Promise<Row> {
    const reply = await this.staff.post<{ data: Row }>(this.path(ref), { values });
    if (reply.status !== 201 && reply.status !== 200) throw new Error(`create ${ref}: ${String(reply.status)} ${JSON.stringify(reply.body).slice(0, 800)}`);
    return reply.body.data;
  }
  change = async (ref: string, id: unknown, values: Row): Promise<Row> => ok(await this.staff.patch<{ data: Row }>(this.path(ref, id), { values })).data;
  row = async (ref: string, id: unknown): Promise<Row> => ok(await this.staff.get<{ data: Row }>(this.path(ref, id))).data;
  rows = async (ref: string): Promise<Row[]> => ok(await this.staff.get<{ data: Row[] }>(`${this.path(ref)}?limit=200`)).data;
  /** This install's own address for the engine's per-install routes. */
  get selector(): string {
    return `?connectionId=${encodeURIComponent(this.connectionId)}`;
  }

  /** The shop as the owner sets it up: its settings, then a jacket in one colour and size, sent to Berlin. */
  async setUp(): Promise<void> {
    const settings = (await this.rows("settings"))[0];
    this.ids["settings"] = settings === undefined ? await this.create("settings", SHOP) : await this.change("settings", settings["id"], SHOP);
    const cat = await this.create("categories", { name: "Clothing", slug: "clothing", icon: "shirt" });
    const shell = await this.create("products", { name: "Basalt Rain Shell", slug: "basalt-shell", category_id: cat["id"], price: 189, blurb: "Three layers.", specs: [] });
    await this.change("products", shell["id"], { status: "active" });
    const ember = await this.create("option_values", { product_id: shell["id"], kind: "colour", code: "ember", label: "Ember" });
    const m = await this.create("option_values", { product_id: shell["id"], kind: "size", code: "m", label: "M" });
    this.ids["variant"] = await this.create("variants", { product_id: shell["id"], colour_id: ember["id"], size_id: m["id"], sku: "NL-BSH-EMB-M", weight_g: 380 });
    const zone = await this.create("zones", { code: "de", label: "Germany" });
    this.ids["region"] = await this.create("regions", { code: "BE", name: "Berlin", zone_id: zone["id"], tax_rate: 0, country: "DE" });
    const standard = await this.create("shipping_services", { code: "standard", label: "Standard", transit_min: 2, transit_max: 3 });
    this.ids["offer"] = await this.create("shipping_offers", { service_id: standard["id"], zone_id: zone["id"], price: 5, free_from: 100 });
  }

  /** An order the desk takes for a customer paying by bank transfer: its confirmation (`order-transfer`) goes at once. */
  async deskOrder(name: string, email: string): Promise<Row> {
    const order = await this.create("orders", { status: "awaiting_transfer", pay_method: "transfer", name, email, language: "en-US", ship_name: name, address_line1: "Oranienstr. 1", city: "Berlin", zip: "10999", region_id: this.ids["region"]!["id"], offer_id: this.ids["offer"]!["id"] });
    await this.create("order_lines", { order_id: order["id"], variant_id: this.ids["variant"]!["id"], qty: 1 });
    return this.row("orders", order["id"]);
  }

  /** A fetch as this operator's browser tab: their session cookie, the page's own origin. */
  private tab(): typeof fetch {
    return ((input: RequestInfo | URL, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      headers.set("origin", this.server.base);
      if (this.staff.cookies !== "") headers.set("cookie", this.staff.cookies);
      return fetch(new URL(String(input), this.server.base), { ...init, headers });
    }) as typeof fetch;
  }

  /** The shop as its pages read it (`readShop`): this install's own `surface-config.json`, the rehearsal on. */
  async served(): Promise<ShopServed> {
    ok(await this.staff.put("/api/v1/payments/rehearsal", { on: true }));
    const served = await readShop({ base: `${this.server.base}${this.mount}customer/`, hosted: true, origin: this.server.base, fetchImpl: this.tab(), baked: {} });
    if (served === null || served === "closed") throw new Error(`no shop served at ${this.mount}customer/`);
    return served;
  }

  /**
   * A shopper's order through THIS build's own door, exactly as the checkout sends it: priced, then saved with the
   * total shown; the door decides from the install's config whether to send the legal texts version it showed.
   */
  async shopperOrder(name: string, email: string): Promise<{ order: Row; payUrl: string | null; served: ShopServed; sent: Row }> {
    const served = await this.served();
    const sent: Row[] = [];
    const tab = this.tab();
    const door = new AdminiumShop(served, {
      fetch: (async (input: RequestInfo | URL, init?: RequestInit) => {
        if (init?.method === "POST" && init.body !== undefined && !String(input).endsWith("/dry-run")) sent.push(JSON.parse(String(init.body)) as Row);
        return tab(input, init);
      }) as typeof fetch,
    });
    await door.base();
    const body: OrderBody = {
      values: { name, email, language: "en-US", ship_name: name, address_line1: "Oranienstr. 1", city: "Berlin", zip: "10999", region_id: this.ids["region"]!["id"], offer_id: this.ids["offer"]!["id"] },
      children: { order_lines: [{ values: { variant_id: this.ids["variant"]!["id"] as number, qty: 1 } as never }] },
    };
    const quote = await door.quote("goods", "online", body);
    const placed = await door.place("goods", "online", body, `legal-${String(Date.now())}-${Math.random().toString(36).slice(2, 12)}`, Number(quote.order["total"]).toFixed(2));
    const order = await this.row("orders", placed.order["id"]);
    return { order, payUrl: placed.payUrl, served, sent: (sent.at(-1)?.["values"] ?? {}) as Row };
  }

  /** Pay an order's link with Adminium's demo provider, as the rehearsing tab does, until the order reads paid; the pay page's own words first. */
  async pay(payUrl: string, order: Row): Promise<Row> {
    const token = new URL(payUrl, this.server.base).pathname.split("/").pop()!;
    const page = ok(await this.staff.get<Row>(`/pay/api/${token}`));
    const challenge = ok(await this.staff.get<{ id: string; salt: string; difficulty: number }>(`/pay/api/${token}/challenge`));
    const started = ok(await this.staff.post<{ url?: string }>(`/pay/api/${token}/checkout`, { source: "demo" }, { "x-adminium-proof": `${challenge.id}.${solve(challenge.salt, challenge.difficulty)}` }));
    const attempt = new URL(started.url!, this.server.base).pathname.split("/").pop()!;
    const done = ok(await this.staff.post<{ back: string }>(`/pay/api/demo/${attempt}`, { action: "succeeds" }));
    ok(await this.staff.get(`/pay/api/back/${done.back.split("/").pop()!.split("?")[0]!}`));
    await until(async () => ((await this.row("orders", order["id"]))["status"] === "paid" ? true : undefined), `${String(order["number"])} paid`, 60_000);
    return page;
  }

  /** The e-mail of one kind for one order, once the outbox is done with it. */
  async mail(kind: string, order: Row): Promise<{ message: Row; words: string }> {
    const message = await until(async () => (await this.rows("messages")).find((m) => m["kind"] === kind && String(m["order_id"]) === String(order["id"]) && m["status"] !== "queued"), `the ${kind} e-mail of ${String(order["number"])}`, 150_000);
    expect({ kind, status: message["status"], error: message["error"] ?? null }).toEqual({ kind, status: "sent", error: null });
    // The subject as the installed version's own template writes it (an earlier version's may differ).
    const said = (m: { subject: string }) => m.subject.includes(String(order["number"])) && (kind === "order-paid" ? /paid/i.test(m.subject) : /transfer/i.test(m.subject));
    // Where the outbox sent it (a rehearsed order's mail goes to whoever rehearsed it, never the shopper).
    const to = String(message["to_address"] ?? order["email"]);
    const mail = await until(async () => (await sinkMail(this.server.sink)).find((m) => m.to.includes(to) && said(m)), `the ${kind} mail of ${String(order["number"])} to ${to} (sink: ${JSON.stringify((await sinkMail(this.server.sink)).map((m) => [m.to, m.subject])).slice(0, 600)})`, 60_000);
    return { message, words: plain(mail.html) };
  }
}

async function upload(staff: Caller, kind: "apps", bundle: Bundle): Promise<void> {
  const reply = await staff.post(`/api/v1/${kind}/upload?expectedSha512=${encodeURIComponent(bundle.integrity)}`, bundle.buffer);
  expect([200, 201], JSON.stringify(reply.body).slice(0, 800)).toContain(reply.status);
}

async function install(staff: Caller, bundle: Bundle & { key: string; version: string }, connectionId: string): Promise<void> {
  const body = { key: bundle.key, version: bundle.version, connectionId };
  const plan = ok(await staff.post<{ plan: { checksum: string; installable: boolean } }>("/api/v1/apps/plan", body)).plan;
  if (!plan.installable) throw new Error(`not installable: ${JSON.stringify(plan).slice(0, 3000)}`);
  const installed = ok(await staff.post<{ rules: { skipped: unknown[] } }>("/api/v1/apps/install", { ...body, planChecksum: plan.checksum, shippingUnticked: [], addOns: [] }));
  if (installed.rules.skipped.length > 0) throw new Error(`the install skipped rules: ${JSON.stringify(installed.rules.skipped).slice(0, 3000)}`);
}

/** THIS build, updated over the install on `connectionId`, as an operator updates it: the plan, then the update. */
async function updateTo(staff: Caller, connectionId: string): Promise<{ from: string; to: string }> {
  const app = appBundle({ manifest: MANIFEST_TEXT });
  await upload(staff, "apps", app);
  const plan = ok(await staff.post<{ plan: { checksum: string; installable: boolean; problems: unknown[] } }>("/api/v1/apps/plan", { key: app.key, version: app.version, connectionId })).plan;
  expect([plan.installable, plan.problems]).toEqual([true, []]);
  // What the operator allows, as the update's check asks: the shop's doors, its roles' grants and their add-on tables.
  const reply = await staff.post<{ from: string; to: string; app: { rules?: { skipped: unknown[] } } }>(`/api/v1/apps/ecommerce-shop/update?connectionId=${encodeURIComponent(connectionId)}`, { planChecksum: plan.checksum, publicAccess: true, publicWider: true, roleGrants: true, roleTables: true });
  expect(reply.status, JSON.stringify(reply.body).slice(0, 1500)).toBe(200);
  expect(JSON.stringify(reply.body.app.rules?.skipped ?? [])).toBe("[]");
  return { from: reply.body.from, to: reply.body.to };
}

/** What Studio › Legal texts holds for an install: its versions, and the texts of one. */
async function studio(shop: ShopOn): Promise<{ number: number | null; versions: { number: number; cause: string }[]; texts: (n: number) => Promise<Record<string, string>> }> {
  const state = ok(await shop.staff.get<{ data: { number: number | null; import: { state: string } | null } }>(`/api/v1/legal/apps/ecommerce-shop${shop.selector}`)).data;
  const versions = ok(await shop.staff.get<{ data: { versions: { number: number; cause: string }[] } }>(`/api/v1/legal/apps/ecommerce-shop/versions${shop.selector}`)).data.versions;
  return {
    number: state.number,
    versions,
    texts: async (n) => {
      const one = ok(await shop.staff.get<{ data: { texts: { kind: string; body: string }[] } }>(`/api/v1/legal/apps/ecommerce-shop/versions/${String(n)}${shop.selector}`)).data;
      return Object.fromEntries(one.texts.map((t) => [t.kind, t.body]));
    },
  };
}

/** The four settings texts are the install's version 1, copied once at the update, and the public read answers it with the shop's business. */
async function settingsTextsAreVersionOne(shop: ShopOn, served: ShopServed): Promise<void> {
  const held = await studio(shop);
  expect(held.number).toBe(1);
  expect(held.versions.map((v) => v.number)).toEqual([1]);
  expect(await held.texts(1)).toEqual(TEXTS);
  const read = ok(await new Caller(shop.server.base, { origin: shop.server.base, authorization: `Bearer ${served.publishableKey}` }).get<{ data: { version: number; texts: Record<string, { body: string }>; identity: { name: string; address?: string; email?: string } | null } }>("/api/v1/public/legal")).data;
  expect(read.version).toBe(1);
  expect(Object.fromEntries(Object.entries(read.texts).map(([k, v]) => [k, v.body]))).toEqual(TEXTS);
  // The business, from the shop's own settings, read live: its name, its address a line a column, its e-mail.
  expect(read.identity).toMatchObject({ name: SHOP.shop_name, address: "Lindenstr. 4\n10969 Berlin", email: SHOP.email });
}

describe.skipIf(whyB !== null)(`the legal texts' update contract${whyB === null ? "" : ` — skipped: ${whyB}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    const ports = PORT_BASE + index * 6;

    describe.skipIf(!available || whyA !== null)(`A. the partner server's 0.2.17 on Adminium 0.3.85, then 0.3.86, then this build, on ${engine}${whyA === null ? "" : ` — skipped: ${whyA ?? ""}`}`, () => {
      const kept = mkdtempSync(join(tmpdir(), `nordlicht-legal-update-${engine}-`));
      const database = `p84_os_partner_${engine}${SUFFIX}`;
      let server: Server;
      let staff: Caller;
      let shop: ShopOn;
      let old: Row;
      let from: Bundle & { key: string; version: string; from: "released" | "built" };

      const signIn = async () => {
        staff = new Caller(server.base, { origin: server.base });
        await staff.signIn(ADMIN.email, ADMIN.password);
        const connectionId = ok(await staff.get<{ connections: { id: string; name: string }[] }>("/api/v1/connections")).connections.find((c) => c.name === "northwind")!.id;
        const kept = shop?.ids;
        shop = new ShopOn(server, staff, connectionId, "/apps/ecommerce-shop/");
        if (kept !== undefined) shop.ids = kept;
        return ok(await staff.get<{ version: string }>("/api/v1/healthz")).version;
      };

      beforeAll(async () => {
        from = earlierBundle(process.env["CONTRACT_FROM_0217"]!);
        server = await boot(engine as Engine, ports, CLOCK, { database, adminium: FROM_ADMINIUM, keep: kept });
        expect(await signIn()).toBe(releaseOf(FROM_ADMINIUM));
        await upload(staff, "apps", from);
        await install(staff, from, shop.connectionId);
        ok(await staff.patch(`/api/v1/connections/${shop.connectionId}`, { timezone: "Europe/Berlin", currency: "EUR" }));
        ok(await staff.put("/api/v1/public-api", { enabled: true }));
        ok(await staff.put("/api/v1/settings/email", { publicOrigin: server.base }));
        await shop.setUp();
        old = await shop.deskOrder("Jana Beispiel", "jana.b@nordlicht-kunden.dev");
      }, 600_000);

      afterAll(async () => {
        await server?.stop();
        rmSync(kept, { recursive: true, force: true });
      });

      it(`runs ${"0.2.17"} on Adminium 0.3.85, German, its texts in Settings, and confirms an order with them`, async () => {
        expect(from.version).toBe("0.2.17");
        expect(isOn((await shop.row("settings", shop.ids["settings"]!["id"]))["eu_on"])).toBe(true);
        const { words } = await shop.mail("order-transfer", old);
        expect(words).toContain(TEXTS.terms);
        expect(words).toContain(TEXTS.withdrawal_info);
      }, 240_000);

      it("Adminium 0.3.86 started on the same data: the shop still 0.2.17, its order there, and it still takes one", async () => {
        await server.stop();
        server = await boot(engine as Engine, ports, CLOCK + 3_600_000, { database, keep: kept });
        expect(await signIn()).toBe(releaseOf(ADMINIUM_REPO));
        const apps = ok(await staff.get<{ apps: { key: string; version: string }[] }>("/api/v1/apps")).apps.filter((a) => a.key === "ecommerce-shop");
        expect(apps.map((a) => a.version)).toEqual(["0.2.17"]);
        expect((await shop.row("orders", old["id"]))["number"]).toBe(old["number"]);
        // The legal texts are not read from Adminium yet: the install says so in Studio (`reads: false`).
        const legal = ok(await staff.get<{ data: { reads: boolean; number: number | null } }>(`/api/v1/legal/apps/ecommerce-shop${shop.selector}`)).data;
        expect([legal.reads, legal.number]).toEqual([false, null]);
        const again = await shop.deskOrder("Karl Kunde", "karl.k@nordlicht-kunden.dev");
        expect(again["number"]).toBeTruthy();
      }, 300_000);

      it("this build over it: the settings texts are version 1, its config names where an order sends its version, and a shopper's order stamps it", async () => {
        const moved = await updateTo(staff, shop.connectionId);
        expect(moved).toEqual({ from: "0.2.17", to: JSON.parse(MANIFEST_TEXT).version });
        const { order, served, sent } = await shop.shopperOrder("Lena Neu", "lena.n@nordlicht-kunden.dev");
        await settingsTextsAreVersionOne(shop, served);
        expect(served.legal?.legalVersion).toEqual({ orders: "legal_version" });
        expect(sent["legal_version"]).toBe("1");
        expect(order["legal_version"]).toBeTruthy();
        expect(order["terms_accepted_at"]).toBeTruthy();
        expect(order["legal_assumed"] === true || order["legal_assumed"] === 1 || order["legal_assumed"] === "1").toBe(false);
        // 0.2.28 made an order's e-mail optional: the update leaves the column NOT NULL no more (0.3.87 drops it).
        const schema = ok(await staff.get<{ model: { tables: { name: string; columns: { name: string; nullable: boolean }[] }[] } }>(`/api/v1/connections/${shop.connectionId}/schema`)).model;
        const email = schema.tables.find((t) => t.name === "ecommerce_shop_orders")?.columns.find((c) => c.name === "email");
        console.info(`[A ${engine}] orders.email after the update: ${JSON.stringify(email)}`);
        expect(email?.nullable).toBe(true);
        // The order placed under 0.2.17 names no version: never stamped after the fact.
        expect((await shop.row("orders", old["id"]))["legal_version"] ?? null).toBeNull();
      }, 300_000);
    });

    describe.skipIf(!available)(`B and C. 0.2.31 on Adminium 0.3.86, updated beside a second shop left on 0.2.31, on ${engine}`, () => {
      let server: Server;
      let staff: Caller;
      let shop: ShopOn;
      let other: ShopOn;
      let old: Row;
      let oldMail = "";
      let from: Bundle & { key: string; version: string; from: "released" | "built" };

      beforeAll(async () => {
        from = earlierBundle(process.env["CONTRACT_FROM_0231"]!);
        server = await boot(engine as Engine, ports + 3, CLOCK, { database: `p84_os_legal_${engine}${SUFFIX}` });
        staff = new Caller(server.base, { origin: server.base });
        await staff.signIn(ADMIN.email, ADMIN.password);
        const sqlite = (name: string) => {
          const file = join(tmpdir(), `p84-os-legal-${name}-${engine}-${String(ports)}.db`);
          rmSync(file, { force: true });
          writeFileSync(file, "");
          return file;
        };
        const connectionId =
          engine === "sqlite"
            ? ok(await staff.post<{ id: string }>("/api/v1/connections", { name: "nordlicht", engine: "sqlite", dsn: `sqlite:${sqlite("main")}` }), 201).id
            : ok(await staff.get<{ connections: { id: string; name: string }[] }>("/api/v1/connections")).connections.find((c) => c.name === "northwind")!.id;
        const otherId = ok(await staff.post<{ id: string }>("/api/v1/connections", { name: "partner", engine: "sqlite", dsn: `sqlite:${sqlite("partner")}` }), 201).id;
        await upload(staff, "apps", from);
        await install(staff, from, connectionId);
        await install(staff, from, otherId);
        for (const id of [connectionId, otherId]) ok(await staff.patch(`/api/v1/connections/${id}`, { timezone: "Europe/Berlin", currency: "EUR" }));
        ok(await staff.put("/api/v1/public-api", { enabled: true }));
        ok(await staff.put("/api/v1/settings/email", { publicOrigin: server.base }));
        const slug = ok(await staff.get<{ apps: { key: string; slug?: string; connectionName?: string | null }[] }>("/api/v1/apps")).apps.find((a) => a.key === "ecommerce-shop" && a.connectionName === "partner")?.slug ?? "";
        expect(slug).not.toBe("");
        shop = new ShopOn(server, staff, connectionId, "/apps/ecommerce-shop/");
        other = new ShopOn(server, staff, otherId, `/apps/ecommerce-shop/${slug}/`);
        await shop.setUp();
        await other.setUp();
        old = await shop.deskOrder("Jana Beispiel", "jana.b@nordlicht-kunden.dev");
        oldMail = (await shop.mail("order-transfer", old)).words;
      }, 600_000);

      afterAll(async () => {
        await server?.stop();
      });

      it("before the update, 0.2.31's confirmation carries the texts its settings held then", () => {
        expect(from.version).toBe("0.2.31");
        expect(oldMail).toContain(TEXTS.terms);
        expect(oldMail).toContain(TEXTS.withdrawal_info);
      });

      it("B. updated: the settings texts are version 1; the shop's business names the pay page; a shopper's order stamps version 1", async () => {
        const moved = await updateTo(staff, shop.connectionId);
        expect(moved).toEqual({ from: "0.2.31", to: JSON.parse(MANIFEST_TEXT).version });
        const { order, served, sent, payUrl } = await shop.shopperOrder("Lena Neu", "lena.n@nordlicht-kunden.dev");
        await settingsTextsAreVersionOne(shop, served);
        expect(sent["legal_version"]).toBe("1");
        expect(order["terms_accepted_at"]).toBeTruthy();
        // The pay page names this install's own business (its identity: the shop's settings), not the server's.
        const page = await shop.pay(payUrl!, order);
        expect(JSON.stringify(page)).toContain(SHOP.shop_name);
        const paid = await shop.mail("order-paid", order);
        expect(paid.words).toContain(TEXTS.terms);
        expect(paid.words).toContain(`To ${SHOP.shop_name}, Lindenstr. 4`);
      }, 420_000);

      it("B. version 2 published in Studio: an order before the update is never sent today's texts; a new order stamps version 2 and its mail prints it", async () => {
        ok(await staff.put(`/api/v1/legal/apps/ecommerce-shop/drafts/terms${shop.selector}`, { body: TERMS_2 }));
        expect(ok(await staff.post<{ data: { number: number } }>(`/api/v1/legal/apps/ecommerce-shop/publish${shop.selector}`, { expect: 2 })).data.number).toBe(2);
        // The old order is paid now: its mail names no version's texts (it has none), and says where its terms are.
        // The transfer arrives, and the desk marks it paid, as its "Mark as paid" does.
        await shop.create("payments", { order_id: old["id"], method: "transfer", amount: (await shop.row("orders", old["id"]))["total"], paid_at: new Date(CLOCK + 60_000).toISOString() });
        await shop.change("orders", old["id"], { status: "paid" });
        const late = await shop.mail("order-paid", old);
        expect(late.words).not.toContain(TERMS_2);
        expect(late.words).not.toContain(TEXTS.terms);
        expect(late.words).toContain("The terms this order was placed under came with its first confirmation.");
        // Its first confirmation, sent before the update, is as it was.
        expect((await sinkMail(server.sink)).filter((m) => plain(m.html) === oldMail)).toHaveLength(1);
        const { order, sent, payUrl } = await shop.shopperOrder("Mia Zwei", "mia.z@nordlicht-kunden.dev");
        expect(sent["legal_version"]).toBe("2");
        await shop.pay(payUrl!, order);
        const paid = await shop.mail("order-paid", order);
        expect(paid.words).toContain(TERMS_2);
        expect(paid.words).not.toContain(TEXTS.terms);
      }, 420_000);

      it("C. the second shop, still 0.2.31, is served this build too, is told it takes no version, sends none, and keeps taking orders", async () => {
        const apps = ok(await staff.get<{ apps: { key: string; version: string; connectionName?: string | null }[] }>("/api/v1/apps")).apps.filter((a) => a.key === "ecommerce-shop");
        expect(apps.map((a) => `${String(a.connectionName)} ${a.version}`).sort()).toEqual([`${engine === "sqlite" ? "nordlicht" : "northwind"} ${JSON.parse(MANIFEST_TEXT).version}`, "partner 0.2.31"].sort());
        const { order, served, sent, payUrl } = await other.shopperOrder("Paul Partner", "paul.p@nordlicht-kunden.dev");
        expect(served.legal).toBeUndefined();
        expect(sent).not.toHaveProperty("legal_version");
        expect(order["number"]).toBeTruthy();
        await other.pay(payUrl!, order);
        // Its Studio row says the install reads no texts from Adminium yet: update it too, back to back.
        const legal = ok(await staff.get<{ data: { reads: boolean } }>(`/api/v1/legal/apps/ecommerce-shop${other.selector}`)).data;
        expect(legal.reads).toBe(false);
      }, 420_000);
    });
  });
});
