/**
 * NORTHLINE'S OWN VAN: an order that Deliveries brings, from the checkout to the door.
 *
 * On each engine, the shop installed with Deliveries beside its four add-ons. Each person signed in as themselves: a
 * shopper at the checkout, the packer and the owner of the shop, the planner and the driver of the van.
 *
 *   - a service is the van's or a pickup, never both; its order knows it goes with the van, and its day;
 *   - PACKED, the order is a stop with its address and its lines (the buyer's own words on a piece left out); UNPACKED
 *     or CANCELLED, it is taken back, its stock too; packed again, it is a second stop;
 *   - a CORRECTED ADDRESS reaches the stop, also after a failed try; an order sent by parcel stays held;
 *   - the order LEARNS that the driver set off, and is shipped by itself, with no second e-mail; that a neighbour took
 *     it; that nobody was there (and nothing else of the order moves); each also when "Drive there" was never pressed;
 *   - what the customer reads on the order's own page;
 *   - Deliveries SWITCHED OFF: every order is packed as before, the van's is caught up with later.
 *
 * The add-on may not be named by the manifest that ships yet (`manifest/van.ts`), so this one names it in the place of
 * another suggestion. It runs with `CONTRACT=1` where a built Adminium and the add-ons, Deliveries among them, are.
 */
import { randomBytes } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { DELIVERIES, HEARD } from "../manifest/van.ts";
import { Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, type Engine } from "./harness.ts";
import { ADD_ONS, ADMIN, CLOCK, customer, goodsOrder, num, place, shopOf, standUp, yes, type Row, type Shop, type Shopper, type Stand } from "./stand.ts";

const why = missing() ?? [...ADD_ONS, DELIVERIES].map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? null;
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the van contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5480);
/** Answers come by way of Adminium's queue, behind the mails of a whole morning. */
const HEARING = 90_000;
const HOUR = 3_600_000;
const iso = (at: number) => new Date(at).toISOString();
const day = (value: unknown) => (value === null || value === undefined ? null : String(value).slice(0, 10));

