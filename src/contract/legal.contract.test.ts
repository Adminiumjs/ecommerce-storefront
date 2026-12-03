/**
 * THE SHOP'S LEGAL DUTIES ON A BUILT ADMINIUM (plan 83, OS-L).
 *
 * On each engine: the app installed as an operator installs it, its settings
 * written as the desk writes them, then:
 *
 *   - the EU switch: `eu_on` worked out by Adminium from the owner's yes or
 *     no (and, once the settings keep the shop's country, from that);
 *   - "Cancel a contract" through the shop's own key, as a guest, behind the
 *     human check: stored as typed, `received_at` stamped by the server, the
 *     reference and the time read back and nothing about any order; the same
 *     answer for an order number that exists and one that does not; the
 *     receipt e-mail to the typed address, in the typed language; legal-kit's
 *     caps (two a day per address, three an hour per visitor) refusing the
 *     next (409 `PUBLIC_LIMIT_REACHED`);
 *   - the desk's link and check: `checked_at` and `checked_by` stamped by the
 *     server, the order row untouched;
 *   - the shop's texts published in Studio › Legal texts (Adminium 0.3.86), as
 *     the owner publishes them: an order e-mail carrying the terms of the
 *     version the order was placed under, and while EU was on then its
 *     withdrawal information and the model form naming the shop's business;
 *     with EU off, the terms alone.
 *
 * It runs with `CONTRACT=1` where a built Adminium is, and says why it skipped
 * otherwise. Its ports start at `CONTRACT_PORT_BASE` (5460), three an engine.
 * Product research, not legal advice.
 */
import { rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { createPublicClient, newClientKey, PublicApiError, type PublicClient } from "@adminiumjs/public-client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { appBundle, boot, Caller, ENGINES, missing, ok, PORTS_PER_ENGINE, until, type Engine, type Server } from "./harness.ts";
import { plain, sinkMail, type Mail } from "./mail.ts";
import { MANIFEST_TEXT } from "./release.ts";

const why = missing();
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the legal contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5460);
const DB = `p83_legal`;
const ADMIN = { email: process.env["E2E_ADMIN_EMAIL"] ?? "e2e@adminium.local", password: process.env["E2E_ADMIN_PASSWORD"] ?? "adminium-e2e-password" };
/** Tuesday 18 August 2026, 11:40 in Portland. */
const CLOCK = Date.parse("2026-08-18T18:40:00Z");
const SHOP_EMAIL = "desk@northline-mail.dev";
const TERMS = "Our terms of sale, as the shop wrote them.";
const WITHDRAWAL = "How to withdraw, in the shop's own words.";

type Row = Record<string, unknown>;

