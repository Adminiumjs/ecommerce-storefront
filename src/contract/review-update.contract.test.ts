/**
 * THE UPDATE CONTRACT: THE LAST RELEASE (0.2.39) UPDATED IN PLACE TO HOW NEW REVIEWS GO OUT.
 *
 * On SQLite, Postgres and MySQL, the released package (`CONTRACT_FROM_0239`: the bytes from downloads.adminium.dev,
 * checked against RELEASES.json, or a built checkout of that tag) installed with its add-ons and its sample at Tuesday
 * 18 August 2026, 11:40 in Portland. Before the update, a customer's order shipped and reviewed (on the order page),
 * the review published by the owner, and a second order paid but not yet shipped. Then THIS build, as an operator
 * updates it. After it:
 *
 *   - nothing is queued for a row from before: no review e-mail at all;
 *   - the settings keep what they were, and the new mode takes the manifest's default, checking each review first,
 *     with the one-time note not yet answered;
 *   - the review taken before is untouched, and so are its product's totals;
 *   - a review taken after the update waits, as checking says, and the staff's holds answer for both;
 *   - switched to holding, plain words go on the shop at once.
 *
 * It runs with `CONTRACT=1` where a built Adminium, a built add-ons checkout and the released package are, and says
 * why it skipped otherwise. Its ports start at `CONTRACT_PORT_BASE` (5860), three an engine.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { appBundle, earlierBundle, earlierMissing, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, until, type Engine } from "./harness.ts";
import { MANIFEST_TEXT } from "./release.ts";
import { readHolds } from "../reviews-module/index.ts";

/** THIS build, under the version it is released as. */
const NEXT = (() => {
  const manifest = JSON.parse(MANIFEST_TEXT) as { version: string };
  return { version: manifest.version, text: MANIFEST_TEXT };
})();
import { ADD_ONS, customer, goodsOrder, num, place, PREFIX, shopOf, standUp, type Row, type Shop, type Shopper, type Stand } from "./stand.ts";

