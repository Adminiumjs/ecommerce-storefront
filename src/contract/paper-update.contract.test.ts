/**
 * 0.2.48 UPDATED BESIDE AN INVENTORY FROM BEFORE IT KEPT AN ORDER'S NAME.
 *
 * On SQLite, Postgres and MySQL, the released 0.2.48 (`CONTRACT_FROM_0248`)
 * with an Inventory older than 1.0.65 (`CONTRACT_OLD_ADD_ONS_REPO`), updated to
 * this build with the add-on left as it is:
 *
 *   - the plan of the update says which Inventory the shop needs;
 *   - every order keeps what it said, and the receipt's figures are worked out
 *     for the ones already there;
 *   - orders go on. The older Inventory is asked nothing, and what was sold
 *     meanwhile is counted once it is updated, each movement naming its order;
 *   - a customer's receipt for an order still waiting for its money, which
 *     0.2.48 gave to whoever asked by hand, is there no more.
 */
import { readFileSync } from "node:fs";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { addOnBundle, appBundle, earlierBundle, earlierMissing, ENGINES, missing, missingAddOn, ok, OLD_ADD_ONS_REPO, PORTS_PER_ENGINE, type Engine, until } from "./harness.ts";
import { ADD_ONS, goodsOrder, num, place, PREFIX, receiptsOf, shopOf, standUp, type Row, type Shop, type Shopper, type Stand } from "./stand.ts";

const older = (version: string) => version.split(".").map(Number).reduce((sum, part) => sum * 1000 + part, 0) < 1_000_065;
const base =
  missing() ??
  ADD_ONS.map((key) => missingAddOn(key)).find((reason) => reason !== null) ??
  (OLD_ADD_ONS_REPO === "" ? "CONTRACT_OLD_ADD_ONS_REPO is not set" : missingAddOn("inventory", OLD_ADD_ONS_REPO)) ??
  (older(addOnBundle("inventory", OLD_ADD_ONS_REPO).version) ? null : "the Inventory in CONTRACT_OLD_ADD_ONS_REPO is not older than 1.0.65") ??
  earlierMissing("CONTRACT_FROM_0248");
if (base !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the update contract from 0.2.48 must run here, and cannot: ${base}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 4960) + 410;
const SKU = "NL-MUG-MOS";
const cents = (value: unknown) => Math.round(num(value ?? 0) * 100);

interface Plan {
  installable: boolean;
  checksum: string;
  addOns?: { key: string; state?: string; problems?: { code: string; message: string }[] }[];
}

