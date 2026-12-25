/**
 * THE UPDATE CONTRACT: 0.2.41 WITH ORDERS ON THE WAY, UPDATED IN PLACE, FIRST WITHOUT THE VAN AND THEN WITH IT.
 *
 * On SQLite, Postgres and MySQL, 0.2.41 (`CONTRACT_FROM_0241`: a built checkout of that tag, or its released package)
 * with its add-ons and its sample, and an order of each kind before the update: waiting for its money, paid, packed,
 * shipped.
 *
 *   - THIS build, as an operator updates it, no Deliveries on the server: every order keeps what it said, and goes on as
 *     it did — packed, unpacked, shipped with a carrier's number and one e-mail, its address held once it has gone;
 *   - Deliveries installed and connected afterwards, with a manifest that names it: nothing from before becomes a stop;
 *     a service becomes the van's, and the orders bought before that still go by parcel; the next one goes with the van;
 *   - an order with no van service is packed the same on the day Deliveries is there.
 *
 * It runs with `CONTRACT=1` where a built Adminium, the add-ons and 0.2.41 are, and says why it skipped otherwise. Its
 * ports start at `CONTRACT_PORT_BASE` (5500), three an engine.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { buildManifest } from "../manifest/build.ts";
import { DELIVERIES, DELIVERIES_NAMED } from "../manifest/van.ts";
import { addOnBundle, appBundle, earlierBundle, earlierMissing, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, until, type Engine } from "./harness.ts";
import { ADD_ONS, CLOCK, num, shopOf, standUp, yes, type Row, type Shop, type Stand } from "./stand.ts";

const base = missing() ?? [...ADD_ONS, ...(DELIVERIES_NAMED ? [DELIVERIES] : [])].map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? null;
if (base !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the van's update contract must run here, and cannot: ${base}`);
const why = base ?? earlierMissing("CONTRACT_FROM_0241");
/** The first half needs no Deliveries; the second waits for an add-ons checkout that has it. */
const noVan = missingAddOn(DELIVERIES);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5500);

/** THIS build under a version later than 0.2.41's, whatever it says today; and the same with the van, later again. */
const WITHOUT = JSON.stringify({ ...buildManifest({ van: false }), version: "0.2.98" });
const WITH = JSON.stringify({ ...buildManifest(DELIVERIES_NAMED ? {} : { van: true, insteadOf: "live-chat" }), version: "0.2.99" });