describe.skipIf(why !== null)(`Northline's own van${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let stand: Stand;
      let shop: Shop;
      let packer: Caller;
      let owner: Caller;
      let planner: Caller;
      let driver: Caller;
      let driverId: string;
      let paying: Shopper;
      let started = 0;
      let rounds = 0;
      const now = () => CLOCK + (Date.now() - started);

      /** Somebody of the shop (its screens only), or of the add-on, signed in as themselves. */
      const hire = async (role: RegExp, who: string, screens: boolean): Promise<{ caller: Caller; id: string }> => {
        const { roles } = ok(await stand.staff.get<{ roles: { id: string; name: string; key?: string }[] }>("/api/v1/roles"));
        const found = roles.find((r) => role.test(r.name));
        if (found === undefined) throw new Error(`no role ${String(role)} among ${roles.map((r) => r.name).join(", ")}`);
        const email = `${who.toLowerCase()}.van.${engine}@northline-staff.dev`;
        const invited = ok(await stand.staff.post<{ user: { id: string }; invite: { token: string } }>("/api/v1/users", { email, name: who, roleIds: [found.id] }), 201);
        const password = `${randomBytes(18).toString("base64url")}Aa1!`;
        ok(await new Caller(stand.server.base, { origin: stand.server.base }).post("/api/v1/auth/password/reset", { token: invited.invite.token, newPassword: password }));
        const caller = new Caller(stand.server.base, { origin: stand.server.base });
        if (screens) await caller.signInToScreens(email, password);
        else await caller.signIn(email, password);
        return { caller, id: invited.user.id };
      };
      const change = (who: Caller, ref: string, id: unknown, values: Row, more: Row = {}) => who.patch<{ data: Row }>(`${stand.data(ref)}/${String(id)}`, { values, ...more });
      const set = async (who: Caller, ref: string, id: unknown, values: Row, more: Row = {}): Promise<Row> => ok(await change(who, ref, id, values, more)).data;
      const make = async (who: Caller, ref: string, values: Row): Promise<Row> => {
        const reply = await who.post<{ data: Row }>(stand.data(ref), { values });
        if (reply.status > 201) throw new Error(`create ${ref}: ${String(reply.status)} ${JSON.stringify(reply.body).slice(0, 800)}`);
        return reply.body.data;
      };
      const get = (order: Row) => stand.row("orders", order["id"]);
      const stopsOf = async (order: Row): Promise<Row[]> => (await stand.rows("deliveries_stops")).filter((s) => String(s["source_row"]) === String(order["id"]) && String(s["source_table"]).endsWith("orders")).sort((a, b) => num(a["id"]) - num(b["id"]));
      const mails = async (order: Row, kind: string) => (await stand.rows("messages")).filter((m) => String(m["order_id"]) === String(order["id"]) && m["kind"] === kind).length;
      const stockOf = async (sku: string): Promise<[number, number, number]> => {
        const link = (await stand.rows("inventory_links")).find((l) => String(l["source_row"] ?? l["source_id"]) === String(shop.variant(sku)["id"]))!;
        const point = (await stand.rows("inventory_stock_points")).find((p) => String(p["item_id"]) === String(link["item_id"]))!;
        return [num(point["on_hand"]), num(point["held"] ?? point["reserved"] ?? 0), num(point["available"])];
      };

      /** What there is most of, for a test that packs many. */
      const plenty = async (): Promise<string> => {
        const [variants, points] = [await stand.rows("variants"), await stand.rows("inventory_stock_points")];
        const free = new Map<string, number>();
        for (const link of await stand.rows("inventory_links")) {
          const sku = variants.find((v) => String(v["id"]) === String(link["source_row"]))?.["sku"];
          if (typeof sku !== "string" || !sku.startsWith("NL-") || sku.startsWith("NL-BTL")) continue;
          free.set(sku, points.filter((p) => String(p["item_id"]) === String(link["item_id"])).reduce((sum, p) => sum + num(p["available"]), 0));
        }
        return [...free].sort((a, b) => b[1] - a[1])[0]![0];
      };

      /** Waits until the order says so, and says what it said last when it never does. */
      const heard = async (order: Row, what: string, is: (row: Row) => boolean): Promise<Row> => {
        const deadline = Date.now() + HEARING;
        for (;;) {
          const row = await get(order);
          if (is(row)) return row;
          if (Date.now() > deadline) throw new Error(`never: ${what}; the order says ${JSON.stringify(Object.fromEntries(["status", "carrier", "van_tells", ...HEARD].map((ref) => [ref, row[ref]])))}`);
          await new Promise((done) => setTimeout(done, 500));
        }
      };
      const staged = (n: number) => (row: Row) => row["delivery_stage"] !== null && num(row["delivery_stage"]) === n;

      /** An order the desk takes over the phone for `service`, with nothing left to pay. */
      const paidOrder = async (service: "van" | "standard", sku = "NL-MUG-MOS", more: Row = {}, qty = 1): Promise<Row> => {
        const order = await stand.create("orders", { name: "Ada Hale", email: `ada.${engine}@northline-shoppers.dev`, language: "en-US", kind: "goods", pay_method: "transfer", status: "awaiting_transfer", ship_name: "Ada Hale", address_line1: "500 Pine St", city: "Springfield", zip: "97477", region_id: shop.region("OR")["id"], offer_id: shop.offer(service, "OR")["id"], ...more });
        await stand.create("order_lines", { order_id: order["id"], variant_id: shop.variant(sku)["id"], qty });
        const { due } = await get(order);
        if (num(due) > 0) await stand.create("payments", { order_id: order["id"], method: "transfer", amount: due, paid_at: iso(now()) });
        const row = await get(order);
        return row["status"] === "paid" ? row : set(stand.staff, "orders", order["id"], { status: "paid" });
      };
      const pack = (order: Row) => set(packer, "orders", order["id"], { status: "packed" }, { from: "paid" });

      /** The office puts stops on a round of the driver's, and lets it out; the driver takes it. */
      const letOut = async (stops: Row[]): Promise<Row> => {
        rounds += 1;
        const vehicle = await make(planner, "deliveries_vehicles", { name: `Van ${String(rounds)}`, plate: `NL ${String(100 + rounds)}` });
        const run = await make(planner, "deliveries_runs", { day: "2026-08-18", vehicle_id: vehicle["id"], driver_id: driverId, starts_at: iso(now()), ends_at: iso(now() + HOUR) });
        for (const [at, stop] of stops.entries()) await set(planner, "deliveries_stops", stop["id"], { run_id: run["id"], position: at + 1, state: "planned" });
        await set(planner, "deliveries_runs", run["id"], { state: "ready" });
        return set(driver, "deliveries_runs", run["id"], { state: "out", left_said_at: iso(now()) });
      };
      const home = async (run: Row): Promise<void> => {
        await set(driver, "deliveries_runs", run["id"], { state: "done", back_said_at: iso(now()) });
        await set(planner, "deliveries_runs", run["id"], { state: "closed", driver_id: null });
      };
      const handOver = (stop: Row, values: Row) => make(driver, "deliveries_handovers", { stop_id: stop["id"], said_at: iso(now()), by_customer: values["kind"] === "door", ...values });
      const failed = async (stop: Row, code: string) => {
        const reason = (await stand.rows("deliveries_fail_reasons")).find((r) => r["code"] === code)!;
        return make(driver, "deliveries_tries", { stop_id: stop["id"], reason_id: reason["id"], said_at: iso(now()) });
      };

      beforeAll(async () => {
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, "van", { addOns: [...ADD_ONS, DELIVERIES] });
        started = Date.now();
        // The owner marks a service as the van's, and gives it a price in the zones it drives to.
        const service = await stand.create("shipping_services", { code: "van", label: "Our own van", own_van: true, transit_min: 1, transit_max: 1, position: 9 });
        for (const zone of await stand.rows("zones")) await stand.create("shipping_offers", { service_id: service["id"], zone_id: zone["id"], price: "4.50" });
        shop = await shopOf(stand);
        paying = await stand.rehearsing();
        packer = (await hire(/^packer$/i, "Piet", true)).caller;
        owner = (await hire(/^owner$/i, "Olga", true)).caller;
        planner = (await hire(/^delivery planner$/i, "Paula", false)).caller;
        ({ caller: driver, id: driverId } = await hire(/^driver$/i, "Dario", false));
      }, 600_000);

      afterAll(async () => {
        await stand?.server.stop();
      });

      it("is a service of its own: the van's or a pickup, never both", async () => {
        const services = await stand.rows("shipping_services");
        const van = services.find((s) => s["code"] === "van")!;
        expect((await change(stand.staff, "shipping_services", van["id"], { pickup: true })).status).toBe(403);
        const pickup = await stand.create("shipping_services", { code: "fetch", label: "Fetch it", pickup: true });
        expect((await change(stand.staff, "shipping_services", pickup["id"], { own_van: true })).status).toBe(403);
        ok(await change(stand.staff, "shipping_services", pickup["id"], { active: false }));
        expect((await stand.staff.post(stand.data("shipping_services"), { values: { code: "both", label: "Both", pickup: true, own_van: true } })).status).toBe(403);
        const seen = await stand.shopper().list("ecommerce_shop_shipping_services");
        expect(seen.filter((s) => yes(s["own_van"])).map((s) => s["code"])).toEqual(["van"]);
        expect((await stand.shopper().list("ecommerce_shop_shipping_offers")).filter((o) => yes(o["own_van"])).length).toBeGreaterThan(0);
      });

      it("is bought at the checkout, its price and its day told before paying", async () => {
        const who = { name: "Vera Hale", email: `vera.${engine}@northline-shoppers.dev` };
        const made = await place(paying, stand.placeRef("goods", "online"), goodsOrder(shop, who, "OR", "van", [["NL-MUG-MOS", 1]]));
        expect(made.status, JSON.stringify(made.body).slice(0, 800)).toBe(201);
        const placed = made.body.data;
        expect([yes(placed["by_van"]), num(placed["shipping"]), (await get(placed))["service_label"]]).toEqual([true, 4.5, "Our own van"]);
        // Ready today (before two), and the van drives the next of its days: Wednesday.
        expect(day(placed["est_van_day"])).toBe("2026-08-19");
        await stand.payDemo(made.body.payUrl!);
        const paid = await heard(placed, "paid", (row) => row["status"] === "paid");
        expect(day(paid["van_day"])).toBe("2026-08-19");
        expect(await stopsOf(paid)).toEqual([]);
      });

      it("goes to the office when it is packed, with where to and what; and says so on the order", async () => {
        const order = await paidOrder("van");
        expect(yes(order["by_van"])).toBe(true);
        await pack(order);
        const stops = await stopsOf(order);
        expect(stops).toHaveLength(1);
        expect(stops[0]).toMatchObject({ reference: order["number"], state: "waiting", name: "Ada Hale", line1: "500 Pine St", postcode: "97477", town: "Springfield", country: "US" });
        expect(day(stops[0]!["wanted_day"])).toBe("2026-08-19");
        const items = (await stand.rows("deliveries_stop_items")).filter((i) => String(i["stop_id"]) === String(stops[0]!["id"]));
        const [line] = (await stand.rows("order_lines")).filter((l) => String(l["order_id"]) === String(order["id"]));
        expect(items.map((i) => [i["name"], num(i["quantity"])])).toEqual([[line!["product_name"], 1]]);
        const told = await heard(order, "that it waits for a round", staged(1));
        expect([told["delivery_state"], told["status"], num(told["van_tells"])]).toEqual(["waiting", "packed", 1]);
      });

      it("leaves an order that goes by parcel as it always was", async () => {
        const order = await paidOrder("standard");
        await pack(order);
        expect(await stopsOf(order)).toEqual([]);
        await set(packer, "orders", order["id"], { status: "shipped", carrier: "USPS", tracking: "9400100000000000000001" });
        const shipped = await get(order);
        expect([yes(shipped["by_van"]), shipped["van_receipt"] ?? null, shipped["van_tells"] ?? null, num(shipped["address_open"])]).toEqual([false, null, null, 0]);
        await heard(order, "its shipped e-mail", () => true);
        const deadline = Date.now() + 20_000;
        while ((await mails(order, "order-shipped")) === 0 && Date.now() < deadline) await new Promise((done) => setTimeout(done, 250));
        expect(await mails(order, "order-shipped")).toBe(1);
        // Gone with a carrier: its address is history, for everybody.
        for (const who of [owner, stand.staff]) expect((await change(who, "orders", order["id"], { address_line1: "1 Other St" })).status).toBe(403);
      });

      it("comes back when it is unpacked, and is a second stop when it is packed again, its stock taken once", async () => {
        const before = await stockOf("NL-RDG28-SLA");
        const order = await paidOrder("van", "NL-RDG28-SLA");
        await pack(order);
        expect((await stockOf("NL-RDG28-SLA"))[0]).toBe(before[0] - 1);
        await heard(order, "the stop", staged(1));
        const back = await set(packer, "orders", order["id"], { status: "paid" }, { from: "packed" });
        expect([back["status"], back["packed_at"] ?? null, day(back["van_day"])]).toEqual(["paid", null, "2026-08-19"]);
        expect((await stopsOf(order)).map((s) => s["state"])).toEqual(["withdrawn"]);
        const told = await heard(order, "that it was taken back", staged(0));
        expect([told["delivery_state"], told["van_tells"] ?? null]).toEqual(["withdrawn", null]);
        await pack(order);
        expect((await stopsOf(order)).map((s) => s["state"])).toEqual(["withdrawn", "waiting"]);
        expect((await stockOf("NL-RDG28-SLA"))[0]).toBe(before[0] - 1);
        await heard(order, "the second stop", staged(1));
        // Paid once, and told so once.
        expect(await mails(order, "order-paid")).toBeLessThanOrEqual(1);
      });

      it("is taken back by the owner's cancel, and by nobody's typing", async () => {
        const order = await paidOrder("van");
        await pack(order);
        await set(owner, "orders", order["id"], { status: "cancelled", cancel_reason: "stock" });
        expect((await stopsOf(order)).map((s) => s["state"])).toEqual(["withdrawn"]);
        const other = await paidOrder("van");
        for (const who of [packer, owner]) {
          for (const values of [{ delivery_state: "delivered" }, { delivery_stage: 4 }, { van_receipt: 1 }, { delivery_note: "door" }, { by_van: false }]) expect((await change(who, "orders", other["id"], values as Row)).status, JSON.stringify(values)).toBeGreaterThanOrEqual(400);
        }
      });

      it("is shipped by itself when the driver sets off for its door, and nobody is told twice", async () => {
        const order = await paidOrder("van");
        await pack(order);
        const [stop] = await stopsOf(order);
        await heard(order, "the stop", staged(1));
        const run = await letOut([stop!]);
        const onVan = await heard(order, "that it is on the van", staged(2));
        expect([onVan["status"], num(onVan["address_open"])]).toEqual(["packed", 1]);
        // Corrected while the van is out, before the driver sets off for it.
        await set(owner, "orders", order["id"], { address_line1: "2 Mill Ln" });
        expect((await stopsOf(order)).map((s) => [s["line1"], s["state"]])).toEqual([["2 Mill Ln", "planned"]]);
        await set(driver, "deliveries_stops", stop!["id"], { state: "on_way", on_way_said_at: iso(now()) });
        const shipped = await heard(order, "shipped by itself", (row) => row["status"] === "shipped");
        expect([shipped["carrier"], num(shipped["delivery_stage"]), num(shipped["address_open"])]).toEqual(["Our own van", 3, 0]);
        expect(shipped["shipped_at"]).not.toBeNull();
        // The driver is under way to the old address: it is too late to correct it, and to take it back.
        expect((await change(owner, "orders", order["id"], { address_line1: "3 Mill Ln" })).status).toBe(403);
        expect((await change(packer, "orders", order["id"], { status: "paid" }, { from: "shipped" })).status).toBeGreaterThanOrEqual(400);
        await handOver(stop!, { kind: "neighbour", to_name: "Kolbe" });
        const delivered = await heard(order, "delivered", staged(4));
        expect([delivered["delivery_state"], delivered["delivery_note"], num(delivered["delivery_how"]), delivered["status"]]).toEqual(["delivered", "neighbour", 2, "shipped"]);
        expect(delivered["delivered_at"]).not.toBeNull();
        await home(run);
        await new Promise((done) => setTimeout(done, 2_000));
        expect(await mails(order, "order-shipped")).toBe(0);
      });

      it("learns it was delivered when the driver never said \"Drive there\"", async () => {
        const order = await paidOrder("van");
        await pack(order);
        const [stop] = await stopsOf(order);
        const run = await letOut([stop!]);
        await handOver(stop!, { kind: "left", left_where: "Garage door" });
        const row = await heard(order, "shipped and delivered", (o) => o["status"] === "shipped" && staged(4)(o));
        expect([num(row["delivery_how"]), row["carrier"], await mails(order, "order-shipped")]).toEqual([3, "Our own van", 0]);
        await home(run);
      });

      it("learns that only some of it was handed over", async () => {
        const order = await paidOrder("van", "NL-MUG-SLA", {}, 3);
        await pack(order);
        const [stop] = await stopsOf(order);
        const run = await letOut([stop!]);
        const [item] = (await stand.rows("deliveries_stop_items")).filter((i) => String(i["stop_id"]) === String(stop!["id"]));
        await set(driver, "deliveries_stop_items", item!["id"], { short: 1 });
        await handOver(stop!, { kind: "door" });
        const row = await heard(order, "that only some of it came", (o) => o["status"] === "shipped" && staged(4)(o));
        expect([row["delivery_state"], row["delivery_note"], num(row["delivery_how"])]).toEqual(["delivered", "2/3", 6]);
        await home(run);
      });

      it("learns it was not delivered, and decides nothing: the money and the order stay staff's", async () => {
        const order = await paidOrder("van");
        await pack(order);
        const [stop] = await stopsOf(order);
        const run = await letOut([stop!]);
        const before = await get(order);
        await failed(stop!, "nobody_there");
        const row = await heard(order, "not delivered", (o) => o["status"] === "shipped" && staged(5)(o));
        expect([row["delivery_state"], row["delivery_note"], num(row["delivery_how"])]).toEqual(["failed", "nobody_there", 5]);
        for (const kept of ["paid", "due", "refunded", "total"]) expect(num(row[kept]), kept).toBe(num(before[kept]));
        // The office brings it again, to the address the customer corrects.
        await set(owner, "orders", order["id"], { address_line1: "9 Hill Rd" });
        expect((await stopsOf(order)).at(-1)).toMatchObject({ line1: "9 Hill Rd" });
        await home(run);
      });

      it("shows its customer where the van is, and never the shop's own words for it", async () => {
        const who = { name: "Cleo Hale", email: `cleo.${engine}@northline-shoppers.dev` };
        const known = await customer(stand, who.name, who.email);
        const order = await paidOrder("van", "NL-MUG-MOS", { ...who, customer_id: known["id"] });
        await pack(order);
        const [stop] = await stopsOf(order);
        const run = await letOut([stop!]);
        await heard(order, "on the van", staged(2));
        const tab = stand.shopper();
        await tab.signIn(stand.server, who.email);
        const mine = async () => (await tab.list("ecommerce_shop_orders_verified")).find((o) => o["number"] === order["number"])!;
        const seen = await mine();
        expect([yes(seen["by_van"]), num(seen["delivery_stage"]), day(seen["van_day"])]).toEqual([true, 2, "2026-08-19"]);
        for (const kept of ["delivery_note", "delivery_state", "van_receipt", "staff_note"]) expect(kept in seen, kept).toBe(false);
        // A reason the shop wrote for itself: the customer reads that it was not delivered, not why.
        const own = await make(planner, "deliveries_fail_reasons", { name: "Dog in the yard", again: true });
        await make(driver, "deliveries_tries", { stop_id: stop!["id"], reason_id: own["id"], said_at: iso(now()) });
        const row = await heard(order, "not delivered", staged(5));
        expect(row["delivery_note"]).toBe("Dog in the yard");
        const after = await mine();
        expect([num(after["delivery_stage"]), after["delivery_how"] ?? null, JSON.stringify(after).includes("Dog")]).toEqual([5, null, false]);
        await home(run);
      });

      it("handed over all the same after it was unpacked, is staff's to mark as handed over", async () => {
        const order = await paidOrder("van");
        await pack(order);
        const [stop] = await stopsOf(order);
        const run = await letOut([stop!]);
        await heard(order, "on the van", staged(2));
        await set(packer, "orders", order["id"], { status: "paid" }, { from: "packed" });
        await heard(order, "that it is stopped", staged(0));
        await handOver(stop!, { kind: "door" });
        const row = await heard(order, "handed over all the same", staged(4));
        expect([row["status"], num(row["in_person"])]).toEqual(["paid", 1]);
        expect((await set(packer, "orders", order["id"], { status: "handed" }, { from: "paid" }))["status"]).toBe("handed");
        await home(run);
      });

      it("somebody has their details removed: by themselves, by the shop's owner, by an administrator, with Deliveries switched off; and nobody else's stop is touched", async () => {
        const toggle = async (enabled: boolean) => void ok(await stand.staff.patch(`/api/v1/add-ons/${DELIVERIES}`, { enabled, attachedTo: "ecommerce-shop" }));
        /** Every word Deliveries still has of somebody, over the tables a stop writes to. */
        const kept = async (words: string[]): Promise<string[]> => {
          const all = JSON.stringify(await Promise.all(["stops", "stop_items", "handovers", "tries"].map((table) => stand.rows(`deliveries_${table}`))));
          return words.filter((word) => all.includes(word));
        };
        const erase = async (who: Caller, address: string) => {
          const gone = await who.post<{ data: unknown }>("/api/v1/privacy/erase", { address, confirm: address });
          expect(gone.status, JSON.stringify(gone.body).slice(0, 600)).toBe(200);
        };
        type End = "waiting" | "planned" | "door" | "neighbour" | "failed";
        type Way = "self" | "owner" | "admin" | "off";
        let count = 0;
        const sku = await plenty();
        /** An order of somebody new, packed, and driven as far as `end`. */
        const driven = async (end: End) => {
          count += 1;
          const [name, street] = [`Vera Quint${String(count)}x`, `${String(710 + count)} Birch Way`];
          const who = { name, email: `gone.${String(count)}.${engine}@northline-shoppers.dev` };
          const known = await customer(stand, who.name, who.email);
          const order = await paidOrder("van", sku, { ...who, customer_id: known["id"], ship_name: name, address_line1: street });
          await pack(order);
          await heard(order, "its stop", staged(1));
          const [stop] = await stopsOf(order);
          const words = [name, who.email, street];
          let run: Row | null = null;
          if (end === "planned") {
            // On a round the office has not let out yet.
            const later = await make(planner, "deliveries_runs", { day: "2026-08-19", starts_at: iso(now() + 24 * HOUR), ends_at: iso(now() + 25 * HOUR) });
            await set(planner, "deliveries_stops", stop!["id"], { run_id: later["id"], position: 1, state: "planned" });
          } else if (end !== "waiting") {
            run = await letOut([stop!]);
            if (end === "door") await handOver(stop!, { kind: "door", to_name: name });
            if (end === "neighbour") {
              await handOver(stop!, { kind: "neighbour", to_name: `Nils Nextdoor${String(count)}x`, left_where: `Flat ${String(900 + count)}x` });
              words.push(`Nils Nextdoor${String(count)}x`, `Flat ${String(900 + count)}x`);
            }
            if (end === "failed") await failed(stop!, "nobody_there");
            // …and turned to Shipped by itself, so that nothing but the removal moves it from here on.
            await heard(order, end, (row) => staged(end === "failed" ? 5 : 4)(row) && row["status"] === "shipped");
            await home(run);
          }
          return { order, stop: (await stopsOf(order))[0]!, words, email: who.email };
        };

        const other = await driven("neighbour");
        const cases: [Way, End][] = [["self", "waiting"], ["self", "planned"], ["self", "neighbour"], ["owner", "door"], ["owner", "failed"], ["admin", "neighbour"], ["admin", "planned"], ["off", "door"]];
        for (const [way, end] of cases) {
          const { order, stop, words, email } = await driven(end);
          const said = `${way}, ${end}`;
          expect(await kept(words), said).toEqual(words);
          const before = await get(order);
          if (way === "off") await toggle(false);
          try {
            if (way === "self") {
              const tab = stand.shopper();
              await tab.signIn(stand.server, email);
              const gone = await tab.raw("DELETE", "/api/v1/public/account");
              expect([200, 202, 204], JSON.stringify(gone.body).slice(0, 400)).toContain(gone.status);
            } else await erase(way === "owner" ? owner : stand.staff, email);
          } finally {
            if (way === "off") await toggle(true);
          }
          expect(await kept(words), said).toEqual([]);
          // That there was a stop, its number and how it ended stay, and the order as the law has it kept.
          const [now] = await stopsOf(order);
          expect([now!["id"], now!["state"], now!["reference"], now!["run_id"] ?? null], said).toEqual([stop["id"], stop["state"], order["number"], stop["run_id"] ?? null]);
          expect((await stand.rows("deliveries_stop_items")).filter((item) => String(item["stop_id"]) === String(stop["id"])).length, said).toBe(1);
          const after = await get(order);
          for (const ref of ["number", "status", "total", "ship_name", "address_line1", "delivery_stage"]) expect(after[ref], `${said}: ${ref}`).toEqual(before[ref]);
        }
        expect(await kept(other.words)).toEqual(other.words);
      }, 900_000);

      it("an order packed after its customer was removed is a stop with the order's address: the desk can tell by when it was packed", async () => {
        const who = { name: "Yara Quint", email: `yara.gone.${engine}@northline-shoppers.dev` };
        const known = await customer(stand, who.name, who.email);
        const order = await paidOrder("van", await plenty(), { ...who, customer_id: known["id"], ship_name: who.name, address_line1: "14 Birch Way" });
        ok(await stand.staff.post("/api/v1/privacy/erase", { address: who.email, confirm: who.email }));
        await pack(order);
        const row = await heard(order, "its stop", staged(1));
        expect((await stopsOf(order)).map((s) => s["line1"])).toEqual(["14 Birch Way"]);
        const forgotten = (await stand.row("customers", known["id"]))["forgotten_at"];
        expect(Date.parse(String(row["packed_at"])), `${String(row["packed_at"])} and ${String(forgotten)}`).toBeGreaterThan(Date.parse(String(forgotten)));
      }, 180_000);

      it("packs every order while Deliveries is switched off, and catches up when it is back", async () => {
        const toggle = async (enabled: boolean) => void ok(await stand.staff.patch(`/api/v1/add-ons/${DELIVERIES}`, { enabled, attachedTo: "ecommerce-shop" }));
        const [van, parcel, stands] = [await paidOrder("van"), await paidOrder("standard"), await paidOrder("van")];
        await pack(stands);
        await heard(stands, "its stop", staged(1));
        /** What the checkout goes by: a service of the van's is offered only while this says yes. */
        const present = async () => ok(await stand.staff.get<{ addOns?: Record<string, { present?: boolean }> }>("/apps/ecommerce-shop/customer/surface-config.json")).addOns?.[DELIVERIES]?.present ?? false;
        expect(await present()).toBe(true);
        await toggle(false);
        try {
          // An address is put right on any order Deliveries has nothing on: packed or not, by parcel or with the van.
          for (const order of [parcel, van]) await set(owner, "orders", order["id"], { address_line1: "7 Oak St" });
          await pack(parcel);
          await pack(van);
          for (const order of [parcel, van]) expect((await set(owner, "orders", order["id"], { address_line1: "9 Elm St" }))["address_line1"]).toBe("9 Elm St");
          // The one with a stop would leave the driver at the old door: refused by name, and it goes on otherwise.
          const held = await change(owner, "orders", stands["id"], { address_line1: "9 Elm St" });
          expect([held.status, held.body]).toMatchObject([409, { error: { code: "POSTING_REFUSED", details: { reason: "add-on-holds", name: "Deliveries", cause: "off" } } }]);
          expect((await get(stands))["address_line1"]).toBe("500 Pine St");
          expect(await stopsOf(van)).toEqual([]);
          expect((await get(van))["delivery_stage"] ?? null).toBeNull();
          expect(await present()).toBe(false);
        } finally {
          await toggle(true);
        }
        ok(await stand.staff.post("/api/v1/ledgers/deliveries/stops/catch-up", { connectionId: stand.connectionId }));
        await heard(van, "the stop that was missed", staged(1));
        expect((await stopsOf(van)).map((s) => s["line1"])).toEqual(["9 Elm St"]);
        expect(await stopsOf(parcel)).toEqual([]);
        await set(owner, "orders", stands["id"], { address_line1: "9 Elm St" });
        expect((await stopsOf(stands)).map((s) => [s["state"], s["line1"]])).toEqual([["waiting", "9 Elm St"]]);
      });

      it("is paid, packed, unpacked and cancelled while Deliveries is switched off, two days after it was placed", async () => {
        const toggle = async (enabled: boolean) => void ok(await stand.staff.patch(`/api/v1/add-ons/${DELIVERIES}`, { enabled, attachedTo: "ecommerce-shop" }));
        const buy = async (name: string, service: "van" | "standard"): Promise<Row> => {
          const who = { name: `${name} Brandt`, email: `${name.toLowerCase()}.off.${engine}@northline-shoppers.dev` };
          await customer(stand, who.name, who.email);
          const tab = stand.shopper();
          await tab.signIn(stand.server, who.email);
          const made = await place(tab, stand.placeRef("goods", "transfer"), goodsOrder(shop, who, "OR", service, [["NL-MUG-MOS", 1]]));
          expect(made.status, JSON.stringify(made.body).slice(0, 600)).toBe(201);
          return made.body.data;
        };
        const stands = await paidOrder("van");
        await pack(stands);
        const orders = [await buy("Una", "van"), await buy("Ugo", "van"), await buy("Uli", "standard")];
        expect(day((await get(orders[0]!))["van_day"])).toBe("2026-08-19");
        const thursday = Date.parse("2026-08-20T19:00:00Z");
        await stand.server.setClock(thursday);
        started = Date.now() - (thursday - CLOCK);
        await stand.staff.signIn(ADMIN.email, ADMIN.password);
        await toggle(false);
        try {
          for (const order of orders) {
            await stand.create("payments", { order_id: order["id"], method: "transfer", amount: order["due"], paid_at: iso(now()) });
            expect((await set(stand.staff, "orders", order["id"], { status: "paid" }))["status"]).toBe("paid");
          }
          // The van's day moves with the payment: what Deliveries is told changes, and the save is not held up by it.
          expect(day((await get(orders[0]!))["van_day"])).toBe("2026-08-21");
          for (const order of orders) expect((await set(stand.staff, "orders", order["id"], { status: "packed" }, { from: "paid" }))["status"]).toBe("packed");
          expect((await set(stand.staff, "orders", orders[0]!["id"], { status: "paid" }, { from: "packed" }))["status"]).toBe("paid");
          expect((await set(stand.staff, "orders", orders[0]!["id"], { status: "cancelled", cancel_reason: "stock" }))["status"]).toBe("cancelled");
          expect((await set(stand.staff, "orders", stands["id"], { status: "cancelled", cancel_reason: "stock" }))["status"]).toBe("cancelled");
          // Nor is the removal of a customer (their orders are kept, as ever).
          const address = `ugo.off.${engine}@northline-shoppers.dev`;
          const gone = await stand.staff.post<{ data: unknown }>("/api/v1/privacy/erase", { address, confirm: address });
          expect(gone.status, JSON.stringify(gone.body).slice(0, 600)).toBe(200);
        } finally {
          await toggle(true);
        }
        ok(await stand.staff.post("/api/v1/ledgers/deliveries/stops/catch-up", { connectionId: stand.connectionId }));
        // The one packed before is taken back, the one cancelled in between never gets a stop.
        expect((await stopsOf(stands)).map((s) => s["state"])).toEqual(["withdrawn"]);
        expect(await stopsOf(orders[0]!)).toEqual([]);
      }, 240_000);
    });
  });
});
