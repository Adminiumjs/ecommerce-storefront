/**
 * SELLING IN PERSON, AGAINST A BUILT ADMINIUM.
 *
 * Northline installed with its add-ons and sample, as in the desk's own
 * contract, and two staff sessions: an owner's, and a manager's (the app's
 * desk-only role, and no other).
 *
 *   - the manager is a screens-only person: the dashboard answers them
 *     APP_SCREENS_ONLY and where their screens are, and the desk reads them
 *     the owner's rows, money and e-mail addresses included;
 *   - a sale at the counter, taken now: priced by a dry run, saved with its
 *     lines and the cash in one write, paid, handed over; no e-mail needed,
 *     none sent to the shop;
 *   - one collected later: paid, then handed over from the order;
 *   - one sent by parcel: priced with its shipping, paid, packed like any other;
 *   - a sale is refused when it no longer comes to the total the screen showed.
 *
 * It runs with `CONTRACT=1` where a built Adminium and a built add-ons
 * checkout are, and says why it skipped otherwise.
 */
import { randomBytes } from "node:crypto";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { AdminiumDesk } from "../desk/adminiumDesk.ts";
import type { CounterSale, DeskData } from "../desk/door.ts";
import { createSessionTransport, loadStaffConfig } from "@adminiumjs/app-kit/staff";

import { onStaffDocument } from "../desk/transport/staffConnection.ts";
import type { Row } from "../desk/wire.ts";
import { addOnBundle, addSample, ADD_ONS_REPO, ADMINIUM_REPO, appBundle, boot, Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, until, type Engine, type Server } from "./harness.ts";
import { MANIFEST_TEXT } from "./release.ts";

