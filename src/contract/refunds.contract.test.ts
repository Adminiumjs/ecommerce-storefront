/**
 * MONEY GIVEN BACK, ON A BUILT ADMINIUM.
 *
 * Never more than a payment still holds, whichever way it was paid and however
 * many ask at once: Adminium's own word, not the desk's. Cash is given back in
 * cash. And with Offers & gift cards that knows it, the points an order brought
 * go back by what of the refund was for goods: the delivery alone takes none.
 * On SQLite, Postgres and MySQL.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { AdminiumDesk } from "../desk/adminiumDesk.ts";
import type { AdminiumShop } from "../shop/door.ts";
import { type Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, type Engine } from "./harness.ts";
import { balance, basket, buy, deskOf, hired, join, order, program, send, signedIn, takeTransfers } from "./points.ts";
import { ADD_ONS, num, retryKey, standUp, type Row, type Shop, type Stand } from "./stand.ts";

const why = missing() ?? ADD_ONS.map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? null;
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the refunds contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_REFUNDS_PORT_BASE"] ?? Number(process.env["CONTRACT_PORT_BASE"] ?? 4960) + 360);
const MUG = "NL-MUG-MOS";

describe.skipIf(why !== null)(`money given back${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      const email = `refunds.${engine}@northline-shoppers.dev`;
      let stand: Stand;
      let shop: Shop;
      let manager: Caller;
      let desk: AdminiumDesk;
      let owning: AdminiumDesk;
      let page: AdminiumShop;

      const paymentOf = async (id: unknown) => (await stand.rows("payments")).filter((one) => String(one["order_id"]) === String(id)).at(-1)!;
      const refundsOf = async (id: unknown) => (await stand.rows("payment_refunds")).filter((one) => String(one["order_id"]) === String(id));
      const ask = async (id: unknown, amount: number) => manager.post<{ data: Row }>(stand.data("payment_refunds"), { values: { payment_id: (await paymentOf(id))["id"], amount: amount.toFixed(2), reason: "Back", client_key: retryKey("rf") } });
      /** Three at once, each all of it: one is given, two are refused. */
      const onceOfThree = async (id: unknown) => {
        const { amount } = await paymentOf(id);
        const replies = await Promise.all([0, 1, 2].map(() => ask(id, num(amount))));
        expect(replies.map((one) => one.status).sort(), JSON.stringify(replies.map((one) => one.body)).slice(0, 900)).toEqual([201, 409, 409]);
        for (const one of replies.filter((reply) => reply.status === 409)) expect(one.code).toBe("BALANCE_EXCEEDED");
        const now = await paymentOf(id);
        expect([num(now["returned"]), num(now["kept"]), num(now["may_return"]), (await refundsOf(id)).length]).toEqual([num(amount), 0, 0, 1]);
        expect(num((await order(stand, id))["refunded"])).toBe(num(amount));
      };

      beforeAll(async () => {
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, "refunds");
        shop = await takeTransfers(stand);
        manager = await hired(stand, "manager", "Jo");
        desk = await deskOf(stand, manager);
        owning = await deskOf(stand, await hired(stand, "owner", "Robin"));
        page = await signedIn(stand, email);
      }, 600_000);
      afterAll(async () => {
        await stand?.server.stop();
      });

      it("a bank transfer: once of three at once, and a cent more than is left is refused", async () => {
        const one = await send(stand, (await buy(page, basket(shop, email, [[MUG, 1]])))["id"]);
        await onceOfThree(one["id"]);
        const two = await send(stand, (await buy(page, basket(shop, email, [[MUG, 1]])))["id"]);
        const total = num(two["total"]);
        ok(await ask(two["id"], total - 5), 201);
        expect((await ask(two["id"], 5.01)).code).toBe("BALANCE_EXCEEDED");
        ok(await ask(two["id"], 5), 201);
        expect((await ask(two["id"], 0.01)).code).toBe("BALANCE_EXCEEDED");
      }, 240_000);

      it("cash: given back in cash, by the desk's own button, once of three at once", async () => {
        const sale = { key: retryKey("sale"), lines: [{ variantId: shop.variant(MUG)["id"], qty: 1, lettering: null }], delivery: "now", name: "At the counter", email: null, phone: null, language: "en-US", note: null, toldReviews: false, customerId: null, ship: null } as never;
        const sell = async (key: string) => {
          const asked = { ...(sale as object), key } as never;
          return desk.sell(asked, (await desk.quoteSale(asked)).total);
        };
        const one = await sell(retryKey("sa"));
        expect(one["status"]).toBe("handed");
        const payment = await paymentOf(one.id);
        const back = await desk.refund({ payment: payment as never, amount: "2.00", reason: "A scratch", key: retryKey("rf") });
        expect([back["method"], num(back["amount"]), back["refund_state"] ?? null, back["refund_done_at"] ?? null]).toEqual(["cash", 2, null, null]);
        await onceOfThree((await sell(retryKey("sb"))).id);
      }, 240_000);

      it("a gift card: its money is back on it once", async () => {
        const card = await stand.create("offers_gift_cards", { kind: "card" });
        await stand.create("offers_card_actions", { card_id: card["id"], action: "issue", amount: "200.00", reason: "Sold", paid_by: "cash" });
        const code = String((await stand.row("offers_gift_cards", card["id"]))["code"]);
        const body = basket(shop, email, [[MUG, 1]]);
        (body.children as unknown as Record<string, unknown>)["payments"] = [{ values: { card_code: code } }];
        const quote = await page.quote("goods", "transfer", body);
        const made = (await page.place("goods", "transfer", body, retryKey("gc"), num(quote.order["total"]).toFixed(2))).order;
        await send(stand, made["id"]);
        await onceOfThree(made["id"]);
        expect(num((await stand.row("offers_gift_cards", card["id"]))["balance"])).toBe(200);
      }, 240_000);

      it("points: shipping given back takes none, the goods all of them, and pieces back by a return their share", async () => {
        await program(stand, { points_state: "on", points_by: "money", points_each: "1.00", points_from: "0", points_months: 36, points_terms: "Terms", points_terms_version: "1" });
        await owning.carryPoints();
        await owning.carryPoints();
        await join(page);
        const rated = num((await stand.rows("points_rules"))[0]!["points_rated"] ?? 0) === 1;
        const bought = async (qty: number) => {
          const start = (await balance(page))!;
          const one = await send(stand, (await buy(page, basket(shop, email, [[MUG, qty]])))["id"]);
          expect((await balance(page))! - start).toBe(Math.floor(num(one["net"])));
          return { one, start };
        };
        const { one, start } = await bought(2);
        const [net, total] = [num(one["net"]), num(one["total"])];
        ok(await ask(one["id"], net), 201);
        // An older Offers knows no goods: its share is by all that was paid, as before.
        expect((await balance(page))! - start).toBe(rated ? 0 : Math.floor(net - (net * net) / total + 1e-9));

        const next = await bought(2);
        const line = (await stand.rows("order_lines")).find((row) => String(row["order_id"]) === String(next.one["id"]))!;
        const ret = await stand.create("returns", { order_id: next.one["id"], reason: "faulty", client_key: retryKey("rt") });
        await stand.create("return_lines", { return_id: ret["id"], line_id: line["id"], qty: 1 });
        await desk.moveReturn((await stand.row("returns", ret["id"])) as never, "approved");
        await desk.moveReturn((await stand.row("returns", ret["id"])) as never, "received");
        const { refund_goods, refund_amount } = await stand.row("returns", ret["id"]);
        await desk.refund({ payment: (await paymentOf(next.one["id"])) as never, amount: String(refund_amount), reason: "Faulty", returnId: ret["id"] as never, key: retryKey("rf") });
        const [refund] = await refundsOf(next.one["id"]);
        expect([num(refund!["goods"]), num(refund!["amount"])]).toEqual([num(refund_goods), num(refund_amount)]);
        if (rated) expect((await balance(page))! - next.start).toBe(Math.floor(num(next.one["net"]) - num(refund_goods) + 1e-9));
      }, 300_000);
    });
  });
});
