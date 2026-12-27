/**
 * THE UPDATE CONTRACT: 0.2.43 WITH ITS OWN VAN AND DELIVERIES 1.0.58, UPDATED IN PLACE, AND THE PEOPLE REMOVED AFTERWARDS.
 *
 * On SQLite, Postgres and MySQL, the released 0.2.43 (`CONTRACT_FROM_0243`) beside the released Deliveries 1.0.58
 * (`CONTRACT_DELIVERIES_1058`: its package from downloads.adminium.dev), with orders packed for the van.
 *
 *   - THIS build is REFUSED beside Deliveries 1.0.58, connected or switched off, with Adminium's own words for it, and
 *     nothing of the shop changes: 0.2.43 goes on;
 *   - Deliveries updated first (the add-ons checkout's), the shop follows, and every order and stop says what it said;
 *   - a customer's removal then reaches the stop of an order made with 0.2.43: by themselves, and by staff;
 *   - somebody removed while 0.2.43 ran is still named on their stop, and the desk can tell them from the others (`in_deliveries`).
 *
 * It runs with `CONTRACT=1` where a built Adminium, the add-ons and both packages are, and says why it skipped otherwise.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { buildManifest } from "../manifest/build.ts";
import { DELIVERIES } from "../manifest/van.ts";
import { addOnBundle, appBundle, earlierBundle, earlierMissing, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, until, type Engine } from "./harness.ts";
import { ADD_ONS, CLOCK, customer, num, shopOf, standUp, yes, type Row, type Shop, type Stand } from "./stand.ts";

const OLD_DELIVERIES = process.env["CONTRACT_DELIVERIES_1058"] ?? "";
const base =
  missing() ??
  [...ADD_ONS, DELIVERIES].map((key) => missingAddOn(key)).find((reason) => reason !== null) ??
  (existsSync(OLD_DELIVERIES) ? null : "CONTRACT_DELIVERIES_1058 is not the released package of Deliveries 1.0.58");
if (base !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the van's removal contract must run here, and cannot: ${base}`);
const why = base ?? earlierMissing("CONTRACT_FROM_0243");
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5520);

/** THIS build under a version later than 0.2.43's, whatever it says today. */
const NEXT = JSON.stringify({ ...buildManifest(), version: "0.2.99" });

interface Checked {
  plan: { checksum: string; installable: boolean; problems: { code: string; message: string }[] };
}