const NEEDED = ["inventory", "offers", "invoices", "forms"] as const;
const why = missing() ?? NEEDED.map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? null;
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the counter contract must run here, and cannot: ${why}`);
const ADD_ONS: string[] = [...NEEDED];
/**
 * An Adminium that reads a refused price check's order inside its own save. Before it (0.3.85 and 0.3.86-rc.0), such
 * a save never answered on SQLite and every request after it waited, so that test runs there only on a fixed one.
 */
const PRICE_CHECK_ANSWERS = (() => {
  try {
    return readFileSync(join(ADMINIUM_REPO, "apps", "server", "src", "routes", "data", "index.ts"), "utf8").includes("tree?: readonly TreeWritten[], db: Kysely<SourceDatabase> = ctx.db");
  } catch {
    return false;
  }
})();
/** Offers with gift cards printed in batches: the gift card tests need it, and skip on an older Offers. */
const BATCHES = (() => {
  try {
    return readFileSync(join(ADD_ONS_REPO, "packages", "offers", "manifest.json"), "utf8").includes('"card_batches"');
  } catch {
    return false;
  }
})();
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5200) + 60;
const ADMIN = { email: process.env["E2E_ADMIN_EMAIL"] ?? "e2e@adminium.local", password: process.env["E2E_ADMIN_PASSWORD"] ?? "adminium-e2e-password" };
/** Tuesday 18 August 2026, 11:40 in Portland: the sample's own clock. */
const CLOCK = Date.parse("2026-08-18T18:40:00Z");

function manifestWithSample(): string {
  const manifest = JSON.parse(MANIFEST_TEXT) as Record<string, unknown>;
  manifest["sampleData"] ??= { file: "seeds/ecommerce-shop.sample.json", addOns: { inventory: { file: "seeds/ecommerce-shop.inventory.sample.json" } } };
  return `${JSON.stringify(manifest, null, 2)}\n`;
}

describe.skipIf(why !== null)(`selling in person on a built Adminium${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let server: Server;
      let admin: Caller;
      let connectionId = "";
      const callers: Record<"owner" | "manager", Caller> = {} as Record<"owner" | "manager", Caller>;
      const doors: Record<"owner" | "manager", AdminiumDesk> = {} as Record<"owner" | "manager", AdminiumDesk>;
      const orderOf = (data: DeskData, number: string): Row => {
        const found = data.orders.find((o) => o["number"] === number);
        if (found === undefined) throw new Error(`no order ${number} among ${String(data.orders.length)}`);
        return found;
      };

      /** The desk's door, booted as the staff build boots it, on a person's own session. */
      const doorFor = async (caller: Caller): Promise<AdminiumDesk> => {
        const cfg = await loadStaffConfig({ hosted: true, base: "/apps/ecommerce-shop/staff/", pathname: null, fetch: caller.fetchAs(), onDocument: onStaffDocument });
        if (cfg === null) throw new Error("no staff config");
        const transport = createSessionTransport({
          tableOfRef: cfg.tables,
          connectionId: cfg.connectionId ?? undefined,
          installId: cfg.installId,
          staff: { csrfToken: cfg.csrfToken, timezone: cfg.timezone, timezoneSource: cfg.timezoneSource, serverTimezone: cfg.serverTimezone, currency: cfg.currency },
          fetchImpl: caller.fetchAs(),
        });
        return new AdminiumDesk(transport, cfg, { fetchImpl: caller.fetchAs(), origin: server.base });
      };

      /** Someone holding one of the app's roles and no other, signed in to the desk. */
      const personWith = async (slug: "owner" | "manager", name: string): Promise<Caller> => {
        const roles = ok(await admin.get<{ roles: { id: string; name: string; slug?: string }[] }>("/api/v1/roles")).roles;
        const role = roles.find((r) => r.slug === `ecommerce-shop-${slug}`);
        if (role === undefined) throw new Error(`no ${slug} role among ${roles.map((r) => r.slug ?? r.name).join(", ")}`);
        const email = `${slug}.counter.${engine}@northline-staff.dev`;
        const invited = ok(await admin.post<{ invite: { token: string } }>("/api/v1/users", { email, name, roleIds: [role.id] }), 201);
        const password = `${randomBytes(18).toString("base64url")}Aa1!`;
        ok(await new Caller(server.base).post("/api/v1/auth/password/reset", { token: invited.invite.token, newPassword: password }));
        const caller = new Caller(server.base);
        await caller.signInToScreens(email, password);
        return caller;
      };

      beforeAll(async () => {
        server = await boot(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, CLOCK, { database: `p77_counter_${engine}` });
        admin = new Caller(server.base, { origin: server.base });
        await admin.signIn(ADMIN.email, ADMIN.password);
        if (engine === "sqlite") {
          const file = join(tmpdir(), `p77-counter-${engine}-${String(PORT_BASE)}.db`);
          rmSync(file, { force: true });
          writeFileSync(file, "");
          connectionId = ok(await admin.post<{ id: string }>("/api/v1/connections", { name: "northline", engine: "sqlite", dsn: `sqlite:${file}` }), 201).id;
        } else {
          connectionId = ok(await admin.get<{ connections: { id: string; name: string }[] }>("/api/v1/connections")).connections.find((c) => c.name === "northwind")!.id;
        }
        const addOns = ADD_ONS.map((key) => addOnBundle(key));
        for (const addOn of addOns) {
          const staged = await admin.post(`/api/v1/add-ons/upload?expectedSha512=${encodeURIComponent(addOn.integrity)}`, addOn.buffer);
          if (![200, 201].includes(staged.status)) throw new Error(`${addOn.key} upload: ${JSON.stringify(staged.body).slice(0, 600)}`);
        }
        const app = appBundle({ manifest: manifestWithSample() });
        const staged = await admin.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer);
        if (![200, 201].includes(staged.status)) throw new Error(`upload: ${JSON.stringify(staged.body).slice(0, 1500)}`);
        const body = { key: app.key, version: app.version, connectionId };
        const plan = ok(await admin.post<{ plan: { checksum: string; installable: boolean } }>("/api/v1/apps/plan", { ...body, addOns: addOns.map((a) => a.key) })).plan;
        if (!plan.installable) throw new Error(`not installable: ${JSON.stringify(plan).slice(0, 3000)}`);
        ok(await admin.post("/api/v1/apps/install", { ...body, planChecksum: plan.checksum, shippingUnticked: [], addOns: addOns.map((a) => ({ key: a.key, version: a.version })) }));
        ok(await admin.patch(`/api/v1/connections/${connectionId}`, { timezone: "America/Los_Angeles", currency: "USD" }));
        await server.setClock(CLOCK, true);
        await addSample(admin);
        await server.setClock(CLOCK);
        callers.owner = await personWith("owner", "Robin Ash");
        callers.manager = await personWith("manager", "Jo Fenn");
        doors.owner = await doorFor(callers.owner);
        doors.manager = await doorFor(callers.manager);
      }, 600_000);

      afterAll(async () => {
        await server?.stop();
      });

      const table = (ref: string) => `ecommerce_shop_${ref}`;
      let lastRead: DeskData;
      const sale = (data: DeskData, more: Partial<CounterSale>): CounterSale => {
        const variant = data.variants.find((v) => v["sku"] === "NL-BEA-SLA")!;
        return { lines: [{ variantId: variant.id, qty: 2, lettering: null }], name: "Walk-in customer", email: null, phone: null, language: "en-US", delivery: "now", ship: null, note: null, toldReviews: false, customerId: null, key: `counter-${engine}-${randomBytes(6).toString("hex")}`, ...more };
      };
      const messagesFor = async (orderId: unknown): Promise<Row[]> =>
        ok(await admin.get<{ data: Row[] }>(`/api/v1/data/${connectionId}/${table("messages")}?limit=200`)).data.filter((m) => String(m["order_id"]) === String(orderId));

      it("keeps the manager to the desk: the dashboard sends them to it, and the desk reads them the owner's rows", async () => {
        const answer = await callers.manager.get("/api/v1/bootstrap");
        expect([answer.status, answer.code]).toEqual([403, "APP_SCREENS_ONLY"]);
        expect(String(answer.details["openUrl"])).toContain("/apps/ecommerce-shop/staff/");
        const who = doors.manager.who();
        expect(who.roles).toEqual(["manager"]);
        const data = await doors.manager.load();
        const order = orderOf(data, "NL-1065");
        expect([order["email"], Number(order["total"]) > 0]).toEqual(["marcus.h@example.com", true]);
        expect(data.customers.length).toBeGreaterThan(0);
        // Their own language and look, kept in their account.
        await doors.manager.savePrefs({ locale: "de-DE", theme: "dark" });
        const cfg = await loadStaffConfig({ hosted: true, base: "/apps/ecommerce-shop/staff/", pathname: null, fetch: callers.manager.fetchAs(), onDocument: onStaffDocument });
        expect(cfg?.locale).toBe("de-DE");
      });

      it("sells for cash at the counter, handed over at once, with no e-mail and none to the shop", async () => {
        const data = await doors.manager.load();
        const asked = sale(data, {});
        const quote = await doors.manager.quoteSale(asked);
        expect(Number(quote.total)).toBeGreaterThan(0);
        expect(Number(quote.shipping)).toBe(0);
        const order = await doors.manager.sell(asked, quote.total);
        const after = orderOf(await doors.manager.load(), String(order["number"]));
        expect([after["status"], after["counter"], after["pay_method"], after["pickup"], Number(after["due"] ?? 0), Number(after["total"])]).toEqual(["handed", true, "cash", true, 0, Number(quote.total)]);
        expect(after["handed_by"]).toBe("Jo Fenn");
        const payments = (await doors.manager.load()).payments.filter((p) => String(p["order_id"]) === String(after.id));
        expect(payments.map((p) => [p["method"], Number(p["amount"])])).toEqual([["cash", Number(quote.total)]]);
        expect((await messagesFor(after.id)).map((m) => m["kind"])).not.toContain("staff-new-order");
        // Sent again after a reply that never came, it makes no second order.
        const again = await doors.manager.sell(asked, quote.total).catch((e: unknown) => e);
        const orders = (await doors.manager.load()).orders.filter((o) => o["client_key"] === asked.key || String(o.id) === String(after.id));
        expect(orders.length, String(again)).toBe(1);
      });

      it("asks a counter sale for a review only once the buyer was told, a day after it is handed over (plan 91)", async () => {
        const first = await doors.owner.load();
        // Every install starts asking nobody (the settings row is the owner's own): the owner turns it on.
        expect(first.settings?.["reviews_on"]).toBe(false);
        await doors.owner.saveSettings(first.settings!, { reviews_on: true });
        // A review link goes only to a customer's own address: Mia is one of the shop's customers, Leo is not.
        const mia = ok(await admin.post<{ data: Row }>(`/api/v1/data/${connectionId}/${table("customers")}`, { values: { name: "Mia Chen", email: `mia.${engine}@northline-shoppers.dev`, language: "en-US" } }), 201).data;
        const data = await doors.owner.load();
        const told = sale(data, { name: "Mia Chen", email: `mia.${engine}@northline-shoppers.dev`, toldReviews: true, customerId: mia.id as CounterSale["customerId"] });
        const untold = sale(data, { name: "Leo Hart", email: `leo.${engine}@northline-shoppers.dev` });
        const toldOrder = await doors.owner.sell(told, (await doors.owner.quoteSale(told)).total);
        const untoldOrder = await doors.owner.sell(untold, (await doors.owner.quoteSale(untold)).total);
        const after = await doors.owner.load();
        const asked = orderOf(after, String(toldOrder["number"]));
        const notAsked = orderOf(after, String(untoldOrder["number"]));
        expect([asked["channel"], asked["told_reviews"], String(asked["customer_id"]), Number(asked["review_ask"]), asked["line_id"] === null]).toEqual(["desk", true, String(mia.id), 1, false]);
        expect([notAsked["channel"], notAsked["told_reviews"], Number(notAsked["review_ask"])]).toEqual(["desk", false, 0]);
        const mails = await until(async () => {
          const found = (await messagesFor(asked.id)).filter((m) => String(m["kind"]).startsWith("review-"));
          return found.length === 2 ? found : undefined;
        }, "the review request and its reminder queued", 60_000);
        // 10:00 in Portland (UTC-7 in August) the day after it was handed over, and four days after that.
        const handedDay = new Date(Date.parse(String(asked["handed_at"])) - 7 * 3_600_000).toISOString().slice(0, 10);
        const at = (days: number) => Date.parse(`${handedDay}T17:00:00Z`) + days * 86_400_000;
        expect(mails.map((m) => [m["kind"], Date.parse(String(m["due"])), String(m["line_id"])]).sort()).toEqual(
          [
            ["review-reminder", at(5), String(asked["line_id"])],
            ["review-request", at(1), String(asked["line_id"])],
          ].sort(),
        );
        expect((await messagesFor(notAsked.id)).filter((m) => String(m["kind"]).startsWith("review-"))).toEqual([]);
      }, 180_000);

      it("sells at the counter with Offers switched off", async () => {
        const switched = (enabled: boolean) => admin.patch("/api/v1/add-ons/offers", { attachedTo: "ecommerce-shop", enabled });
        ok(await switched(false));
        try {
          const asked = sale(await doors.manager.load(), {});
          const order = await doors.manager.sell(asked, (await doors.manager.quoteSale(asked)).total);
          expect(order["status"]).toBe("handed");
        } finally {
          ok(await switched(true));
        }
      }, 180_000);

      it("sells one to collect later: paid, then handed over from the order", async () => {
        const data = await doors.owner.load();
        const asked = sale(data, { delivery: "later", name: "Lena Park", phone: "+1 503 555 0101" });
        const quote = await doors.owner.quoteSale(asked);
        const order = await doors.owner.sell(asked, quote.total);
        expect(order["status"]).toBe("paid");
        const paid = orderOf(await doors.owner.load(), String(order["number"]));
        await doors.owner.moveOrder(paid, "handed");
        expect(orderOf(await doors.owner.load(), String(order["number"]))["status"]).toBe("handed");
      });

      it("sells one to send by parcel, priced with its shipping", async () => {
        const data = await doors.owner.load();
        const region = data.regions.find((r) => r["code"] === "OR")!;
        const offer = data.offers.find((o) => String(o["zone_id"]) === String(region["zone_id"]) && o["pickup"] !== true && o["active"] !== false)!;
        const asked = sale(data, {
          delivery: "ship",
          name: "Ana Ruiz",
          email: "ana.r@example.com",
          ship: { ship_name: "Ana Ruiz", address_line1: "12 Fir Lane", address_line2: null, zip: "97201", city: "Portland", region_id: region.id, offer_id: offer.id },
        });
        const quote = await doors.owner.quoteSale(asked);
        const order = await doors.owner.sell(asked, quote.total);
        lastRead = await doors.owner.load();
        const after = orderOf(lastRead, String(order["number"]));
        expect([after["status"], after["pickup"], Number(after["total"])]).toEqual(["paid", false, Number(quote.total)]);
        // A parcel is packed and shipped as any other order; it is never handed over.
        const handed = await doors.owner.moveOrder(after, "handed").catch((e: unknown) => e);
        expect(handed instanceof Error).toBe(true);
      });

      it.skipIf(engine === "sqlite" && !PRICE_CHECK_ANSWERS)("refuses a sale that no longer comes to the total the screen showed", async () => {
        // The rows the last test read: a burst of reads would only wait out Adminium's rate limit.
        const asked = sale(lastRead, {});
        const quote = await doors.owner.quoteSale(asked);
        const before = (await doors.owner.load()).orders.length;
        const refused = await doors.owner.sell(asked, (Number(quote.total) - 1).toFixed(2)).catch((e: unknown) => e);
        // Refused at once (on SQLite it used to hang the server: Adminium read the price back outside its own save),
        // and nothing kept.
        expect((refused as { code?: string }).code).toBe("PRICE_CHANGED");
        expect((await doors.owner.load()).orders.length).toBe(before);
      }, 180_000);

      it.skipIf(!BATCHES)("makes a batch of gift cards to sell one by one, prints it once, and activates a sold card by its code", async () => {
        const made = await doors.manager.makeCards({ count: 3, amount: "15.00", active: false, paidBy: null, note: "Market" });
        expect(made.print).not.toBeNull();
        const url = await doors.manager.printCards({ batchId: made.batch.id, once: made.print });
        expect(url).toMatch(/^\/api\/v1\/documents\/print-once\//);
        let cards = (await doors.manager.load()).cards!;
        const mine = cards.cards.filter((c) => String(c["batch_id"]) === String(made.batch.id));
        expect(mine.map((c) => [c["status"], Number(c["face"])])).toEqual([
          ["inactive", 15],
          ["inactive", 15],
          ["inactive", 15],
        ]);
        expect(cards.readsCodes).toBe(true);
        // The manager reads the codes, so a batch prints again.
        expect(await doors.manager.printCards({ batchId: made.batch.id, once: null })).toMatch(/print-once/);
        const code = String(mine[1]!["code"]);
        const sold = await doors.manager.activateCard(code.toLowerCase(), "cash");
        expect([sold["label"], Number(sold["amount"])]).toEqual([code.slice(-4), 15]);
        cards = (await doors.manager.load()).cards!;
        const card = cards.cards.find((c) => String(c.id) === String(mine[1]!.id))!;
        expect([card["status"], Number(card["balance"])]).toEqual(["active", 15]);
        const batch = cards.batches.find((b) => String(b.id) === String(made.batch.id))!;
        expect(Number(batch["unsold"])).toBe(2);
        // Sold once: a second scan is refused.
        const again = await doors.manager.activateCard(code, "cash").catch((e: unknown) => e);
        expect((again as { code?: string }).code).toBe("POSTING_REFUSED");
        const unknown = await doors.manager.activateCard("GC-ZZZZ-ZZZZ-ZZZZ", "cash").catch((e: unknown) => e);
        expect((unknown as { status?: number }).status).toBe(422);
      }, 180_000);

      it.skipIf(!BATCHES)("makes a batch active at once, paid in cash", async () => {
        const made = await doors.owner.makeCards({ count: 2, amount: "20.00", active: true, paidBy: "cash", note: null });
        const cards = (await doors.owner.load()).cards!;
        const mine = cards.cards.filter((c) => String(c["batch_id"]) === String(made.batch.id));
        expect(mine.map((c) => [c["status"], Number(c["balance"])])).toEqual([
          ["active", 20],
          ["active", 20],
        ]);
      }, 180_000);
    });
  });
});
