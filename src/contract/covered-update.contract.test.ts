/**
 * THE UPDATE CONTRACT: 0.2.41 WITH ORDERS THAT WAIT WITH NOTHING LEFT TO PAY, UPDATED IN PLACE.
 *
 * On SQLite, Postgres and MySQL, 0.2.41 (`CONTRACT_FROM_0241`: a built checkout of that tag, or its released package)
 * with its add-ons and its sample. Before the update: an order to pay by bank transfer and one to pay online, each paid
 * in full by a gift card and still waiting; one paid in part; one with nothing paid; and one that was cancelled as not
 * paid in time although its card had paid it. Updated to THIS build:
 *
 *   - within minutes the two that wait are paid, their receipts go out, and no clock cancels them;
 *   - the other two wait for the rest, to the day they had, and say the same as before;
 *   - the cancelled one stays as it is: its card has its money, and the desk finds it;
 *   - the packer, invited before the update, reads the stock Inventory counts.
 *
 * It runs with `CONTRACT=1` where a built Adminium, the add-ons and 0.2.41 are, and says why it skipped otherwise.
 */
import { randomBytes } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { buildManifest } from "../manifest/build.ts";
import { appBundle, Caller, earlierBundle, earlierMissing, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, until, type Engine } from "./harness.ts";
import { ADD_ONS, ADMIN, customer, goodsOrder, num, place, shopOf, standUp, type Row, type Shop, type Stand } from "./stand.ts";

const base = missing() ?? ADD_ONS.map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? null;
if (base !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the covered orders' update contract must run here, and cannot: ${base}`);
const why = base ?? earlierMissing("CONTRACT_FROM_0241");
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5520);
/** THIS build under a version later than 0.2.41's, whatever it says today. */
const NEXT = JSON.stringify({ ...buildManifest(), version: "0.2.98" });
const money = (value: unknown) => num(value).toFixed(2);

