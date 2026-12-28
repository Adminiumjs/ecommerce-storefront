/**
 * POINTS, ON A BUILT ADMINIUM WITH OFFERS & GIFT CARDS.
 *
 * The program is the owner's, set in Offers. The owner's desk carries its
 * rules over for the shop, nobody else's; a customer joins with a press of
 * their own; an order brings its points once it has shipped, a refund takes
 * back its part and a second one only what it adds, gift cards bring none. On
 * their account the customer swaps, undoes and leaves, with nobody's session
 * but their own; at checkout a reward goes on the order as theirs. On SQLite,
 * Postgres and MySQL.
 *
 * Then Offers switched off and on again: an order with nothing of it is taken
 * and sent all the while.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { AdminiumDesk } from "../desk/adminiumDesk.ts";
import { ShopError, type OrderBody } from "../shop/port.ts";
import type { AdminiumShop } from "../shop/door.ts";
import { type Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, type Engine } from "./harness.ts";
import { balance, basket, buy, deskOf, giveBack, hired, idOf, join, mine, order, press, program, send, signedIn, tab, takeTransfers } from "./points.ts";
import { ADD_ONS, giftOrder, num, retryKey, standUp, type Row, type Shop, type Stand } from "./stand.ts";

const why = missing() ?? ADD_ONS.map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? null;
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the points contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_POINTS_PORT_BASE"] ?? Number(process.env["CONTRACT_PORT_BASE"] ?? 4960) + 330);
const TERMS = "Points are kept for 36 months. You can leave at any time.";
/** The sample's mug and beanie: small enough to buy often. */
const MUG = "NL-MUG-MOS";

async function refusal(promise: Promise<unknown>): Promise<ShopError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof ShopError) return error;
    throw error;
  }
  throw new Error("expected a refusal");
}

