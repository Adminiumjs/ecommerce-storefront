/**
 * WHAT NOBODY WRITES PAST THE DESK, ON A BUILT ADMINIUM.
 *
 * A column no button of the desk writes is no role's to write, whatever is
 * sent to the data address: not by somebody hired, and not by an API key that
 * carries their role. Money, points and stock follow the desk's own steps for
 * everybody, the operator too: nothing joins an order that is paid, and pieces
 * are received only on a return the shop said yes to.
 *
 * And the manager's own work still goes through the desk's own doors, each of
 * its writes once. On SQLite, Postgres and MySQL.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { AdminiumDesk } from "../desk/adminiumDesk.ts";
import type { DeskData } from "../desk/door.ts";
import { Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, type Engine } from "./harness.ts";
import { basket, buy, deskOf, hired, order, program, send, signedIn, takeTransfers } from "./points.ts";
import { ADD_ONS, num, retryKey, standUp, type Row, type Shop, type Stand } from "./stand.ts";

const why = missing() ?? ADD_ONS.map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? null;
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the rights contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_RIGHTS_PORT_BASE"] ?? Number(process.env["CONTRACT_PORT_BASE"] ?? 4960) + 350);
const MUG = "NL-MUG-MOS";

type Who = "packer" | "manager" | "packer's key" | "manager's key" | "owner";

describe.skipIf(why !== null)(`what nobody writes past the desk${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      const email = `rights.${engine}@northline-shoppers.dev`;
      let stand: Stand;
      let shop: Shop;
      let desk: AdminiumDesk;
      const callers = {} as Record<Who, Caller>;
      /** An order waiting for its transfer, one paid, and one that has gone out with a return asked on it. */
      let waits: Row;
      let paid: Row;
      let gone: Row;
      let ret: Row;
      let piece: Row;

      const patch = (who: Caller, ref: string, id: unknown, values: Row) => who.patch(`${stand.data(ref)}/${String(id)}`, { values });
      const add = (who: Caller, ref: string, values: Row) => who.post(stand.data(ref), { values });
      const first = async (ref: string) => (await stand.rows(ref))[0]!;
      /** Every one of these refused for each of them, and the row as it was. */
      const none = async (who: Who[], ref: string, id: unknown, values: Row) => {
        const was = await stand.row(ref, id);
        for (const name of who) {
          for (const [column, value] of Object.entries(values)) {
            const reply = await patch(callers[name], ref, id, { [column]: value });
            expect([403, 404], `${name} writes ${ref}.${column}: ${String(reply.status)} ${JSON.stringify(reply.body).slice(0, 300)}`).toContain(reply.status);
          }
        }
        const now = await stand.row(ref, id);
        for (const column of Object.keys(values)) expect(now[column] ?? null, `${ref}.${column}`).toEqual(was[column] ?? null);
      };
      const noneMade = async (who: Who[], ref: string, values: Row) => {
        const was = (await stand.rows(ref)).length;
        for (const name of who) {
          const reply = await add(callers[name], ref, values);
          expect([403, 404], `${name} makes ${ref}: ${String(reply.status)} ${JSON.stringify(reply.body).slice(0, 300)}`).toContain(reply.status);
        }
        expect(await stand.rows(ref), ref).toHaveLength(was);
      };
      const HIRED: Who[] = ["packer", "manager", "packer's key", "manager's key"];

      beforeAll(async () => {
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, "rights");
        shop = await takeTransfers(stand);
        const { roles } = ok(await stand.staff.get<{ roles: { id: string; slug?: string }[] }>("/api/v1/roles"));
        for (const slug of ["packer", "manager"] as const) {
          callers[slug] = await hired(stand, slug, slug === "packer" ? "Casey" : "Jo");
          const { key } = ok(await stand.staff.post<{ key: string }>("/api/v1/api-keys", { name: `A ${slug}'s till`, roleId: roles.find((one) => one.slug === `ecommerce-shop-${slug}`)!.id }), 201);
          callers[`${slug}'s key`] = new Caller(stand.server.base, { authorization: `Bearer ${key}` });
        }
        callers.owner = await hired(stand, "owner", "Robin");
        desk = await deskOf(stand, callers.manager);
        await program(stand, { points_state: "on", points_by: "money", points_each: "1.00", points_months: 36, points_terms: "Terms", points_terms_version: "1" });
        await (await deskOf(stand, callers.owner)).carryPoints();
        const page = await signedIn(stand, email);
        gone = await send(stand, (await buy(page, basket(shop, email, [[MUG, 2]])))["id"]);
        paid = await order(stand, (await buy(page, basket(shop, email, [[MUG, 1]])))["id"]);
        await stand.create("payments", { order_id: paid["id"], method: "transfer", amount: paid["total"], paid_at: new Date().toISOString() });
        if ((await order(stand, paid["id"]))["status"] === "awaiting_transfer") await stand.patch("orders", paid["id"], { status: "paid" });
        waits = await order(stand, (await buy(page, basket(shop, email, [[MUG, 1]])))["id"]);
        ret = await stand.create("returns", { order_id: gone["id"], reason: "mind", client_key: retryKey("rt") });
        const line = (await stand.rows("order_lines")).find((one) => String(one["order_id"]) === String(gone["id"]))!;
        piece = await stand.create("return_lines", { return_id: ret["id"], line_id: line["id"], qty: 1 });
      }, 600_000);
      afterAll(async () => {
        await stand?.server.stop();
      });

      it("the keys and the people read what their role reads", async () => {
        for (const name of HIRED) expect((await callers[name].get(`${stand.data("orders")}?limit=1`)).status, name).toBe(200);
      }, 60_000);

      it("the points program's rules are carried by the owner's desk alone", async () => {
        const rules = await first("points_rules");
        await none(HIRED, "points_rules", rules["id"], { points_each: 1000, points_on: 0, points_from: 0, points_rated: 1 });
        await noneMade(HIRED, "points_rules", { points_on: 1, points_each: 1000 });
        await desk.carryPoints();
        expect(await stand.rows("points_rules")).toEqual([rules]);
      }, 120_000);

      it("an order's figures, its rate and what it said when it was made are nobody's to type", async () => {
        const kept: Row = { points_on: 0, points_rated: 0, rate_each: 100, rate_by: "order", rate_from: 0, tax_mode: "included", vat_rate: 7, transfer_days: 90 };
        await none([...HIRED, "owner"], "orders", waits["id"], kept);
        await none(HIRED, "orders", waits["id"], { email: "somebody.else@northline-shoppers.dev", customer_id: null, offer_id: null, region_id: null });
      }, 120_000);

      it("prices, taxes, shipping, gift card amounts and customers are the owner's", async () => {
        await none(HIRED, "variants", shop.variant(MUG)["id"], { price_delta: "-5.00", product_id: 1 });
        await none(HIRED, "shipping_offers", shop.offer("standard", "OR")["id"], { price: "0.00" });
        await none(HIRED, "regions", shop.region("WA")["id"], { tax_rate: "0" });
        await none(HIRED, "gift_amounts", shop.giftAmount(25)["id"], { amount: "1.00" });
        await none(HIRED, "customers", (await first("customers"))["id"], { email: `mine.${engine}@northline-shoppers.dev` });
        await none(HIRED, "settings", shop.settings["id"], { first_return_number: 9000, max_pieces: 500 });
        await noneMade(HIRED, "order_codes", { order_id: waits["id"], typed: "TRAIL15" });
        await noneMade(HIRED, "gift_lines", { order_id: waits["id"], amount_id: shop.giftAmount(25)["id"], to_name: "Me", to_email: `me.${engine}@northline-shoppers.dev` });
        await none(["packer", "packer's key"], "products", (await first("products"))["id"], { price: "1.00" });
      }, 240_000);

      it("nothing joins an order that is paid, whoever sends it: not a line, a gift card or a code", async () => {
        for (const who of [stand.staff, callers.owner, callers.manager, callers["manager's key"]]) {
          for (const [ref, values] of [
            ["order_lines", { order_id: paid["id"], variant_id: shop.variant(MUG)["id"], qty: 1 }],
            ["gift_lines", { order_id: paid["id"], amount_id: shop.giftAmount(25)["id"], to_name: "Me", to_email: `me.${engine}@northline-shoppers.dev` }],
            ["order_codes", { order_id: paid["id"], typed: "TRAIL15" }],
          ] as const) {
            const reply = await add(who, ref, values);
            expect([403, 404, 409, 422], `${ref}: ${String(reply.status)} ${JSON.stringify(reply.body).slice(0, 300)}`).toContain(reply.status);
          }
        }
        const now = await order(stand, paid["id"]);
        expect([now["status"], num(now["total"]), num(now["due"]), now["pieces"]]).toEqual(["paid", num(paid["total"]), 0, paid["pieces"]]);
      }, 120_000);

      it("pieces of a return are received only once the shop said yes to it", async () => {
        for (const who of [callers.packer, callers["packer's key"], callers.manager, callers.owner, stand.staff]) {
          const reply = await patch(who, "return_lines", piece["id"], { received: true });
          expect(reply.status, JSON.stringify(reply.body).slice(0, 300)).toBe(403);
        }
        await desk.load();
        await desk.moveReturn(await stand.row("returns", ret["id"]) as never, "approved");
        ok(await patch(callers.packer, "return_lines", piece["id"], { received: true, restock: true }));
        ok(await patch(callers.packer, "returns", ret["id"], { status: "received" }));
      }, 120_000);

      it("the manager's own work goes through: every write of the desk, by the desk", async () => {
        const data = (): Promise<DeskData> => desk.load();
        let now = await data();
        const one = now.orders.find((row) => String(row.id) === String(waits["id"]))!;
        await desk.saveOrder(one, { staff_note: "Rings twice" });
        await desk.saveOrder(one, { ship_name: "Ama Boateng", address_line1: "501 Pine St", address_line2: null, zip: "97477", city: "Springfield", phone: null });
        await desk.recordTransfer({ order: one, amount: String(waits["total"]), paidOn: "2026-08-18", note: "Seen on the statement", key: retryKey("tr") });
        now = await data();
        let moved = now.orders.find((row) => String(row.id) === String(waits["id"]))!;
        if (moved["status"] === "awaiting_transfer") moved = await desk.moveOrder(moved, "paid");
        moved = await desk.moveOrder(moved, "packed");
        moved = await desk.moveOrder(moved, "shipped", { carrier: "USPS", tracking: "9400100000000000000009" });
        expect(moved["status"]).toBe("shipped");
        const cancelled = await desk.moveOrder(now.orders.find((row) => String(row.id) === String(paid["id"]))!, "cancelled", { cancel_reason: "address" });
        expect(cancelled["status"]).toBe("cancelled");

        const back = now.returns.find((row) => String(row.id) === String(ret["id"]))!;
        const amount = String(back["refund_amount"]);
        await desk.refund({ payment: now.payments.find((row) => String(row["order_id"]) === String(gone["id"]))!, amount, reason: "Came back", returnId: back.id, key: retryKey("rf") });
        await desk.moveReturn(back, "refunded");

        const product = now.products[0]!;
        await desk.saveProduct(product, { name: product["name"], price: product["price"], blurb: product["blurb"], featured: product["featured"] });
        const option = await desk.createOption({ product_id: product.id, kind: "colour", code: "TST", label: "Test green", position: 90 });
        const size = now.optionValues.find((row) => String(row["product_id"]) === String(product.id) && row["kind"] === "size");
        const variant = await desk.createVariant({ product_id: product.id, colour_id: option.id, ...(size === undefined ? {} : { size_id: size.id }), sku: `NL-TST-${engine.toUpperCase()}`, active: true, weight_g: 100 });
        await desk.saveVariant(variant, { sold_out: true });
        await desk.saveVariant(variant, { active: false });
        const settings = now.settings!;
        await desk.saveSettings(settings, { about: settings["about"], tagline: settings["tagline"], return_days: settings["return_days"], accent: settings["accent"] });
      }, 240_000);
    });
  });
});
