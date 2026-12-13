/**
 * PLAN 91'S UPDATE CONTRACT: THE LAST RELEASE (0.2.38) UPDATED IN PLACE TO THE REVIEW REQUESTS.
 *
 * On SQLite, Postgres and MySQL, the released package (`CONTRACT_FROM_0238`: the bytes from downloads.adminium.dev,
 * checked against RELEASES.json) installed with its add-ons and its sample at Tuesday 18 August 2026, 11:40 in
 * Portland. Before the update, a customer's order shipped and reviewed (on the order page, as 0.2.38 asks), and a
 * second order paid but not yet shipped. Then THIS build, as an operator updates it. After it:
 *
 *   - nothing is queued for a row from before: no review e-mail at all;
 *   - the new settings read their defaults: asking nobody, showing reviews, shown since never set;
 *   - an order from before is never asked (no `review_ask_from`), even shipped after the update with asking on;
 *   - the review taken before is untouched, and so are its product's totals;
 *   - an order placed after the update, with asking on, is asked once it ships.
 *
 * It runs with `CONTRACT=1` where a built Adminium, a built add-ons checkout and the released package are, and says
 * why it skipped otherwise. Its ports start at `CONTRACT_PORT_BASE` (5860), three an engine.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { appBundle, earlierBundle, earlierMissing, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, until, type Engine } from "./harness.ts";
import { MANIFEST_TEXT } from "./release.ts";

/**
 * THIS build as the next release: the version it is released under is set at the release (T10), so until then the
 * checkout still says the last one's. Staged one patch on, as the release will be.
 */
const NEXT = (() => {
  const manifest = JSON.parse(MANIFEST_TEXT) as { version: string };
  const [major, minor, patch] = manifest.version.split(".").map(Number) as [number, number, number];
  const version = `${String(major)}.${String(minor)}.${String(patch + 1)}`;
  return { version, text: JSON.stringify({ ...manifest, version }) };
})();
import { ADD_ONS, customer, goodsOrder, num, place, PREFIX, shopOf, standUp, type Row, type Shop, type Shopper, type Stand } from "./stand.ts";

const base = missing() ?? ADD_ONS.map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? null;
if (base !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the review update contract must run here, and cannot: ${base}`);
const why = base ?? earlierMissing("CONTRACT_FROM_0238");
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5860);
const LINES = `${PREFIX}order_lines_verified`;

describe.skipIf(why !== null)(`0.2.38 updated to the review requests${why === null ? "" : ` — skipped: ${why}`}`, () => {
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

      beforeAll(async () => {
        const earlier = earlierBundle(process.env["CONTRACT_FROM_0238"]!);
        from = earlier.version;
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, "review_update", { app: earlier });
        shop = await shopOf(stand);
        // On 0.2.38: an order shipped, its line reviewed on the order page and published; another paid, still to ship.
        const ada = await signedIn("ada");
        shippedBefore = await ship(await paid(ada, "NL-BSH-EMB-M"));
        const [line] = (await stand.rows("order_lines")).filter((l) => String(l["order_id"]) === String(shippedBefore["id"]));
        const sent = await ada.tab.raw("POST", `/api/v1/public/records/${LINES}/${String(line!["id"])}/review`, { stars: 4, body: "Dry on the coast." });
        expect(sent.status, JSON.stringify(sent.body).slice(0, 400)).toBe(201);
        const review = (await stand.rows("forms_reviews")).find((r) => String(r["subject_key"]) === String(line!["id"]))!;
        await stand.patch("forms_reviews", review["id"], { state: "published" });
        reviewBefore = (await stand.rows("forms_reviews")).find((r) => r["id"] === review["id"])!;
        totalsBefore = await stand.rows("forms_review_totals");
        paidBefore = await paid(await signedIn("bo"), "NL-MUG-MOS");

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

      it("queues nothing for a row from before, and reads the new settings' defaults", async () => {
        expect(from).toBe("0.2.38");
        expect(await reviewMails()).toEqual([]);
        const row = await settings();
        expect([row["reviews_on"], row["reviews_public"], row["reviews_public_since"] ?? null]).toEqual([false, true, null]);
        for (const order of [shippedBefore, paidBefore]) {
          const now = await stand.row("orders", order["id"]);
          expect([now["channel"] ?? null, now["review_ask_from"] ?? null, num(now["review_ask"] ?? 0)]).toEqual([null, null, 0]);
        }
      });

      it("keeps the review taken before as it was, and its product's totals", async () => {
        const now = (await stand.rows("forms_reviews")).find((r) => r["id"] === reviewBefore["id"])!;
        expect(now).toEqual(reviewBefore);
        expect(await stand.rows("forms_review_totals")).toEqual(totalsBefore);
      });

      it("never asks an order from before, even shipped after the update with asking on; asks one placed after", async () => {
        await stand.patch("settings", (await settings())["id"], { reviews_on: true });
        const shippedAfter = await ship(paidBefore);
        expect(shippedAfter["status"]).toBe("shipped");
        const placedAfter = await ship(await paid(await signedIn("cy"), "NL-MUG-MOS"));
        expect([placedAfter["channel"], Number(placedAfter["review_ask"])]).toEqual(["online", 1]);
        const queued = await until(async () => {
          const found = (await reviewMails()).filter((m) => String(m["order_id"]) === String(placedAfter["id"]));
          return found.length === 2 ? found : undefined;
        }, "the new order's review request and reminder", 60_000);
        expect(queued.map((m) => m["kind"]).sort()).toEqual(["review-reminder", "review-request"]);
        expect((await reviewMails()).filter((m) => String(m["order_id"]) !== String(placedAfter["id"]))).toEqual([]);
      }, 300_000);
    });
  });
});