describe.skipIf(why !== null)(`0.2.41 with orders that wait with nothing left to pay, updated${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let stand: Stand;
      let shop: Shop;
      const before = new Map<string, Row>();
      const cards = new Map<string, { id: unknown; code: string }>();
      const get = (id: unknown) => stand.row("orders", id);
      const at = (name: string) => before.get(name)!["id"];
      const kinds = async (id: unknown) => (await stand.rows("messages")).filter((m) => String(m["order_id"]) === String(id)).map((m) => String(m["kind"]));
      const until$ = (id: unknown, status: string, ms = 120_000) =>
        until(async () => {
          const row = await get(id);
          return row["status"] === status ? row : undefined;
        }, `order ${String(id)} ${status}`, ms);
      const cardWith = async (name: string, amount: string): Promise<string> => {
        const schema = ok(await stand.staff.get<{ model: { tables: { id: string; name: string }[]; relations: { id: string; from: { tableId: string; columns: string[] } }[] } }>(`/api/v1/connections/${stand.connectionId}/schema`));
        const actionsTable = schema.model.tables.find((t) => t.name === "offers_card_actions")!.id;
        const actions = schema.model.relations.find((r) => r.from.tableId === actionsTable && r.from.columns.join() === "card_id")!.id;
        const made = ok(await stand.staff.post<{ data: Row }>(stand.data("offers_gift_cards"), { values: { kind: "card" }, children: { [actions]: [{ values: { action: "issue", amount, reason: "Sold at the desk", paid_by: "card" } }] } }), 201).data;
        const code = String((await stand.row("offers_gift_cards", made["id"]))["code"]);
        cards.set(name, { id: made["id"], code });
        return code;
      };
      const balanceOf = async (name: string) => money((await stand.row("offers_gift_cards", cards.get(name)!.id))["balance"]);
      const byTransfer = async (name: string, amount: string | null): Promise<void> => {
        const who = { name: "Ada Brandt", email: `${name}.${engine}@northline-shoppers.dev` };
        await customer(stand, who.name, who.email);
        const tab = stand.shopper();
        await tab.signIn(stand.server, who.email);
        const made = await place(tab, stand.placeRef("goods", "transfer"), goodsOrder(shop, who, "OR", "standard", [["NL-RDG28-SLA", 1]], amount === null ? {} : { card: await cardWith(name, amount) }));
        expect(made.status, JSON.stringify(made.body).slice(0, 600)).toBe(201);
        before.set(name, await get(made.body.data["id"]));
      };
      const online = async (name: string): Promise<void> => {
        const tab = await stand.rehearsing();
        const made = await place(tab, stand.placeRef("goods", "online"), goodsOrder(shop, { name: "Eve Brandt", email: `${name}.${engine}@northline-shoppers.dev` }, "OR", "standard", [["NL-RDG28-SLA", 1]], { card: await cardWith(name, "300.00") }));
        expect(made.status, JSON.stringify(made.body).slice(0, 600)).toBe(201);
        before.set(name, await get(made.body.data["id"]));
      };
      const packer = { email: `piet.${engine}@northline-staff.dev`, password: `${randomBytes(18).toString("base64url")}Aa1!` };
      /** Inventory's stock, asked by the packer signed in anew (the clock may have ended an earlier session). */
      const stockForPacker = async () => {
        const caller = new Caller(stand.server.base, { origin: stand.server.base });
        await caller.signInToScreens(packer.email, packer.password);
        return caller.get<{ data?: Row[] }>(`${stand.data("inventory_stock_points")}?limit=20`);
      };
      const clock = async (iso: string) => {
        await stand.server.setClock(Date.parse(iso));
        await stand.staff.signIn(ADMIN.email, ADMIN.password);
      };

      beforeAll(async () => {
        const earlier = earlierBundle(process.env["CONTRACT_FROM_0241"]!);
        expect(earlier.version).toBe("0.2.41");
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, "covered_update", { app: earlier });
        shop = await shopOf(stand);
        const roles = ok(await stand.staff.get<{ roles: { id: string; name: string; key?: string }[] }>("/api/v1/roles")).roles;
        const role = roles.find((r) => /packer/i.test(`${r.name} ${r.key ?? ""}`))!;
        const invited = ok(await stand.staff.post<{ invite: { token: string } }>("/api/v1/users", { email: packer.email, name: "Piet", roleIds: [role.id] }), 201);
        ok(await new Caller(stand.server.base, { origin: stand.server.base }).post("/api/v1/auth/password/reset", { token: invited.invite.token, newPassword: packer.password }));
        expect((await stockForPacker()).status).toBe(403);
        await byTransfer("full", "300.00");
        await byTransfer("part", "50.00");
        await byTransfer("none", null);
        await online("lost");
        // Half an hour on, the clock has ended the online one, although its card had paid it.
        await clock("2026-08-18T19:20:00Z");
        before.set("lost", await until$(at("lost"), "cancelled"));
        await online("page");
        expect(["full", "part", "none", "page", "lost"].map((name) => [before.get(name)!["status"], money(before.get(name)!["due"])])).toEqual([["awaiting_transfer", "0.00"], ["awaiting_transfer", "79.00"], ["awaiting_transfer", "129.00"], ["paying", "0.00"], ["cancelled", "0.00"]]);

        const app = appBundle({ manifest: NEXT });
        const staged = await stand.staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer);
        expect([200, 201], JSON.stringify(staged.body).slice(0, 800)).toContain(staged.status);
        const plan = ok(await stand.staff.post<{ plan: { checksum: string; installable: boolean; problems: unknown[] } }>("/api/v1/apps/plan", { key: app.key, version: app.version, connectionId: stand.connectionId })).plan;
        expect([plan.installable, plan.problems]).toEqual([true, []]);
        const reply = await stand.staff.post<{ to: string; app: { rules?: { skipped: unknown[] } } }>(`/api/v1/apps/ecommerce-shop/update?connectionId=${encodeURIComponent(stand.connectionId)}`, { planChecksum: plan.checksum, publicAccess: true, publicWider: true, roleGrants: true, roleTables: true });
        expect(reply.status, JSON.stringify(reply.body).slice(0, 1500)).toBe(200);
        expect(JSON.stringify(reply.body.app.rules?.skipped ?? [])).toBe("[]");
      }, 900_000);

      afterAll(async () => {
        await stand?.server.stop();
      });

      it("gives the packer the stock Inventory counts", async () => {
        const read = await stockForPacker();
        expect(read.status, JSON.stringify(read.body).slice(0, 400)).toBe(200);
        expect(read.body.data!.length).toBeGreaterThan(0);
      }, 60_000);

      it("makes the two that wait with nothing left to pay paid, within minutes, and sends their receipts", async () => {
        // A rule that is new counts its five minutes from the first time Adminium sees it: a few rounds of the clock.
        for (const minute of ["27", "34", "41", "48", "55"]) {
          if ((await get(at("full")))["status"] === "paid" && (await get(at("page")))["status"] === "paid") break;
          await clock(`2026-08-18T19:${minute}:00Z`);
          await new Promise((resolve) => setTimeout(resolve, 20_000));
        }
        for (const name of ["full", "page"]) {
          const row = await until$(at(name), "paid", 60_000);
          expect([money(row["paid"]), row["ships_by"] !== null, row["arrives_to"] !== null], name).toEqual(["129.00", true, true]);
        }
        await until(async () => ((await kinds(at("full"))).includes("order-paid") ? true : undefined), "its receipt", 60_000);
      }, 420_000);

      it("leaves the others waiting for the rest, to the day they had, and ends them then; the card has its money back", async () => {
        for (const name of ["part", "none"]) {
          const now = await get(at(name));
          expect([now["status"], now["due"], now["transfer_by"]], name).toEqual([before.get(name)!["status"], before.get(name)!["due"], before.get(name)!["transfer_by"]]);
        }
        await clock("2026-08-26T07:30:00Z");
        for (const name of ["part", "none"]) expect((await until$(at(name), "cancelled", 180_000))["cancel_reason"]).toBe("unpaid");
        expect(await balanceOf("part")).toBe("50.00");
        for (const name of ["full", "page"]) expect((await get(at(name)))["status"], name).toBe("paid");
        expect((await stand.rows("messages")).filter((m) => String(m["order_id"]) === String(at("full")) && m["kind"] === "transfer-reminder" && m["status"] === "sent")).toEqual([]);
      }, 420_000);

      it("leaves the one cancelled before as it is, its card with its money", async () => {
        const lost = await get(at("lost"));
        expect([lost["status"], lost["cancel_reason"], money(lost["total"])]).toEqual(["cancelled", "unpaid", "129.00"]);
        expect(await balanceOf("lost")).toBe("300.00");
        // What the desk finds it by (Orders › Back on the gift card): its card's payment, still written, covers the total.
        const payments = (await stand.rows("payments")).filter((p) => String(p["order_id"]) === String(at("lost")));
        expect(payments.map((p) => [p["method"], money(p["kept"])])).toEqual([["gift_card", "129.00"]]);
        // Its money is on the card once: a refund to the card on top is refused.
        const again = await stand.staff.post(stand.data("payment_refunds"), { values: { payment_id: payments[0]!["id"], amount: "129.00", reason: "Again" } });
        expect(again.status, JSON.stringify(again.body).slice(0, 400)).toBeGreaterThanOrEqual(400);
        expect(await balanceOf("lost")).toBe("300.00");
      }, 60_000);
    });
  });
});