describe.skipIf(why !== null)(`points on a built Adminium${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      const ama = `ama.points.${engine}@northline-shoppers.dev`;
      const eves = `eve.${engine}@northline-shoppers.dev`;
      let stand: Stand;
      let shop: Shop;
      let packer: Caller;
      let robin: Caller;
      let packing: AdminiumDesk;
      let managing: AdminiumDesk;
      let owning: AdminiumDesk;
      let page: AdminiumShop;
      let eve: AdminiumShop;
      let fiveOff: Row;
      /** Whether this Offers goes by the rate of an order's own day (1.0.62): the owner's desk says so to the shop. */
      let rated = false;
      const members = () => stand.rows("offers_points_members");
      const refused = async (who: Caller, method: "PATCH" | "DELETE", ref: string, id: unknown, values: Row) => (await who.send(method, `${stand.data(ref)}/${String(id)}`, method === "DELETE" ? undefined : { values })).status;

      beforeAll(async () => {
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, "points");
        shop = await takeTransfers(stand);
        packer = await hired(stand, "packer", "Casey");
        packing = await deskOf(stand, packer);
        managing = await deskOf(stand, await hired(stand, "manager", "Jo"));
        robin = await hired(stand, "owner", "Robin");
        owning = await deskOf(stand, robin);
      }, 600_000);
      afterAll(async () => {
        await stand?.server.stop();
      });

      it("while points are off, nobody hears of them, and an order goes its way", async () => {
        await owning.carryPoints();
        expect(await (await tab(stand)).points().program()).toBeNull();
        const early = await signedIn(stand, `early.${engine}@northline-shoppers.dev`);
        const made = await buy(early, basket(shop, `early.${engine}@northline-shoppers.dev`, [[MUG, 1]]));
        expect((await send(stand, made["id"]))["status"]).toBe("shipped");
        expect([await stand.rows("offers_points_entries"), await members(), await stand.rows("points_rules")]).toEqual([[], [], []]);
      }, 240_000);

      it("switched on by the owner, their desk alone carries the rules over, once; any other says it waits for it", async () => {
        await program(stand, { points_state: "on", points_by: "money", points_each: "2.00", points_from: "5.00", points_months: 36, points_terms: TERMS, points_terms_version: "1" });
        fiveOff = await stand.create("offers_points_rewards", { name: "$5.00 off", points: 50, worth: "amount", value: "5.00", min_spend: "0" });
        await stand.create("offers_points_rewards", { name: "Coffee at the till", points: 10, worth: "amount", value: "3.00", min_spend: "0", app: "pos" });
        for (const desk of [packing, managing]) await desk.carryPoints();
        expect([await stand.rows("points_rules"), await managing.pointsWait(), await owning.pointsWait()]).toEqual([[], true, false]);
        await Promise.all([owning.carryPoints(), owning.carryPoints()]);
        await owning.carryPoints();
        expect(await managing.pointsWait()).toBe(false);
        expect(await stand.rows("points_rules")).toHaveLength(1);
        const read = (await (await tab(stand)).points().program())!;
        expect(read.rules).toEqual({ by: "money", each: 2, from: 5, months: 36, warnDays: 30, terms: TERMS });
        expect(read.rewards.map((one) => [one.name, one.points, one.here])).toEqual([["Coffee at the till", 10, false], ["$5.00 off", 50, true]]);
        // A changed rate is on the page as it is saved, before any desk looks: the page reads it from Offers itself.
        await program(stand, { points_each: "1.00" });
        expect((await (await tab(stand)).points().program())!.rules.each).toBe(1);
        expect(await refused(packer, "PATCH", "settings", (await stand.rows("settings"))[0]!["id"], { shop_name: "Mine" })).toBe(403);
        await owning.carryPoints();
        const [rules] = await stand.rows("points_rules");
        expect(num(rules!["points_each"])).toBe(1);
        rated = num(rules!["points_rated"] ?? 0) === 1;
        expect(await refused(packer, "PATCH", "points_rules", (await stand.rows("points_rules"))[0]!["id"], { points_each: 100 })).toBe(403);
        expect(await refused(packer, "DELETE", "points_rules", (await stand.rows("points_rules"))[0]!["id"], {})).toBe(403);
      }, 120_000);

      it("a customer who has not said yes is nobody's member, whatever they order", async () => {
        page = await signedIn(stand, ama);
        await send(stand, (await buy(page, basket(shop, ama, [[MUG, 1]])))["id"]);
        expect([await balance(page), await owning.customerPoints(ama), await members()]).toEqual([null, null, []]);
      }, 240_000);

      let first: Row;
      let earned = 0;
      it("joins with their own press, and an order brings a point for each unit of money once it has shipped", async () => {
        await join(page);
        expect(await balance(page)).toBe(0);
        expect((await members()).map((one) => [one["email"], one["joined_in"], one["joined_by"], one["terms_version"]])).toEqual([[ama, "ecommerce-shop", "customer", "1"]]);
        const made = await buy(page, basket(shop, ama, [[MUG, 3]]));
        expect(await balance(page)).toBe(0);
        first = await send(stand, made["id"]);
        earned = Math.floor(num(first["net"]));
        expect(earned).toBeGreaterThan(20);
        const seen = await mine(page);
        expect([seen.member!.balance, seen.months.map((one) => one.points)]).toEqual([earned, [earned]]);
        expect(seen.entries.map((one) => [one.kind, one.points, one.label, one.app])).toEqual([["earn", earned, String(first["number"]), "ecommerce-shop"]]);
      }, 240_000);

      it("the owner sees them beside the order and changes none there; the packer sees none", async () => {
        expect(await owning.customerPoints(ama.toUpperCase())).toEqual({ name: "Ama Boateng", balance: earned, level: null });
        expect(await owning.customerPoints(`nobody.${engine}@northline-shoppers.dev`)).toBeNull();
        expect(await packing.customerPoints(ama)).toBeNull();
        expect(await refused(packer, "PATCH", "offers_points_members", (await members())[0]!["id"], { balance: 900 })).toBe(403);
      }, 60_000);

      it("a part refund takes back its part, a second one only what it adds, and all of it all", async () => {
        const [net, total] = [num(first["net"]), num(first["total"])];
        const third = Math.floor((total * 100) / 3) / 100;
        // What is given back is for the goods first; an Offers from before it knew takes its share of all that was paid.
        const left = (back: number) => (rated ? Math.max(0, Math.floor(net - back + 1e-9)) : Math.floor(net - (net * back) / total + 1e-9));
        await giveBack(stand, first["id"], third.toFixed(2));
        expect(await balance(page)).toBe(left(third));
        await giveBack(stand, first["id"], third.toFixed(2));
        expect(await balance(page)).toBe(left(2 * third));
        await giveBack(stand, first["id"], (total - 2 * third).toFixed(2));
        expect(await balance(page)).toBe(0);
      }, 120_000);

      it("an order brings what its page said, though the rate was changed before it was sent", async () => {
        const had = (await balance(page))!;
        const made = await buy(page, basket(shop, ama, [[MUG, 1]]));
        const now = await order(stand, made["id"]);
        expect([num(now["rate_each"] ?? 0), now["rate_by"] ?? null, now["rate_from"] == null ? null : num(now["rate_from"])]).toEqual(rated ? [1, "money", 5] : [0, null, null]);
        await program(stand, { points_each: "3.00" });
        const sent = await send(stand, made["id"]);
        expect((await balance(page))! - had).toBe(Math.floor(num(sent["net"]) * (rated ? 1 : 3)));
        await program(stand, { points_each: "1.00" });
        await giveBack(stand, made["id"], num(sent["total"]).toFixed(2));
        expect(await balance(page)).toBe(had);
      }, 240_000);

      it("an order for gift cards alone brings nothing", async () => {
        const entries = (await stand.rows("offers_points_entries")).length;
        const body = giftOrder(shop, { name: "Ama Boateng", email: ama }, [{ amount: 25, to_name: "Sam", to_email: `sam.${engine}@northline-shoppers.dev` }]) as unknown as OrderBody;
        const quote = await page.quote("gift", "transfer", body);
        const made = (await page.place("gift", "transfer", body, retryKey("gf"), num(quote.order["total"]).toFixed(2))).order;
        await stand.create("payments", { order_id: made["id"], method: "transfer", amount: quote.order["total"], paid_at: new Date().toISOString() });
        if ((await order(stand, made["id"]))["status"] === "awaiting_transfer") await stand.patch("orders", made["id"], { status: "paid" });
        await stand.patch("orders", made["id"], { status: "sent" }).catch(() => undefined);
        expect([(await order(stand, made["id"]))["points_due"] ?? null, (await stand.rows("offers_points_entries")).length]).toEqual([null, entries]);
      }, 120_000);

      it("swaps for a reward, never beyond the balance and never twice for one press; undone, the points are back", async () => {
        await stand.create("offers_points_adjustments", { member_id: (await members())[0]!["id"], points: 120, reason: "A present" });
        expect(await balance(page)).toBe(120);
        const key = retryKey("sw");
        await press(page, { kind: "swap", reward: String(fiveOff["id"]) }, key);
        // The same press sent again: whatever it answers, it counted once.
        await press(page, { kind: "swap", reward: String(fiveOff["id"]) }, key).catch(() => undefined);
        const one = await mine(page);
        expect([one.member!.balance, one.held.map((held) => [held.name, held.points, held.here])]).toEqual([70, [["$5.00 off", 50, true]]]);
        await press(page, { kind: "undo", voucher: one.held[0]!.id });
        const undone = await mine(page);
        expect([undone.member!.balance, undone.held]).toEqual([120, []]);
        for (let i = 0; i < 2; i += 1) await press(page, { kind: "swap", reward: String(fiveOff["id"]) });
        const early = await refusal(press(page, { kind: "swap", reward: String(fiveOff["id"]) }));
        expect([early.refused.status, await balance(page)]).toEqual([409, 20]);
      }, 120_000);

      it("a reward goes on an order as the customer's own, comes back when it is cancelled, and is nobody else's", async () => {
        const [reward] = (await mine(page)).held;
        const held = `held:${reward!.id}`;
        eve = await signedIn(stand, eves, "Eve Lund");
        expect((await refusal(eve.quote("goods", "transfer", basket(shop, eves, [[MUG, 1]], [held])))).refused).toMatchObject({ code: "PUBLIC_WRITE_REFUSED", child: "order_codes", index: 0 });
        const plain = await page.quote("goods", "transfer", basket(shop, ama, [[MUG, 2]]));
        const body = basket(shop, ama, [[MUG, 2]], [held]);
        const quote = await page.quote("goods", "transfer", body);
        expect(num(quote.order["net"])).toBe(num(plain.order["net"]) - 5);
        expect(quote.applied.map((one) => [one.name.includes("$5.00 off"), one.kind, num(one.amount), one.typed])).toEqual([[true, "voucher", 5, true]]);
        const made = await buy(page, body);
        expect((await mine(page)).held).toHaveLength(1);
        await page.after().cancel("mine", idOf(made));
        expect((await mine(page)).held).toHaveLength(2);
        const again = await buy(page, body);
        await send(stand, again["id"]);
        // Points for what was paid of the goods, and a used reward is undone no more.
        const now = 20 + Math.floor(num(quote.order["net"]));
        expect(await balance(page)).toBe(now);
        expect((await refusal(press(page, { kind: "undo", voucher: reward!.id }))).refused.status).toBeGreaterThanOrEqual(400);
        expect(await balance(page)).toBe(now);
      }, 240_000);

      it("Offers switched off: an order with nothing of it is taken and sent, a reward is refused by name, and nobody hears of points", async () => {
        const waits = await buy(page, basket(shop, ama, [[MUG, 1]]));
        const [reward] = (await mine(page)).held;
        ok(await stand.staff.patch("/api/v1/add-ons/offers", { attachedTo: "ecommerce-shop", enabled: false }));
        const plain = await buy(eve, basket(shop, eves, [[MUG, 1]]));
        for (const one of [waits, plain]) expect((await send(stand, one["id"]))["status"]).toBe("shipped");
        const said = await refusal(eve.place("goods", "transfer", basket(shop, eves, [[MUG, 1]], [`held:${reward!.id}`]), retryKey("off"), num(plain["total"]).toFixed(2)));
        expect([said.refused.status, said.refused.reason, said.refused.child]).toEqual([400, "add-on-off", "order_codes"]);
        expect(await (await tab(stand)).points().program()).toBeNull();
        // The row that says points are on is put right by the next look.
        await (await deskOf(stand, robin)).carryPoints();
        expect((await stand.rows("points_rules"))[0]!["points_on"] ?? null).toBeNull();
        ok(await stand.staff.patch("/api/v1/add-ons/offers", { attachedTo: "ecommerce-shop", enabled: true, publicAccess: true }));
        await (await deskOf(stand, robin)).carryPoints();
        expect((await (await tab(stand)).points().program())!.rules.each).toBe(1);
      }, 240_000);

      it("leaves with their own press: the points end, and the desk knows nothing of them", async () => {
        await press(page, { kind: "leave" });
        expect([await balance(page), await owning.customerPoints(ama)]).toEqual([null, null]);
        // From 1.0.62 on the address stays for a while, on a row that is nobody's membership any more.
        for (const one of (await members()).filter((row) => row["email"] === ama)) expect([rated, one["state"], one["name"] ?? null, num(one["balance"])]).toEqual([true, "left", null, 0]);
        await join(page);
        expect(await balance(page)).toBe(0);
      }, 120_000);
    });
  });
});