const base = missing() ?? ADD_ONS.map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? null;
if (base !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the review update contract must run here, and cannot: ${base}`);
const why = base ?? earlierMissing("CONTRACT_FROM_0239");
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5860);
const LINES = `${PREFIX}order_lines_verified`;

describe.skipIf(why !== null)(`0.2.39 updated to how new reviews go out${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let stand: Stand;
      let shop: Shop;
      const mail = (who: string) => `${who}.update.${engine}@northline-shoppers.dev`;

      const signedIn = async (who: string): Promise<{ tab: Shopper; who: { name: string; email: string } }> => {
        const p = { name: `${who.replace(/^./, (c) => c.toUpperCase())} Lindqvist`, email: mail(who) };
        await customer(stand, p.name, p.email);
        const tab = await stand.rehearsing();
        await tab.signIn(stand.server, p.email);
        return { tab, who: p };
      };
      const paid = async (who: { tab: Shopper; who: { name: string; email: string } }, sku: string): Promise<Row> => {
        const made = await place(who.tab, stand.placeRef("goods", "online"), goodsOrder(shop, who.who, "OR", "standard", [[sku, 1]]));
        expect(made.status, JSON.stringify(made.body).slice(0, 600)).toBe(201);
        await stand.payDemo(made.body.payUrl!);
        const id = made.body.data["id"];
        await until(async () => ((await stand.row("orders", id))["status"] === "paid" ? true : undefined), "the order paid", 60_000);
        return stand.row("orders", id);
      };
      const ship = async (order: Row): Promise<Row> => {
        await stand.patch("orders", order["id"], { status: "packed" });
        await stand.patch("orders", order["id"], { status: "shipped", carrier: "UPS", tracking: "1Z999AA10123456784" });
        return stand.row("orders", order["id"]);
      };
      const reviewMails = async (): Promise<Row[]> => (await stand.rows("messages")).filter((m) => String(m["kind"]).startsWith("review-"));
      const settings = async (): Promise<Row> => (await stand.rows("settings"))[0]!;

      let shippedBefore: Row;
      let paidBefore: Row;
      let reviewBefore: Row;
      let totalsBefore: Row[];
      let from: string;
      let bo: { tab: Shopper; who: { name: string; email: string } };

      beforeAll(async () => {
        const earlier = earlierBundle(process.env["CONTRACT_FROM_0239"]!);
        from = earlier.version;
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, "review_update", { app: earlier });
        shop = await shopOf(stand);
        // On 0.2.39: an order shipped, its line reviewed on the order page and published; another paid, still to ship.
        const ada = await signedIn("ada");
        shippedBefore = await ship(await paid(ada, "NL-BSH-EMB-M"));
        const [line] = (await stand.rows("order_lines")).filter((l) => String(l["order_id"]) === String(shippedBefore["id"]));
        const sent = await ada.tab.raw("POST", `/api/v1/public/records/${LINES}/${String(line!["id"])}/review`, { stars: 4, body: "Dry on the coast." });
        expect(sent.status, JSON.stringify(sent.body).slice(0, 400)).toBe(201);
        const review = (await stand.rows("forms_reviews")).find((r) => String(r["subject_key"]) === String(line!["id"]))!;
        await stand.patch("forms_reviews", review["id"], { state: "published" });
        reviewBefore = (await stand.rows("forms_reviews")).find((r) => r["id"] === review["id"])!;
        totalsBefore = await stand.rows("forms_review_totals");
        bo = await signedIn("bo");
        paidBefore = await paid(bo, "NL-MUG-MOS");

        // THIS build, as an operator updates it: the plan, then the update, allowing what its check asks.
        const app = appBundle({ manifest: NEXT.text });
        const staged = await stand.staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer);
        expect([200, 201], JSON.stringify(staged.body).slice(0, 800)).toContain(staged.status);
        const plan = ok(await stand.staff.post<{ plan: { checksum: string; installable: boolean; problems: unknown[] } }>("/api/v1/apps/plan", { key: app.key, version: app.version, connectionId: stand.connectionId })).plan;
        expect([plan.installable, plan.problems]).toEqual([true, []]);
        const reply = await stand.staff.post<{ from: string; to: string; app: { rules?: { skipped: unknown[] } } }>(`/api/v1/apps/ecommerce-shop/update?connectionId=${encodeURIComponent(stand.connectionId)}`, {
          planChecksum: plan.checksum,
          publicAccess: true,
          publicWider: true,
          roleGrants: true,
          roleTables: true,
        });
        expect(reply.status, JSON.stringify(reply.body).slice(0, 1500)).toBe(200);
        expect(JSON.stringify(reply.body.app.rules?.skipped ?? [])).toBe("[]");
        expect([reply.body.from, reply.body.to]).toEqual([from, NEXT.version]);
      }, 900_000);

      afterAll(async () => {
        await stand?.server.stop();
      });

      it("queues nothing for a row from before; the new mode is the default, checking first, the note unanswered", async () => {
        expect(from).toBe("0.2.39");
        expect(await reviewMails()).toEqual([]);
        const row = await settings();
        expect([row["reviews_on"], row["reviews_public"], row["reviews_public_since"] ?? null]).toEqual([false, true, null]);
        // An update adds the columns with the manifest's defaults: checking each review first, the note not answered.
        expect([row["reviews_publish"] ?? null, Boolean(num(row["reviews_publish_noted"] ?? 0))]).toEqual(["check", false]);
      });

      it("keeps the review taken before as it was, and its product's totals", async () => {
        const now = (await stand.rows("forms_reviews")).find((r) => r["id"] === reviewBefore["id"])!;
        expect(now).toEqual(reviewBefore);
        expect(await stand.rows("forms_review_totals")).toEqual(totalsBefore);
      });

      const staffGet = async (path: string) => {
        const reply = await stand.staff.get(path);
        if (reply.status !== 200) throw Object.assign(new Error(`${path}: ${String(reply.status)}`), { status: reply.status, code: reply.code });
        return reply.body;
      };

      it("checks a review taken after the update first, and the staff's holds answer for it and the one before", async () => {
        await ship(paidBefore);
        const [line] = (await stand.rows("order_lines")).filter((l) => String(l["order_id"]) === String(paidBefore["id"]));
        const sent = await bo.tab.raw("POST", `/api/v1/public/records/${LINES}/${String(line!["id"])}/review`, { stars: 5, body: "Holds the heat." });
        expect(sent.status, JSON.stringify(sent.body).slice(0, 400)).toBe(201);
        expect((sent.body.data as Row)["state"]).toBe("waiting");
        const after = (await stand.rows("forms_reviews")).find((r) => String(r["subject_key"]) === String(line!["id"]))!;
        expect(after["state"]).toBe("waiting");
        const holds = await readHolds(staffGet, stand.connectionId, "forms_reviews", [String(reviewBefore["id"]), String(after["id"])]);
        expect(holds.get(String(after["id"]))).toMatchObject({ reasons: [], private: null, mode: "check", held: false });
        // Adminium may keep a note of how the review before was taken (sent on this engine before the update); never a reason.
        const before = holds.get(String(reviewBefore["id"]));
        expect(before === undefined ? null : [before.reasons, before.private]).toEqual(before === undefined ? null : [[], null]);
      }, 300_000);

      it("switched to holding, puts plain words on the shop at once", async () => {
        await stand.patch("settings", (await settings())["id"], { reviews_publish: "hold", reviews_publish_noted: true });
        const cy = await signedIn("cy");
        const order = await ship(await paid(cy, "NL-MUG-MOS"));
        const [line] = (await stand.rows("order_lines")).filter((l) => String(l["order_id"]) === String(order["id"]));
        const sent = await cy.tab.raw("POST", `/api/v1/public/records/${LINES}/${String(line!["id"])}/review`, { stars: 4, body: "Good mug." });
        expect(sent.status, JSON.stringify(sent.body).slice(0, 400)).toBe(201);
        expect((sent.body.data as Row)["state"]).toBe("published");
      }, 300_000);
    });
  });
});