describe.skipIf(why !== null)(`the shop's legal duties on a built Adminium${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let server: Server;
      let staff: Caller;
      let connectionId = "";
      let withdrawRef = "";
      let guest: PublicClient;
      const ids: Record<string, Row> = {};
      const table = (ref: string) => `ecommerce_shop_${ref}`;
      const create = async (ref: string, values: Row): Promise<Row> => {
        const reply = await staff.post<{ data: Row }>(`/api/v1/data/${connectionId}/${table(ref)}`, { values });
        if (reply.status !== 201 && reply.status !== 200) throw new Error(`create ${ref}: ${reply.status} ${JSON.stringify(reply.body).slice(0, 800)}`);
        return (reply.body as { data: Row }).data;
      };
      const change = async (ref: string, id: unknown, values: Row): Promise<Row> => ok(await staff.patch<{ data: Row }>(`/api/v1/data/${connectionId}/${table(ref)}/${String(id)}`, { values })).data;
      const row = async (ref: string, id: unknown): Promise<Row> => ok(await staff.get<{ data: Row }>(`/api/v1/data/${connectionId}/${table(ref)}/${String(id)}`)).data;
      const messages = async (): Promise<Row[]> => ok(await staff.get<{ data: Row[] }>(`/api/v1/data/${connectionId}/${table("messages")}?limit=200`)).data;
      const isOn = (v: unknown) => v === 1 || v === "1" || v === true;

      async function sent(kind: string, column: string, id: unknown): Promise<Row> {
        const done = await until(async () => {
          const mine = (await messages()).filter((m) => m["kind"] === kind && String(m[column]) === String(id));
          return mine.some((m) => m["status"] !== "queued") ? mine : undefined;
        }, `the ${kind} e-mail to leave the outbox`, 120_000);
        expect(done.length, `${kind}: ${JSON.stringify(done)}`).toBe(1);
        expect({ kind, status: done[0]!["status"], error: done[0]!["error"] ?? null }).toEqual({ kind, status: "sent", error: null });
        return done[0]!;
      }
      async function inSink(to: string, has: string): Promise<Mail> {
        return until(async () => (await sinkMail(server.sink)).find((m) => m.to.includes(to) && plain(m.html).includes(has)), `a mail to ${to} saying ${has}`, 60_000);
      }

      beforeAll(async () => {
        server = await boot(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, CLOCK, { database: `${DB}_${engine}` });
        staff = new Caller(server.base, { origin: server.base });
        await staff.signIn(ADMIN.email, ADMIN.password);
        if (engine === "sqlite") {
          const file = join(tmpdir(), `${DB}-${engine}-${String(PORT_BASE)}.db`);
          rmSync(file, { force: true });
          writeFileSync(file, "");
          connectionId = ok(await staff.post<{ id: string }>("/api/v1/connections", { name: "northline", engine: "sqlite", dsn: `sqlite:${file}` }), 201).id;
        } else {
          connectionId = ok(await staff.get<{ connections: { id: string; name: string }[] }>("/api/v1/connections")).connections.find((c) => c.name === "northwind")!.id;
        }
        const app = appBundle({ manifest: MANIFEST_TEXT });
        const staged = await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer);
        if (![200, 201].includes(staged.status)) throw new Error(`upload: ${JSON.stringify(staged.body).slice(0, 1500)}`);
        const body = { key: app.key, version: app.version, connectionId };
        const plan = ok(await staff.post<{ plan: { checksum: string; installable: boolean } }>("/api/v1/apps/plan", body)).plan;
        if (!plan.installable) throw new Error(`not installable: ${JSON.stringify(plan).slice(0, 3000)}`);
        const installed = ok(await staff.post<{ rules: { skipped: unknown[] } }>("/api/v1/apps/install", { ...body, planChecksum: plan.checksum, shippingUnticked: [], addOns: [] }));
        if (installed.rules.skipped.length > 0) throw new Error(`the install skipped rules: ${JSON.stringify(installed.rules.skipped).slice(0, 3000)}`);
        ok(await staff.patch(`/api/v1/connections/${connectionId}`, { timezone: "America/Los_Angeles", currency: "USD" }));
        ok(await staff.put("/api/v1/public-api", { enabled: true }));
        ok(await staff.put("/api/v1/settings/email", { publicOrigin: server.base }));

        ids["settings"] = await create("settings", {
          shop_name: "Northline",
          email: SHOP_EMAIL,
          address_line1: "1400 NW Kearney St, Suite 210",
          city: "Portland",
          state_code: "OR",
          zip: "97209",
          transfer_name: "Northline Outdoor LLC",
          transfer_bank: "Sample Savings Bank",
          transfer_routing: "012345678",
          transfer_account: "000123456789",
          terms: TERMS,
          legal_notice: "Northline Outdoor LLC, Portland",
        });
        // The owner's texts, published in Studio › Legal texts as version 1: what every order placed from now names.
        for (const [kind, body] of Object.entries({ legal_notice: "Northline Outdoor LLC, Portland", privacy: "We keep what we need to send your order.", terms: TERMS, withdrawal_info: WITHDRAWAL })) {
          ok(await staff.put(`/api/v1/legal/apps/ecommerce-shop/drafts/${kind}?connectionId=${connectionId}`, { body }));
        }
        expect(ok(await staff.post<{ data: { number: number } }>(`/api/v1/legal/apps/ecommerce-shop/publish?connectionId=${connectionId}`, { expect: 1 })).data.number).toBe(1);
        const cat = await create("categories", { name: "Clothing", slug: "clothing", icon: "shirt" });
        const shell = await create("products", { name: "Basalt Rain Shell", slug: "basalt-shell", category_id: cat["id"], price: 189, blurb: "Three layers.", specs: [] });
        await change("products", shell["id"], { status: "active" });
        const ember = await create("option_values", { product_id: shell["id"], kind: "colour", code: "ember", label: "Ember" });
        const m = await create("option_values", { product_id: shell["id"], kind: "size", code: "m", label: "M" });
        ids["variant"] = await create("variants", { product_id: shell["id"], colour_id: ember["id"], size_id: m["id"], sku: "NL-BSH-EMB-M", weight_g: 380 });
        const zone = await create("zones", { code: "contiguous", label: "Contiguous US" });
        ids["region"] = await create("regions", { code: "WA", name: "Washington", zone_id: zone["id"], tax_rate: 6.5 });
        const standard = await create("shipping_services", { code: "standard", label: "Standard", transit_min: 3, transit_max: 5 });
        ids["offer"] = await create("shipping_offers", { service_id: standard["id"], zone_id: zone["id"], price: 7, free_from: 100 });

        const served = ok(await new Caller(server.base).get<{ publishableKey: string }>("/apps/ecommerce-shop/customer/surface-config.json"));
        const config = ok(await new Caller(server.base, { origin: server.base, authorization: `Bearer ${served.publishableKey}` }).get<{ data?: { refs?: Row }; refs?: Row }>("/api/v1/public/config"));
        const refs = Object.keys(config.data?.refs ?? config.refs ?? {});
        withdrawRef = refs.find((r) => r.startsWith("ecommerce_shop_withdrawals"))!;
        expect(withdrawRef).toBe("ecommerce_shop_withdrawals");
        guest = createPublicClient({ baseUrl: server.base, publishableKey: served.publishableKey, humanCheck: true, fetch: (input, init) => fetch(input, { ...init, headers: { ...Object.fromEntries(new Headers(init?.headers)), origin: server.base } }) })!;
      }, 360_000);

      afterAll(async () => {
        await server?.stop();
      });

      describe("the EU switch", () => {
        it("is off for a shop that never said, on once the owner says yes, and the shop reads it", async () => {
          expect(isOn((await row("settings", ids["settings"]!["id"]))["eu_on"])).toBe(false);
          await change("settings", ids["settings"]!["id"], { sells_eu: true, withdrawal_info: WITHDRAWAL });
          expect(isOn((await row("settings", ids["settings"]!["id"]))["eu_on"])).toBe(true);
          const page = await guest.list<Row>("ecommerce_shop_settings", { limit: 1 });
          expect(isOn(page.data[0]!["eu_on"])).toBe(true);
          expect(page.data[0]!["legal_notice"]).toBe("Northline Outdoor LLC, Portland");
          expect(page.data[0]!["withdrawal_info"]).toBe(WITHDRAWAL);
          expect(page.data[0]!["sells_eu"]).toBeUndefined();
        });
      });

      describe("'Cancel a contract', as a guest", () => {
        let first: Row;

        it("stores what was typed, as typed, and answers only the reference and the time the server stamped", async () => {
          first = await guest.create<Row>(withdrawRef, { name: "Marcus Hale", order_ref: " nl-1001 ", scope: "some", which: "the rain shell", email: "marcus.h@northline-shoppers.dev", language: "de-DE", client_key: newClientKey() });
          expect(Object.keys(first).sort()).toEqual(["id", "number", "received_at", "scope"]);
          expect(first["number"]).toBe("WD-1001");
          const at = Date.parse(String(first["received_at"]).replace(" ", "T") + (/[zZ]|[+-]\d\d:?\d\d$/.test(String(first["received_at"])) ? "" : "Z"));
          expect(Math.abs(at - CLOCK)).toBeLessThan(6 * 3_600_000);
          const stored = await row("withdrawals", first["id"]);
          expect(stored).toMatchObject({ name: "Marcus Hale", scope: "some", which: "the rain shell", email: "marcus.h@northline-shoppers.dev", language: "de-DE", order_id: null });
          expect(String(stored["order_ref"]).trim()).toBe("nl-1001");
        });

        it("sends the receipt at once to the typed address, in the typed language, repeating what was sent", async () => {
          const message = await sent("withdrawal-receipt", "withdrawal_id", first["id"]);
          expect([message["to_address"], message["language"]]).toEqual(["marcus.h@northline-shoppers.dev", "de-DE"]);
          const mail = await inSink("marcus.h@northline-shoppers.dev", "Ihr Widerruf ist bei uns eingegangen");
          const words = plain(mail.html);
          expect(words).toContain("WD-1001");
          expect(words).toContain("nl-1001");
          expect(words).toContain("the rain shell");
          expect(words).toContain("Marcus Hale");
        });

        it("answers an order number that exists exactly as one that does not: nothing is looked up", async () => {
          const order = await create("orders", { status: "awaiting_transfer", pay_method: "transfer", name: "Priya Raman", email: "priya.r@northline-shoppers.dev", language: "en-US", ship_name: "Priya Raman", address_line1: "500 Pine St", city: "Seattle", zip: "98101", region_id: ids["region"]!["id"], offer_id: ids["offer"]!["id"] });
          await create("order_lines", { order_id: order["id"], variant_id: ids["variant"]!["id"], qty: 1 });
          ids["order"] = await row("orders", order["id"]);
          const real = await guest.create<Row>(withdrawRef, { name: "Priya Raman", order_ref: String(ids["order"]!["number"]), scope: "all", email: "priya.r@northline-shoppers.dev", language: "en-US", client_key: newClientKey() });
          const made = await guest.create<Row>(withdrawRef, { name: "Priya Raman", order_ref: "NL-9999", scope: "all", email: "priya.r@northline-shoppers.dev", language: "en-US", client_key: newClientKey() });
          expect(Object.keys(real).sort()).toEqual(Object.keys(made).sort());
          expect([real["scope"], made["scope"]]).toEqual(["all", "all"]);
          expect((await row("withdrawals", real["id"]))["order_id"]).toBeNull();
          await sent("withdrawal-receipt", "withdrawal_id", made["id"]);
        });

        it("caps one address, and one visitor: a third try from Priya's address is refused by the cap", async () => {
          const again = () => guest.create<Row>(withdrawRef, { name: "Priya Raman", order_ref: "NL-1", scope: "all", email: "priya.r@northline-shoppers.dev", language: "en-US", client_key: newClientKey() });
          // Two from her address above (legal-kit's cap: two a day), and three from this visitor this hour.
          let refused: unknown = null;
          try {
            await again();
          } catch (error) {
            refused = error;
          }
          expect(refused).toBeInstanceOf(PublicApiError);
          // The cap's own refusal (the shop says "Too many tries" for it, CD11).
          expect([(refused as PublicApiError).status, (refused as PublicApiError).code]).toEqual([409, "PUBLIC_LIMIT_REACHED"]);
        });

        it("the desk links it to an order and checks it: the server stamps when and who; the order row is untouched", async () => {
          const before = await row("orders", ids["order"]!["id"]);
          const linked = await change("withdrawals", first["id"], { order_id: ids["order"]!["id"] });
          expect(linked["checked_at"] ?? null).toBeNull();
          const checked = await change("withdrawals", first["id"], { checked: true });
          expect(checked["checked_at"]).toBeTruthy();
          expect(String(checked["checked_by"] ?? "")).not.toBe("");
          const after = await row("orders", ids["order"]!["id"]);
          expect(after["status"]).toBe(before["status"]);
          expect(after["cancelled_at"] ?? null).toBe(before["cancelled_at"] ?? null);
        });
      });

      describe("the desk's moves on an order that keeps its terms version (Adminium 0.3.87)", () => {
        let order: Row;

        it("packs a paid order and takes the packing back (packed → paid): the version stays as it was", async () => {
          const made = await create("orders", { status: "awaiting_transfer", pay_method: "transfer", name: "Ines Moved", email: "ines.m@northline-shoppers.dev", language: "en-US", ship_name: "Ines Moved", address_line1: "500 Pine St", city: "Seattle", zip: "98101", region_id: ids["region"]!["id"], offer_id: ids["offer"]!["id"] });
          await create("order_lines", { order_id: made["id"], variant_id: ids["variant"]!["id"], qty: 1 });
          order = await row("orders", made["id"]);
          const version = order["legal_version"];
          expect(version).toBeTruthy();
          await create("payments", { order_id: order["id"], method: "transfer", amount: order["total"], paid_at: new Date(CLOCK + 60_000).toISOString() });
          // As the desk moves it: the state it read, sent beside the new one.
          const move = (from: string, to: string) => staff.patch<{ data: Row }>(`/api/v1/data/${connectionId}/${table("orders")}/${String(order["id"])}`, { values: { status: to }, from });
          for (const [from, to] of [["awaiting_transfer", "paid"], ["paid", "packed"], ["packed", "paid"]] as const) {
            const reply = await move(from, to);
            expect(reply.status, `${from} → ${to}: ${JSON.stringify(reply.body).slice(0, 600)}`).toBe(200);
          }
          const after = await row("orders", order["id"]);
          expect([after["status"], after["legal_version"]]).toEqual(["paid", version]);
        });

        it("refuses a move made against the row as it was before someone else moved it", async () => {
          // Someone packed it meanwhile; a desk still showing it paid asks for paid → handed.
          ok(await staff.patch(`/api/v1/data/${connectionId}/${table("orders")}/${String(order["id"])}`, { values: { status: "packed" }, from: "paid" }));
          const stale = await staff.patch(`/api/v1/data/${connectionId}/${table("orders")}/${String(order["id"])}`, { values: { status: "paid" }, from: "paid" });
          expect(stale.status, JSON.stringify(stale.body).slice(0, 600)).toBeGreaterThanOrEqual(400);
          expect((await row("orders", order["id"]))["status"]).toBe("packed");
        });
      });

      describe("the order e-mails", () => {
        it("EU on: the order-transfer e-mail carries the terms, the withdrawal information and the model form", async () => {
          await sent("order-transfer", "order_id", ids["order"]!["id"]);
          const mail = await inSink("priya.r@northline-shoppers.dev", "Here's how to pay.");
          const words = plain(mail.html);
          // The terms and withdrawal information of version 1, the one the order was placed under.
          expect((await row("orders", ids["order"]!["id"]))["legal_version"]).toBeTruthy();
          expect(words).toContain("Terms and conditions");
          expect(words).toContain(TERMS);
          expect(words).toContain("Your right to withdraw");
          expect(words).toContain(WITHDRAWAL);
          expect(words).toContain("Model withdrawal form");
          // The business Adminium keeps for this install: the shop's own settings, its address a line a column.
          expect(words).toMatch(/To Northline, 1400 NW Kearney St, Suite 210\s+97209 Portland, desk@northline-mail\.dev:/);
          expect(words).toContain("This e-mail confirms the contract. Keep it");
        });

        it("EU off: the terms still; no withdrawal parts", async () => {
          await change("settings", ids["settings"]!["id"], { sells_eu: false });
          expect(isOn((await row("settings", ids["settings"]!["id"]))["eu_on"])).toBe(false);
          const order = await create("orders", { status: "awaiting_transfer", pay_method: "transfer", name: "Owen Price", email: "owen.p@northline-shoppers.dev", language: "en-US", ship_name: "Owen Price", address_line1: "500 Pine St", city: "Seattle", zip: "98101", region_id: ids["region"]!["id"], offer_id: ids["offer"]!["id"] });
          await create("order_lines", { order_id: order["id"], variant_id: ids["variant"]!["id"], qty: 1 });
          await sent("order-transfer", "order_id", order["id"]);
          const mail = await inSink("owen.p@northline-shoppers.dev", "Here's how to pay.");
          const words = plain(mail.html);
          expect(words).toContain(TERMS);
          expect(words).not.toContain("Model withdrawal form");
          expect(words).not.toContain(WITHDRAWAL);
          expect(words).not.toContain("Keep it");
        });
      });
    });
  });
});