describe.skipIf(why !== null)(`0.2.43 updated, and a removal reaches the van${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let stand: Stand;
      let shop: Shop;
      const people = new Map<string, { email: string; words: string[]; order: Row }>();
      const next = appBundle({ manifest: NEXT });

      const stops = () => stand.rows("deliveries_stops");
      const stopOf = async (order: Row): Promise<Row | undefined> => (await stops()).find((s) => String(s["source_row"]) === String(order["id"]));
      const kept = async (words: string[]) => {
        const all = JSON.stringify(await stops());
        return words.filter((word) => all.includes(word));
      };
      const erase = async (address: string) => {
        const gone = await stand.staff.post("/api/v1/privacy/erase", { address, confirm: address });
        expect(gone.status, JSON.stringify(gone.body).slice(0, 600)).toBe(200);
      };
      const check = async () => ok(await stand.staff.post<Checked>("/api/v1/apps/plan", { key: next.key, version: next.version, connectionId: stand.connectionId })).plan;
      const update = (planChecksum: string) =>
        stand.staff.post<{ to?: string; error?: { code: string; message: string } }>(`/api/v1/apps/ecommerce-shop/update?connectionId=${encodeURIComponent(stand.connectionId)}`, {
          planChecksum,
          publicAccess: true, publicWider: true, roleTables: true,
          version: next.version,
        });
      const installed = async () => ok(await stand.staff.get<{ apps: { key: string; version: string }[] }>("/api/v1/apps")).apps.find((a) => a.key === "ecommerce-shop")?.version;

      beforeAll(async () => {
        const app = earlierBundle(process.env["CONTRACT_FROM_0243"]!);
        expect([app.version, app.from]).toEqual(["0.2.43", "released"]);
        const buffer = readFileSync(OLD_DELIVERIES);
        const deliveries = { buffer, integrity: `sha512-${createHash("sha512").update(buffer).digest("base64")}`, key: DELIVERIES, version: "1.0.58" };
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, "van_removal", { app, addOns: [...ADD_ONS, DELIVERIES], earlier: [deliveries] });
        const standard = (await stand.rows("shipping_services")).find((s) => s["code"] === "standard")!;
        await stand.patch("shipping_services", standard["id"], { own_van: true });
        shop = await shopOf(stand);
        for (const [who, street] of [["before", "801 Birch Way"], ["self", "802 Birch Way"], ["staff", "803 Birch Way"], ["other", "804 Birch Way"]] as const) {
          const [name, email] = [`Uma ${who}x`, `uma.${who}.${engine}@northline-shoppers.dev`];
          const known = await customer(stand, name, email);
          const order = await stand.create("orders", { name, email, customer_id: known["id"], language: "en-US", kind: "goods", pay_method: "transfer", status: "awaiting_transfer", ship_name: name, address_line1: street, city: "Springfield", zip: "97477", region_id: shop.region("OR")["id"], offer_id: shop.offer("standard", "OR")["id"] });
          await stand.create("order_lines", { order_id: order["id"], variant_id: shop.variant("NL-RDG28-SLA")["id"], qty: 1 });
          const { due } = await stand.row("orders", order["id"]);
          await stand.create("payments", { order_id: order["id"], method: "transfer", amount: due, paid_at: new Date(CLOCK + 60_000).toISOString() });
          if ((await stand.row("orders", order["id"]))["status"] !== "paid") await stand.patch("orders", order["id"], { status: "paid" });
          await stand.patch("orders", order["id"], { status: "packed" });
          const words = [name, email, street];
          expect(await kept(words)).toEqual(words);
          const row = await until(async () => {
            const now = await stand.row("orders", order["id"]);
            return num(now["delivery_stage"] ?? 0) === 1 ? now : undefined;
          }, "the stop heard of", 90_000);
          people.set(who, { email, words, order: row });
        }
        const staged = await stand.staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(next.integrity)}`, next.buffer);
        expect([200, 201], JSON.stringify(staged.body).slice(0, 800)).toContain(staged.status);
      }, 900_000);

      afterAll(async () => {
        await stand?.server.stop();
      });

      it("0.2.43 leaves somebody's name on their stop when they are removed", async () => {
        const { email, words } = people.get("before")!;
        await erase(email);
        expect(await kept(words)).toEqual(words);
      });

      it("the shop's update is refused beside Deliveries 1.0.58, switched off too, and nothing changes", async () => {
        const toggle = async (enabled: boolean) => void ok(await stand.staff.patch(`/api/v1/add-ons/${DELIVERIES}`, { enabled, attachedTo: "ecommerce-shop" }));
        const before = JSON.stringify([await stand.rows("orders"), await stops()]);
        for (const on of [true, false]) {
          if (!on) await toggle(false);
          const plan = await check();
          expect([plan.installable, plan.problems.map((p) => p.code)]).toEqual([false, ["PEOPLE_NOT_REACHED"]]);
          expect(plan.problems[0]!.message).toContain("it needs a newer version of Deliveries");
          const reply = await update(plan.checksum);
          expect([reply.status, JSON.stringify(reply.body).includes("PEOPLE_NOT_REACHED")], JSON.stringify(reply.body).slice(0, 800)).toEqual([422, true]);
          if (process.env["CONTRACT_SAY"] === "1") console.info(JSON.stringify([plan.problems, reply.body]));
        }
        await toggle(true);
        expect(await installed()).toBe("0.2.43");
        expect(JSON.stringify([await stand.rows("orders"), await stops()])).toBe(before);
      }, 180_000);

      it("Deliveries first, then the shop: every order and stop is as it was", async () => {
        const before = [await stand.rows("orders"), await stops()];
        const addOn = addOnBundle(DELIVERIES);
        const staged = await stand.staff.post(`/api/v1/add-ons/upload?expectedSha512=${encodeURIComponent(addOn.integrity)}`, addOn.buffer);
        expect([200, 201], JSON.stringify(staged.body).slice(0, 600)).toContain(staged.status);
        const moved = await stand.staff.post<Row>(`/api/v1/add-ons/${DELIVERIES}/update?connectionId=${encodeURIComponent(stand.connectionId)}`, { to: addOn.version, publicAccess: true, publicWider: true });
        expect(moved.status, JSON.stringify(moved.body).slice(0, 1200)).toBe(200);
        const plan = await check();
        expect([plan.installable, plan.problems]).toEqual([true, []]);
        const reply = await update(plan.checksum);
        expect(reply.status, JSON.stringify(reply.body).slice(0, 1500)).toBe(200);
        expect(reply.body.to).toBe(next.version);
        const after = [await stand.rows("orders"), await stops()];
        for (const [at, rows] of before.entries()) for (const row of rows) expect(after[at]!.find((r) => r["id"] === row["id"])).toMatchObject(Object.fromEntries(Object.entries(row).filter(([key]) => key !== "updated_at")));
      }, 300_000);

      it("a removal then reaches the stop of an order made with 0.2.43, by themselves and by staff", async () => {
        const self = people.get("self")!;
        const tab = stand.shopper();
        await tab.signIn(stand.server, self.email);
        const gone = await tab.raw("DELETE", "/api/v1/public/account");
        expect([200, 202, 204], JSON.stringify(gone.body).slice(0, 400)).toContain(gone.status);
        const staff = people.get("staff")!;
        await erase(staff.email);
        for (const one of [self, staff]) {
          expect(await kept(one.words)).toEqual([]);
          expect([(await stopOf(one.order))?.["reference"], (await stand.row("orders", one.order["id"]))["address_line1"]]).toEqual([one.order["number"], one.words[2]]);
        }
      }, 120_000);

      it("somebody removed under 0.2.43 is still named, and marked so for the desk; nobody else's stop is touched", async () => {
        const marks: unknown[] = [];
        for (const who of ["before", "self", "staff", "other"]) {
          const { order, words } = people.get(who)!;
          const row = await stand.row("customers", order["customer_id"]);
          marks.push([who, row["forgotten_at"] !== null, yes(row["in_deliveries"]), (await kept(words)).length]);
        }
        expect(marks).toEqual([["before", true, true, 3], ["self", true, false, 0], ["staff", true, false, 0], ["other", false, true, 3]]);
      });
    });
  });
});
