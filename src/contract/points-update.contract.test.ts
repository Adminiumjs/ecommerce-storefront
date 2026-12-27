/**
 * THE UPDATE OF A SHOP WHOSE OFFERS & GIFT CARDS KEEPS NO POINTS YET.
 *
 * 0.2.44 (`CONTRACT_FROM_0244`) with the add-on's release before points
 * (`CONTRACT_OLD_ADD_ONS_REPO`), updated in place to this build and the add-on
 * left as it is: codes and gift cards work, no points are spoken of, and
 * orders, those placed before the update too, are packed, sent and refunded.
 * The add-on updated after it, and the program switched on: the same customer
 * joins and collects.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { addOnBundle, appBundle, type Caller, earlierBundle, earlierMissing, ENGINES, missing, missingAddOn, ok, OLD_ADD_ONS_REPO, PORTS_PER_ENGINE, type Engine } from "./harness.ts";
import { balance, basket, buy, deskOf, giveBack, hired, join, mine, order, program, send, signedIn, tab, takeTransfers } from "./points.ts";
import { ADD_ONS, num, standUp, type Row, type Shop, type Stand } from "./stand.ts";

const base = missing() ?? ADD_ONS.map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? null;
const why = base ?? earlierMissing("CONTRACT_FROM_0244") ?? (OLD_ADD_ONS_REPO === "" ? "CONTRACT_OLD_ADD_ONS_REPO is not set" : missingAddOn("offers", OLD_ADD_ONS_REPO));
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the points update contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_POINTS_UPDATE_PORT_BASE"] ?? Number(process.env["CONTRACT_PORT_BASE"] ?? 4960) + 340);
const MUG = "NL-MUG-MOS";

describe.skipIf(why !== null)(`an Offers & gift cards from before points, and the update${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      const email = `old.${engine}@northline-shoppers.dev`;
      let stand: Stand;
      let shop: Shop;
      let before: Row;
      /** Hired before the update, each with one of the shop's roles alone: what the update lets them do is what it asked for. */
      let packer: Caller;
      let owner: Caller;

      beforeAll(async () => {
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, "points_up", { app: earlierBundle(process.env["CONTRACT_FROM_0244"]!), earlier: [addOnBundle("offers", OLD_ADD_ONS_REPO)] });
        shop = await takeTransfers(stand);
        packer = await hired(stand, "packer", "Casey");
        owner = await hired(stand, "owner", "Robin");
        before = await buy(await signedIn(stand, email), basket(shop, email, [[MUG, 2]]));
      }, 600_000);
      afterAll(async () => {
        await stand?.server.stop();
      });

      it("updates with the add-on as it is, and an order from before counts for nothing", async () => {
        const app = appBundle();
        expect([200, 201]).toContain((await stand.staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer)).status);
        const plan = ok(await stand.staff.post<{ plan: { installable: boolean; problems: unknown[]; checksum: string } }>("/api/v1/apps/plan", { key: app.key, version: app.version, connectionId: stand.connectionId })).plan;
        expect([plan.installable, plan.problems]).toEqual([true, []]);
        const asked: string[] = [];
        const said: Record<string, true> = {};
        for (;;) {
          const reply = await stand.staff.post<{ to?: string; error?: { details?: { reason?: string } } }>("/api/v1/apps/ecommerce-shop/update", { planChecksum: plan.checksum, publicAccess: true, ...said });
          if (reply.status === 200) break;
          const reason = String(reply.body.error?.details?.reason);
          const answer = { ROLE_GRANTS_ADDED: "roleGrants", ROLE_TABLES_WIDER: "roleTables", PUBLIC_WIDER: "publicWider" }[reason];
          expect(answer !== undefined && asked.length < 4, JSON.stringify(reply.body).slice(0, 1500)).toBe(true);
          asked.push(reason);
          said[answer!] = true;
        }
        console.info(`[update beside an older Offers, ${engine}] the operator is asked: ${asked.join(", ")}`);
        // The order placed before says what it said.
        const now = await order(stand, before["id"]);
        expect([now["status"], num(now["total"]), now["points_on"] ?? null, now["points_due"] ?? null]).toEqual(["awaiting_transfer", num(before["total"]), null, null]);
      }, 300_000);

      it("takes, sends and refunds orders, one from before the update too, and speaks of no points", async () => {
        const desk = await deskOf(stand, stand.staff);
        await (await deskOf(stand, packer)).carryPoints();
        const guest = await tab(stand);
        expect([await guest.points().program(), await desk.customerPoints(email), await stand.rows("points_rules")]).toEqual([null, null, []]);
        await send(stand, before["id"]);
        await giveBack(stand, before["id"], "5.00");
        expect(num((await order(stand, before["id"]))["refunded"])).toBe(5);
        // A code still comes off, by the Offers that keeps no points.
        const page = await signedIn(stand, email);
        const quote = await page.quote("goods", "transfer", basket(shop, email, [["NL-CAS45-SLA-SM", 1]], ["TRAIL15"]));
        expect(num(quote.order["discount"])).toBeGreaterThan(0);
        const next = await buy(page, basket(shop, email, [[MUG, 1]]));
        expect((await send(stand, next["id"]))["status"]).toBe("shipped");
        await giveBack(stand, next["id"], "1.00");
      }, 300_000);

      it("collects once the add-on is updated and its owner switches points on; the orders before stay as they were", async () => {
        const offers = addOnBundle("offers");
        expect([200, 201]).toContain((await stand.staff.post(`/api/v1/add-ons/upload?expectedSha512=${encodeURIComponent(offers.integrity)}`, offers.buffer)).status);
        const planned = ok(await stand.staff.post<{ checksum?: string }>("/api/v1/add-ons/offers/update/plan", { to: offers.version }));
        const reply = await stand.staff.post("/api/v1/add-ons/offers/update", { to: offers.version, ...(planned.checksum === undefined ? {} : { planChecksum: planned.checksum }), publicAccess: true, publicWider: true, roleTables: true });
        expect(reply.status, JSON.stringify(reply.body).slice(0, 1500)).toBe(200);
        await program(stand, { points_state: "on", points_by: "money", points_each: "1.00", points_terms: "You can leave at any time.", points_terms_version: "1" });
        await (await deskOf(stand, packer)).carryPoints();
        const page = await signedIn(stand, email);
        expect((await page.points().program())!.rules.each).toBe(1);
        await join(page);
        const next = await buy(page, basket(shop, email, [[MUG, 2]]));
        const sent = await send(stand, next["id"]);
        const got = Math.floor(num(sent["net"]));
        expect([await balance(page), (await mine(page)).entries.map((one) => one.label)]).toEqual([got, [String(sent["number"])]]);
        expect((await (await deskOf(stand, owner)).customerPoints(email))?.balance).toBe(got);
      }, 300_000);
    });
  });
});
