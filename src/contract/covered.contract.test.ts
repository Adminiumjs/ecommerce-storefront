/**
 * AN ORDER WITH NOTHING LEFT TO PAY, AND ONE PAID IN PART.
 *
 * On SQLite, Postgres and MySQL, Northline with its add-ons and its sample. A gift card, or a code that takes all of it
 * off, pays an order that was to be paid by bank transfer or online:
 *
 *   - all of it: the order is paid at once with nobody asking (no page open), its receipt goes out, no e-mail tells how
 *     to pay, it has its shipping dates, and no clock cancels it;
 *   - a part of it: the e-mail, its bank details and the reminder ask for the rest alone, and say what is paid; not
 *     paid in time, the card has its money back and the e-mail says so.
 *
 * It runs with `CONTRACT=1` where a built Adminium and the add-ons are, and says why it skipped otherwise. Its ports
 * start at `CONTRACT_PORT_BASE` (4960), three an engine.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, until, type Engine } from "./harness.ts";
import { ADD_ONS, ADMIN, customer, goodsOrder, inbox, num, place, PREFIX, shopOf, standUp, type Mail, type Row, type Shop, type Shopper, type Stand } from "./stand.ts";

const why = missing() ?? ADD_ONS.map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? null;
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the covered-order contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 4960);
const money = (value: unknown) => num(value).toFixed(2);
const PACK: [string, number][] = [["NL-RDG28-SLA", 1]];

describe.skipIf(why !== null)(`an order with nothing left to pay${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let stand: Stand;
      let shop: Shop;
      const orders = new Map<string, Row>();

      const get = (id: unknown) => stand.row("orders", id);
      const at = (name: string) => orders.get(name)!["id"];
      const kinds = async (id: unknown) => (await stand.rows("messages")).filter((m) => String(m["order_id"]) === String(id)).map((m) => String(m["kind"])).sort();
      const mailTo = async (who: string, subject: RegExp): Promise<Mail> =>
        until(async () => (await inbox(stand.server)).find((m) => m.to.join().includes(`${who}.${engine}@`) && subject.test(m.subject)), `${who}'s e-mail ${String(subject)}`, 90_000);
      const until$ = (id: unknown, status: string) =>
        until(async () => {
          const row = await get(id);
          return row["status"] === status ? row : undefined;
        }, `order ${String(id)} ${status}`, 90_000);
      const signedIn = async (name: string): Promise<{ tab: Shopper; who: { name: string; email: string } }> => {
        const who = { name: `${name.replace(/^./, (c) => c.toUpperCase())} Brandt`, email: `${name}.${engine}@northline-shoppers.dev` };
        await customer(stand, who.name, who.email);
        const tab = stand.shopper();
        await tab.signIn(stand.server, who.email);
        return { tab, who };
      };
      const cardWith = async (amount: string): Promise<{ id: unknown; code: string }> => {
        const schema = ok(await stand.staff.get<{ model: { tables: { id: string; name: string }[]; relations: { id: string; from: { tableId: string; columns: string[] } }[] } }>(`/api/v1/connections/${stand.connectionId}/schema`));
        const actionsTable = schema.model.tables.find((t) => t.name === "offers_card_actions")!.id;
        const actions = schema.model.relations.find((r) => r.from.tableId === actionsTable && r.from.columns.join() === "card_id")!.id;
        const made = ok(await stand.staff.post<{ data: Row }>(stand.data("offers_gift_cards"), { values: { kind: "card" }, children: { [actions]: [{ values: { action: "issue", amount, reason: "Sold at the desk", paid_by: "card" } }] } }), 201).data;
        return { id: made["id"], code: String((await stand.row("offers_gift_cards", made["id"]))["code"]) };
      };
      const balanceOf = async (id: unknown) => money((await stand.row("offers_gift_cards", id))["balance"]);
      const byTransfer = async (name: string, more: { card?: string; codes?: string[] }): Promise<{ tab: Shopper; row: Row }> => {
        const { tab, who } = await signedIn(name);
        const made = await place(tab, stand.placeRef("goods", "transfer"), goodsOrder(shop, who, "OR", "standard", PACK, more));
        expect(made.status, JSON.stringify(made.body).slice(0, 600)).toBe(201);
        orders.set(name, made.body.data);
        return { tab, row: made.body.data };
      };
      const clock = async (iso: string) => {
        await stand.server.setClock(Date.parse(iso));
        await stand.staff.signIn(ADMIN.email, ADMIN.password);
      };

      beforeAll(async () => {
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, "covered");
        shop = await shopOf(stand);
      }, 600_000);

      afterAll(async () => {
        await stand?.server.stop();
      });

      it("a gift card pays all of a bank-transfer order: paid at once, its receipt, and nobody told how to pay", async () => {
        const card = await cardWith("300.00");
        const { row } = await byTransfer("ada", { card: card.code });
        expect([money(row["total"]), money(row["due"])]).toEqual(["129.00", "0.00"]);
        // No page does a thing here: Adminium's own rule moves it.
        const paid = await until$(row["id"], "paid");
        expect([String(paid["ships_by"]).slice(0, 10), paid["arrives_to"] !== null, money(paid["paid"])]).toEqual(["2026-08-18", true, "129.00"]);
        const receipt = await mailTo("ada", /paid/i);
        expect(receipt.text).toContain("129.00");
        expect(await kinds(row["id"])).not.toContain("order-transfer");
        expect(await kinds(row["id"])).not.toContain("transfer-reminder");
        expect((await kinds(row["id"])).filter((k) => k === "order-paid")).toEqual(["order-paid"]);
        expect((await inbox(stand.server)).filter((m) => m.to.join().includes(`ada.${engine}@`) && /transfer/i.test(m.text))).toEqual([]);
        expect(await balanceOf(card.id)).toBe("171.00");
        orders.set("ada-card", card);
      }, 240_000);

      it("a code that takes all of it off, shipping free: paid at once, with the days it ships and arrives", async () => {
        const offer = await stand.create("offers_offers", { name: "ALLOFIT", public_name: { "en-US": "All of it" }, gives: "percent", value: "100", trigger: "code", applies_to: "order", starts_on: "2026-08-01", first_order_only: false, combinable: true });
        await stand.patch("offers_offers", offer["id"], { status: "active" });
        await stand.create("offers_codes", { offer_id: offer["id"], code: "ALLOFIT", active: true });
        const standard = shop.offer("standard", "OR");
        await stand.patch("shipping_offers", standard["id"], { price: "0.00" });
        const { row } = await byTransfer("dot", { codes: ["ALLOFIT"] });
        await stand.patch("shipping_offers", standard["id"], { price: standard["price"] });
        expect([money(row["total"]), money(row["due"])]).toEqual(["0.00", "0.00"]);
        const paid = await until$(row["id"], "paid");
        expect([paid["ships_by"], paid["arrives_from"], paid["arrives_to"]].map((d) => String(d).slice(0, 10))).toEqual(["2026-08-18", "2026-08-21", "2026-08-25"]);
        const receipt = await mailTo("dot", /paid/i);
        expect(receipt.text).toMatch(/Aug(ust)? 18|18 Aug|8\/18/);
        expect(await kinds(row["id"])).not.toContain("order-transfer");
      }, 240_000);

      let part: { id: unknown; code: string };
      it("a gift card pays a part: the e-mail asks for the rest alone, and says what is paid", async () => {
        part = await cardWith("50.00");
        const { row } = await byTransfer("bea", { card: part.code });
        expect([money(row["total"]), money(row["paid"]), money(row["due"])]).toEqual(["129.00", "50.00", "79.00"]);
        const asked = await mailTo("bea", /transfer/i);
        expect(asked.text).toContain("$79.00");
        expect(asked.text).toContain("$50.00");
        // The whole sum is the order's, and never what to send.
        expect(asked.text, asked.text).toMatch(/Total\W+\$129\.00/);
        expect(asked.text).toMatch(/Paid\W+\$50\.00/);
        expect(asked.text).toMatch(/To pay\W+\$79\.00/);
        expect(asked.text).toMatch(/Amount\W+\$79\.00/);
        expect(asked.text).not.toMatch(/(Send|Amount|To pay)\W+\$129\.00/);
        expect(asked.text).toMatch(/Send \$79\.00 by bank transfer/);
        const row2 = await get(row["id"]);
        expect([row2["status"], String(row2["transfer_by"]).slice(0, 10)]).toEqual(["awaiting_transfer", "2026-08-25"]);
        expect(await kinds(row["id"])).toEqual(["order-transfer", "transfer-reminder"]);
      }, 240_000);

      it("no gift card at all: the e-mail asks for the whole sum, as ever, and says nothing of a part", async () => {
        const { row } = await byTransfer("cam", {});
        const asked = await mailTo("cam", /transfer/i);
        expect(asked.text).toMatch(/Send \$129\.00 by bank transfer/);
        expect(asked.text).not.toMatch(/\bPaid\b/);
        expect((await get(row["id"]))["status"]).toBe("awaiting_transfer");
      }, 240_000);

      it("its customer cancels one paid in part: the card has its money back, and the e-mail names that sum alone", async () => {
        const card = await cardWith("40.00");
        const { tab, row } = await byTransfer("eli", { card: card.code });
        expect(await balanceOf(card.id)).toBe("0.00");
        const cancelled = await tab.patch(`${PREFIX}orders_verified`, row["id"], { status: "cancelled", cancel_reason: "customer" });
        expect(cancelled.status, JSON.stringify(cancelled.body).slice(0, 600)).toBe(200);
        expect(await balanceOf(card.id)).toBe("40.00");
        const told = await mailTo("eli", /cancelled/i);
        expect(told.text).toContain("$40.00");
        expect(told.text).not.toContain("refunding $129.00");
        expect(told.text).not.toContain("Nothing was taken");
      }, 240_000);

      it("a gift card pays all of an online order: no pay page, paid at once", async () => {
        const tab = await stand.rehearsing();
        const card = await cardWith("300.00");
        const made = await place(tab, stand.placeRef("goods", "online"), goodsOrder(shop, { name: "Fay Brandt", email: `fay.${engine}@northline-shoppers.dev` }, "OR", "standard", PACK, { card: card.code }));
        expect([made.status, made.body.payUrl ?? null, money(made.body.data["due"])]).toEqual([201, null, "0.00"]);
        orders.set("fay", made.body.data);
        await until$(made.body.data["id"], "paid");
      }, 240_000);

      it("no clock cancels one with nothing left to pay; the reminder and the cancel of one paid in part name the rest", async () => {
        await clock("2026-08-21T17:30:00Z");
        const reminder = await mailTo("bea", /reminder/i);
        expect(reminder.text).toContain("$79.00");
        expect(reminder.text).not.toContain("$129.00");
        await clock("2026-08-26T07:30:00Z");
        const over = await until$(at("bea"), "cancelled");
        expect(over["cancel_reason"]).toBe("unpaid");
        expect(await balanceOf(part.id)).toBe("50.00");
        const told = await mailTo("bea", /cancelled/i);
        expect(told.text).toContain("$50.00");
        expect(told.text).not.toContain("Nothing was taken");
        await until$(at("cam"), "cancelled");
        expect((await mailTo("cam", /cancelled/i)).text).toContain("Nothing was taken");
        for (const name of ["ada", "dot", "fay"]) expect((await get(at(name)))["status"], name).toBe("paid");
      }, 400_000);
    });
  });
});