describe.skipIf(why !== null)(`0.2.41 updated to the shop's own van${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let stand: Stand;
      let shop: Shop;
      const before = new Map<string, Row>();

      const get = (id: unknown) => stand.row("orders", id);
      const waiting = async (service: string): Promise<Row> => {
        const order = await stand.create("orders", { name: "Ada Hale", email: `ada.up.${engine}@northline-shoppers.dev`, language: "en-US", kind: "goods", pay_method: "transfer", status: "awaiting_transfer", ship_name: "Ada Hale", address_line1: "500 Pine St", city: "Springfield", zip: "97477", region_id: shop.region("OR")["id"], offer_id: shop.offer(service, "OR")["id"] });
        await stand.create("order_lines", { order_id: order["id"], variant_id: shop.variant("NL-MUG-MOS")["id"], qty: 1 });
        return get(order["id"]);
      };
      const pay = async (order: Row): Promise<Row> => {
        await stand.create("payments", { order_id: order["id"], method: "transfer", amount: order["due"], paid_at: new Date(CLOCK + 60_000).toISOString() });
        const row = await get(order["id"]);
        return row["status"] === "paid" ? row : stand.patch("orders", order["id"], { status: "paid" });
      };
      const pack = (order: Row) => stand.patch("orders", order["id"], { status: "packed" });
      const ship = (order: Row) => stand.patch("orders", order["id"], { status: "shipped", carrier: "USPS", tracking: "9400100000000000000009" });
      const shippedMails = async (order: Row) => (await stand.rows("messages")).filter((m) => String(m["order_id"]) === String(order["id"]) && m["kind"] === "order-shipped").length;
      const stops = async (): Promise<Row[]> => stand.rows("deliveries_stops");

      const update = async (manifest: string): Promise<void> => {
        const app = appBundle({ manifest });
        const staged = await stand.staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer);
        expect([200, 201], JSON.stringify(staged.body).slice(0, 800)).toContain(staged.status);
        const plan = ok(await stand.staff.post<{ plan: { checksum: string; installable: boolean; problems: unknown[] } }>("/api/v1/apps/plan", { key: app.key, version: app.version, connectionId: stand.connectionId })).plan;
        expect([plan.installable, plan.problems]).toEqual([true, []]);
        const reply = await stand.staff.post<{ to: string; app: { rules?: { skipped: unknown[] } } }>(`/api/v1/apps/ecommerce-shop/update?connectionId=${encodeURIComponent(stand.connectionId)}`, { planChecksum: plan.checksum, publicAccess: true, publicWider: true, roleGrants: true, roleTables: true });
        expect(reply.status, JSON.stringify(reply.body).slice(0, 1500)).toBe(200);
        expect(JSON.stringify(reply.body.app.rules?.skipped ?? [])).toBe("[]");
        expect(reply.body.to).toBe(app.version);
      };

      beforeAll(async () => {
        const earlier = earlierBundle(process.env["CONTRACT_FROM_0241"]!);
        expect(earlier.version).toBe("0.2.41");
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, "van_update", { app: earlier });
        shop = await shopOf(stand);
        const orders = { open: await waiting("standard"), paid: await pay(await waiting("standard")), packed: await pack(await pay(await waiting("standard"))), back: await pack(await pay(await waiting("standard"))), shipped: await ship(await pack(await pay(await waiting("standard")))) };
        await until(async () => ((await shippedMails(orders.shipped)) === 1 ? true : undefined), "the e-mail of the one shipped before", 60_000);
        for (const [name, order] of Object.entries(orders)) before.set(name, await get(order["id"]));
        await update(WITHOUT);
      }, 900_000);

      afterAll(async () => {
        await stand?.server.stop();
      });

      it("keeps every order as it was, and works the new figures out for it", async () => {
        for (const [name, was] of before) {
          const now = await get(was["id"]);
          expect(Object.fromEntries(Object.keys(was).map((key) => [key, now[key]])), name).toEqual(was);
          expect([yes(now["by_van"]), now["van_receipt"] ?? null, now["delivery_stage"] ?? null, now["van_tells"] ?? null, now["van_order"] ?? null], name).toEqual([false, null, null, null, null]);
          expect([num(now["address_open"]), num(now["in_person"]), num(now["parcel_order"])], name).toEqual([name === "shipped" ? 0 : 1, 0, 1]);
        }
        expect((await stand.rows("shipping_services")).some((s) => yes(s["own_van"]))).toBe(false);
      });

      it("goes on with them as before: packed, unpacked, shipped once and told once, held once gone", async () => {
        const packed = await pack(before.get("paid")!);
        expect(packed["status"]).toBe("packed");
        const back = ok(await stand.staff.patch<{ data: Row }>(`${stand.data("orders")}/${String(before.get("back")!["id"])}`, { values: { status: "paid" }, from: "packed" })).data;
        expect(back["status"]).toBe("paid");
        const shipped = await ship(before.get("packed")!);
        await until(async () => ((await shippedMails(shipped)) > 0 ? true : undefined), "its shipped e-mail", 60_000);
        expect(await shippedMails(shipped)).toBe(1);
        expect(await shippedMails(before.get("shipped")!)).toBe(1);
        for (const gone of [shipped, before.get("shipped")!]) expect((await stand.staff.patch(`${stand.data("orders")}/${String(gone["id"])}`, { values: { address_line1: "1 Other St" } })).status).toBe(403);
        expect((await pay(before.get("open")!))["status"]).toBe("paid");
      });

      it.skipIf(noVan !== null)("Deliveries comes later: nothing from before is a stop, and only what is bought from then on goes with the van", async () => {
        await update(WITH);
        const addOn = addOnBundle(DELIVERIES);
        const staged = await stand.staff.post(`/api/v1/add-ons/upload?expectedSha512=${encodeURIComponent(addOn.integrity)}`, addOn.buffer);
        expect([200, 201], JSON.stringify(staged.body).slice(0, 600)).toContain(staged.status);
        const asked = { key: addOn.key, attachTo: ["ecommerce-shop"], connectionId: stand.connectionId };
        const installed = await stand.staff.post("/api/v1/add-ons", { ...asked, version: addOn.version });
        expect([200, 201], JSON.stringify(installed.body).slice(0, 1500)).toContain(installed.status);
        expect(await stops()).toEqual([]);

        // The owner makes the parcel service the van's: what was bought with it before still goes by parcel.
        const standard = (await stand.rows("shipping_services")).find((s) => s["code"] === "standard")!;
        await stand.patch("shipping_services", standard["id"], { own_van: true });
        const old = await pack(await get(before.get("open")!["id"]));
        expect([old["status"], yes(old["by_van"])]).toEqual(["packed", false]);
        await pack(await get(before.get("back")!["id"]));
        expect(await stops()).toEqual([]);

        const next = await pack(await pay(await waiting("standard")));
        expect(yes(next["by_van"])).toBe(true);
        expect((await stops()).map((s) => [s["reference"], s["line1"]])).toEqual([[next["number"], "500 Pine St"]]);
        // And one by another service is packed and shipped as it always was.
        const other = await ship(await pack(await pay(await waiting("express"))));
        expect([other["status"], (await stops()).length]).toEqual(["shipped", 1]);
      }, 300_000);
    });
  });
});