describe.skipIf(base !== null)(`0.2.48 with an older Inventory, updated${base === null ? "" : ` — skipped: ${base}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let stand: Stand;
      let shop: Shop;
      let tab: Shopper;
      let before: Row[];
      const person = (name: string) => ({ name: `${name} Okafor`, email: `${name.toLowerCase()}.${engine}@northline-shoppers.dev` });
      const buy = async (name: string) => {
        const made = await place(tab, stand.placeRef("goods", "online"), goodsOrder(shop, person(name), "OR", "standard", [[SKU, 1]]));
        expect(made.status, JSON.stringify(made.body).slice(0, 800)).toBe(201);
        return { id: made.body.data["id"], payUrl: made.body.payUrl!, session: made.body.link!.session };
      };
      const packed = async (one: { id: unknown; payUrl: string }) => {
        await stand.payDemo(one.payUrl);
        await until(async () => ((await stand.row("orders", one.id))["status"] === "paid" ? true : undefined), "the order paid", 60_000);
        await stand.patch("orders", one.id, { status: "packed" });
      };
      const receipt = (one: { id: unknown; session: string | null }) => {
        const by = stand.shopper("link");
        by.session = one.session;
        return by.raw<{ id: string }>("POST", "/api/v1/public/documents/render", { kind: "receipt", ref: `${PREFIX}orders_claimed`, id: one.id, locale: "en-US" });
      };
      const onHand = async () => {
        const link = (await stand.rows("inventory_links")).find((one) => String(one["source_row"]) === String(shop.variant(SKU)["id"]) && String(one["source_table"]).endsWith("variants"))!;
        return num((await stand.rows("inventory_stock_points")).find((one) => String(one["item_id"]) === String(link["item_id"]))!["on_hand"]);
      };

      beforeAll(async () => {
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, "paper_up", { app: earlierBundle(process.env["CONTRACT_FROM_0248"]!), earlier: [addOnBundle("inventory", OLD_ADD_ONS_REPO)] });
        shop = await shopOf(stand);
        tab = await stand.rehearsing();
      }, 900_000);
      afterAll(async () => {
        await stand?.server.stop();
      });

      it("says in the plan which Inventory it needs, and keeps every order, the receipt's figures worked out for each", async () => {
        // What 0.2.48 did: a receipt for an order nobody had paid yet, asked for by hand.
        const waiting = await buy("Ada");
        expect([200, 201]).toContain((await receipt(waiting)).status);
        before = await stand.rows("orders");
        // Until the release raises it, this build has the version it updates: it goes in as the next one.
        const manifest = JSON.parse(readFileSync(new URL("../../manifest.json", import.meta.url), "utf8")) as { version: string };
        const app = appBundle({ manifest: JSON.stringify({ ...manifest, version: manifest.version === "0.2.48" ? "0.2.49" : manifest.version }) });
        expect([200, 201]).toContain((await stand.staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer)).status);
        const { plan } = ok(await stand.staff.post<{ plan: Plan }>("/api/v1/apps/plan", { key: app.key, version: app.version, connectionId: stand.connectionId }));
        const said = plan.addOns!.find((one) => one.key === "inventory")!;
        expect([said.state, said.problems?.map((one) => one.code)]).toEqual(["outdated", ["ADD_ON_OUT_OF_RANGE"]]);
        expect(said.problems![0]!.message).toContain("1.0.65");
        const asked: string[] = [];
        const yes: Record<string, true> = {};
        for (;;) {
          const reply = await stand.staff.post<{ error?: { details?: { reason?: string } } }>("/api/v1/apps/ecommerce-shop/update", { planChecksum: plan.checksum, publicAccess: true, ...yes });
          if (reply.status === 200) break;
          const reason = String(reply.body.error?.details?.reason);
          const answer = { ROLE_GRANTS_ADDED: "roleGrants", ROLE_TABLES_WIDER: "roleTables", PUBLIC_WIDER: "publicWider" }[reason];
          expect(answer !== undefined && asked.length < 4, JSON.stringify(reply.body).slice(0, 1500)).toBe(true);
          asked.push(reason);
          yes[answer!] = true;
        }
        console.info(`[update from 0.2.48, ${engine}] the plan says: ${said.problems![0]!.message}; the operator is asked: ${asked.join(", ") || "nothing"}`);
        const after = await stand.rows("orders");
        expect(after).toHaveLength(before.length);
        for (const row of before) expect(after.find((one) => one["id"] === row["id"]), String(row["number"])).toMatchObject(Object.fromEntries(Object.entries(row).filter(([key]) => key !== "updated_at")));
        for (const one of after) {
          const rows = cents(one["receipt_goods"]) + cents(one["receipt_ship"]) + cents(one["books_tax"]);
          expect([one["receipt_goods"] == null, rows - cents(one["discount"])], String(one["number"])).toEqual([false, cents(one["total"])]);
        }
        const next = await buy("Bea");
        expect([403, 404]).toContain((await receipt(next)).status);
        expect(await receiptsOf(stand, next.id)).toEqual([]);
      }, 600_000);

      it("sells on beside the older Inventory, and has it counted once that is updated, by the order's name", async () => {
        const start = await onHand();
        const meanwhile = await buy("Cleo");
        await packed(meanwhile);
        console.info(`[older inventory, ${engine}] on hand ${String(start)} before, ${String(await onHand())} after an order was packed`);
        const newer = addOnBundle("inventory");
        expect([200, 201]).toContain((await stand.staff.post(`/api/v1/add-ons/upload?expectedSha512=${encodeURIComponent(newer.integrity)}`, newer.buffer)).status);
        const planned = ok(await stand.staff.post<{ checksum?: string }>("/api/v1/add-ons/inventory/update/plan", { to: newer.version }));
        const reply = await stand.staff.post("/api/v1/add-ons/inventory/update", { to: newer.version, ...(planned.checksum === undefined ? {} : { planChecksum: planned.checksum }), publicAccess: true, publicWider: true, roleTables: true });
        expect(reply.status, JSON.stringify(reply.body).slice(0, 1500)).toBe(200);
        await until(async () => ((await onHand()) === start - 1 ? true : undefined), "the order that waited is counted", 180_000);
        await packed(await buy("Dora"));
        expect(await onHand()).toBe(start - 2);
        const named = (await stand.rows("inventory_movements")).filter((one) => one["source_table"] === "ecommerce-shop:orders").map((one) => String(one["source_row"]));
        expect(named).toContain(String(meanwhile.id));
      }, 600_000);
    });
  });
});
