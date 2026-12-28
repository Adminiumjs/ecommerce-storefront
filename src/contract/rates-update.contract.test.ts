/**
 * 0.2.45 WITH ORDERS, REFUNDS AND POINTS, UPDATED IN PLACE.
 *
 * On SQLite, Postgres and MySQL, the released 0.2.45 (`CONTRACT_FROM_0245`)
 * beside the released Offers & gift cards 1.0.60 (`CONTRACT_OFFERS_1060`),
 * updated to this build with the add-on left as it is:
 *
 *   - every order, payment and refund says what it said, and the new columns
 *     (the figures of a sale, what may still be given back) are
 *     filled for the rows already there;
 *   - points go on as they were: an order placed before is sent and brings
 *     its points, a refund takes its share;
 *   - whoever was hired before may no more than the new roles say.
 *
 * Then the add-on updated too, and the owner's desk opened once: from then on
 * an order goes by the rate of its own day.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { AdminiumShop } from "../shop/door.ts";
import { addOnBundle, appBundle, type Caller, earlierBundle, earlierMissing, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, type Engine, until } from "./harness.ts";
import { balance, basket, buy, deskOf, giveBack, hired, join, order, program, send, signedIn, takeTransfers } from "./points.ts";
import { ADD_ONS, num, retryKey, standUp, type Row, type Shop, type Stand } from "./stand.ts";

const OLD_OFFERS = process.env["CONTRACT_OFFERS_1060"] ?? "";
const base = missing() ?? ADD_ONS.map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? (existsSync(OLD_OFFERS) ? null : "CONTRACT_OFFERS_1060 is not the released package of Offers & gift cards 1.0.60");
if (base !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the update contract from 0.2.45 must run here, and cannot: ${base}`);
const why = base ?? earlierMissing("CONTRACT_FROM_0245");
const PORT_BASE = Number(process.env["CONTRACT_RATES_UPDATE_PORT_BASE"] ?? Number(process.env["CONTRACT_PORT_BASE"] ?? 4960) + 370);
const MUG = "NL-MUG-MOS";
const cents = (value: unknown) => Math.round(num(value ?? 0) * 100);

describe.skipIf(why !== null)(`0.2.45 with orders, refunds and points, updated${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      const email = `rates.${engine}@northline-shoppers.dev`;
      let stand: Stand;
      let shop: Shop;
      let page: AdminiumShop;
      let packer: Caller;
      let manager: Caller;
      let owner: Caller;
      let sent: Row;
      let over: Row;
      let waits: Row;
      let before: Record<string, Row[]>;
      let had = 0;
      const TABLES = ["orders", "order_lines", "payments", "payment_refunds", "returns", "return_lines"];
      const read = async () => Object.fromEntries(await Promise.all(TABLES.map(async (ref) => [ref, await stand.rows(ref)] as const)));

      beforeAll(async () => {
        const buffer = readFileSync(OLD_OFFERS);
        const offers = { buffer, integrity: `sha512-${createHash("sha512").update(buffer).digest("base64")}`, key: "offers", version: "1.0.60" };
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, "rates_up", { app: earlierBundle(process.env["CONTRACT_FROM_0245"]!), earlier: [offers] });
        shop = await takeTransfers(stand);
        packer = await hired(stand, "packer", "Casey");
        manager = await hired(stand, "manager", "Jo");
        owner = await hired(stand, "owner", "Robin");
        await program(stand, { points_state: "on", points_since: "2026-08-18", points_by: "money", points_each: "1.00", points_from: "0", points_months: 36, points_terms: "Terms", points_terms_version: "1" });
        // 0.2.45 let whichever desk is open carry the rules: a row as it left it.
        const settings = (await stand.rows("offers_settings"))[0]!;
        await stand.create("points_rules", Object.fromEntries([["points_on", 1], ...["points_by", "points_each", "points_from", "points_months", "points_warn_days", "points_terms"].map((column) => [column, settings[column]])]));
        page = await signedIn(stand, email);
        await join(page);
        sent = await send(stand, (await buy(page, basket(shop, email, [[MUG, 2]])))["id"]);
        await giveBack(stand, sent["id"], "5.00");
        // 0.2.45 gave back more than was paid when it was asked to.
        over = await send(stand, (await buy(page, basket(shop, email, [[MUG, 1]])))["id"]);
        for (let i = 0; i < 2; i += 1) await giveBack(stand, over["id"], num(over["total"]).toFixed(2));
        waits = await buy(page, basket(shop, email, [[MUG, 1]]));
        had = (await balance(page))!;
        before = await read();
      }, 900_000);
      afterAll(async () => {
        await stand?.server.stop();
      });

      it("keeps every row, and fills the new figures for the ones already there", async () => {
        const app = appBundle();
        expect([200, 201]).toContain((await stand.staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer)).status);
        const plan = ok(await stand.staff.post<{ plan: { installable: boolean; problems: unknown[]; checksum: string } }>("/api/v1/apps/plan", { key: app.key, version: app.version, connectionId: stand.connectionId })).plan;
        expect([plan.installable, plan.problems]).toEqual([true, []]);
        const asked: string[] = [];
        const said: Record<string, true> = {};
        for (;;) {
          const reply = await stand.staff.post<{ error?: { details?: { reason?: string } } }>("/api/v1/apps/ecommerce-shop/update", { planChecksum: plan.checksum, publicAccess: true, ...said });
          if (reply.status === 200) break;
          const reason = String(reply.body.error?.details?.reason);
          const answer = { ROLE_GRANTS_ADDED: "roleGrants", ROLE_TABLES_WIDER: "roleTables", PUBLIC_WIDER: "publicWider" }[reason];
          expect(answer !== undefined && asked.length < 4, JSON.stringify(reply.body).slice(0, 1500)).toBe(true);
          asked.push(reason);
          said[answer!] = true;
        }
        console.info(`[update from 0.2.45, ${engine}] the operator is asked: ${asked.join(", ") || "nothing"}`);
        const after = await read();
        for (const ref of TABLES) {
          expect(after[ref], ref).toHaveLength(before[ref]!.length);
          for (const row of before[ref]!) expect(after[ref]!.find((one) => one["id"] === row["id"]), `${ref} ${String(row["id"])}`).toMatchObject(Object.fromEntries(Object.entries(row).filter(([key]) => key !== "updated_at")));
        }
        for (const one of after["orders"]!) {
          const included = one["tax_mode"] === "included";
          const [net, tax, ship] = [cents(one["books_net"]), cents(one["books_tax"]), cents(one["books_ship"])];
          const what = `${String(one["number"])}: ${JSON.stringify([one["net"], one["tax"], one["vat"], one["shipping"], one["gifts"], one["total"], one["books_net"], one["books_tax"], one["books_ship"]])}`;
          for (const column of ["books_net", "books_tax", "books_ship", "books_rate"]) expect(one[column] ?? null, `${what} ${column}`).not.toBeNull();
          expect(net + tax + ship + cents(one["gifts"]), what).toBe(cents(one["total"]));
          expect(one["books_place"] || null, what).toBe(included ? null : (one["state_code"] ?? null));
        }
        for (const one of after["payments"]!) expect(cents(one["may_return"]), `payment ${String(one["id"])}`).toBe(cents(one["amount"]) - cents(one["returned"]));
        const refunds = after["payment_refunds"]!;
        expect(refunds.length).toBeGreaterThan(2);
        for (const one of refunds) expect([one["goods"] == null, cents(one["goods"]) <= cents(one["amount"]), one["refund_done_at"] ?? null]).toEqual([false, true, null]);
        const over2 = after["payments"]!.find((one) => String(one["order_id"]) === String(over["id"]))!;
        expect(cents(over2["may_return"])).toBe(-cents(over["total"]));
      }, 400_000);

      it("gives nothing back of a payment that is given back already, more than once or not; what is left of another it does", async () => {
        const ask = async (id: unknown, amount: string) => {
          const payment = (await stand.rows("payments")).find((one) => String(one["order_id"]) === String(id))!;
          return manager.post(stand.data("payment_refunds"), { values: { payment_id: payment["id"], amount, reason: "Again", client_key: retryKey("rf") } });
        };
        expect((await ask(over["id"], "0.01")).code).toBe("BALANCE_EXCEEDED");
        expect((await ask(sent["id"], num(sent["total"]).toFixed(2))).code).toBe("BALANCE_EXCEEDED");
      }, 120_000);

      it("beside the older add-on, the owner's desk open too: orders go out and money goes back, points as they were", async () => {
        const start = (await balance(page))!;
        expect(start).toBeGreaterThanOrEqual(had);
        await (await deskOf(stand, owner)).carryPoints();
        const rules = (await stand.rows("points_rules"))[0]!;
        expect([num(rules["points_on"]), rules["points_rated"] ?? null]).toEqual([1, null]);
        const gone = await send(stand, waits["id"]);
        expect([gone["status"], (await balance(page))! - start]).toEqual(["shipped", Math.floor(num(gone["net"]))]);
        await giveBack(stand, waits["id"], num(gone["total"]).toFixed(2));
        expect(await balance(page)).toBe(start);
        // And one placed on the updated shop, at a rate of now.
        const next = await send(stand, (await buy(page, basket(shop, email, [[MUG, 1]])))["id"]);
        expect([next["points_rated"] ?? null, next["rate_each"] ?? null, (await balance(page))! - start]).toEqual([null, null, Math.floor(num(next["net"]))]);
        await giveBack(stand, next["id"], num(next["total"]).toFixed(2));
        expect(await balance(page)).toBe(start);
      }, 400_000);

      it("whoever was hired before writes no more than the new roles say", async () => {
        const rules = (await stand.rows("points_rules"))[0]!;
        for (const who of [packer, manager]) {
          expect((await who.patch(`${stand.data("points_rules")}/${String(rules["id"])}`, { values: { points_each: 1000 } })).status).toBe(403);
          expect((await who.patch(`${stand.data("orders")}/${String(sent["id"])}`, { values: { points_on: 0 } })).status).toBe(403);
        }
        expect((await manager.patch(`${stand.data("variants")}/${String(shop.variant(MUG)["id"])}`, { values: { price_delta: "-1.00" } })).status).toBe(403);
      }, 60_000);

      it("the add-on updated and the owner's desk opened once: an order keeps the rate of its day", async () => {
        const offers = addOnBundle("offers");
        if (offers.version !== "1.0.60") {
          expect([200, 201]).toContain((await stand.staff.post(`/api/v1/add-ons/upload?expectedSha512=${encodeURIComponent(offers.integrity)}`, offers.buffer)).status);
          const planned = ok(await stand.staff.post<{ checksum?: string }>("/api/v1/add-ons/offers/update/plan", { to: offers.version }));
          const reply = await stand.staff.post("/api/v1/add-ons/offers/update", { to: offers.version, ...(planned.checksum === undefined ? {} : { planChecksum: planned.checksum }), publicAccess: true, publicWider: true, roleTables: true });
          expect(reply.status, JSON.stringify(reply.body).slice(0, 1500)).toBe(200);
        }
        await (await deskOf(stand, owner)).carryPoints();
        const rated = num((await stand.rows("points_rules"))[0]!["points_rated"] ?? 0) === 1;
        // Marked exactly where Offers writes the rates down, whatever its number.
        expect(rated).toBe("points_rates" in (await stand.rows("offers_settings"))[0]!);
        // The add-on writes down the rate it finds, a moment after its update: what is changed later is told from it.
        if (rated) await until(async () => ((await stand.rows("offers_settings"))[0]!["points_rates"] == null ? undefined : true), "the rate in force written down", 180_000);
        const start = (await balance(page))!;
        const made = await buy(page, basket(shop, email, [[MUG, 1]]));
        await program(stand, { points_each: "3.00" });
        const gone = await send(stand, made["id"]);
        expect((await balance(page))! - start).toBe(Math.floor(num(gone["net"]) * (rated ? 1 : 3)));
        await giveBack(stand, made["id"], num(gone["total"]).toFixed(2));
        expect(await balance(page)).toBe(start);
        // An order from before the update, most of it given back after it.
        const left = num((await stand.rows("payments")).find((one) => String(one["order_id"]) === String(sent["id"]))!["may_return"]);
        await giveBack(stand, sent["id"], (left - 10).toFixed(2));
        expect((await order(stand, sent["id"]))["status"]).toBe("shipped");
        expect((await balance(page))!).toBeLessThan(start);
      }, 400_000);
    });
  });
});
