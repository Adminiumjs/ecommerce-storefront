/**
 * NORTHLINE'S CUSTOMERS REVIEW WHAT THEY BOUGHT, KEPT BY FORMS & SURVEYS.
 *
 * On each engine, Northline installed with its add-ons and its sample at
 * Tuesday 18 August 2026, 11:40 in Portland. A signed-in customer's order
 * is paid, packed and shipped. Then, through Adminium's review route on the
 * customer's own order lines (the app ships no review rows: no sample may):
 *
 *   - a shipped line of their own is open to a review, and takes one, once;
 *     another customer's line is not there for them, and a line not yet
 *     shipped is not open;
 *   - a review waits; published by the owner it moves the product's totals,
 *     hidden it leaves them;
 *   - the customer deletes their details: the review keeps its stars and its
 *     words, and loses its name;
 *   - how new reviews go out (`reviews_publish`): a new install checks each
 *     first; holding, plain words go on the shop at once and a phone number
 *     waits, the staff's holds saying why; while the shop shows none, one is
 *     taken private for good; and Delete takes a reason and removes it, its
 *     stars leaving the totals.
 *
 * It runs with `CONTRACT=1` where a built Adminium and a built add-ons
 * checkout are, and says why it skipped otherwise.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { ENGINES, missing, missingAddOn, PORTS_PER_ENGINE, until, type Engine } from "./harness.ts";
import { deleteReview, readHolds, reviewsSource } from "../reviews-module/index.ts";
import { ADD_ON_REFS } from "../shop/refs.ts";
import { ADD_ONS, customer, goodsOrder, num, place, PREFIX, shopOf, standUp, type Row, type Shop, type Shopper, type Stand } from "./stand.ts";

const why = missing() ?? ADD_ONS.map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? null;
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the reviews contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 4960);
const LINES = `${PREFIX}order_lines_verified`;

describe.skipIf(why !== null)(`reviews of what Northline sold${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let stand: Stand;
      let shop: Shop;
      const mail = (who: string) => `${who}.${engine}@northline-shoppers.dev`;
      const person = (who: string) => ({ name: `${who.replace(/^./, (c) => c.toUpperCase())} Raman`, email: mail(who) });

      const signedIn = async (who: string): Promise<{ tab: Shopper; who: { name: string; email: string } }> => {
        const p = person(who);
        await customer(stand, p.name, p.email);
        const tab = await stand.rehearsing();
        await tab.signIn(stand.server, p.email);
        return { tab, who: p };
      };
      /** Placed and paid online; with `ship`, packed and shipped by the desk too. Its lines. */
      const bought = async (tab: Shopper, who: { name: string; email: string }, sku: string, ship: boolean): Promise<Row[]> => {
        const made = await place(tab, stand.placeRef("goods", "online"), goodsOrder(shop, who, "OR", "standard", [[sku, 1]]));
        expect(made.status, JSON.stringify(made.body).slice(0, 600)).toBe(201);
        await stand.payDemo(made.body.payUrl!);
        await until(async () => ((await stand.row("orders", made.body.data["id"]))["status"] === "paid" ? true : undefined), "the order paid", 60_000);
        if (ship) {
          await stand.patch("orders", made.body.data["id"], { status: "packed" });
          await stand.patch("orders", made.body.data["id"], { status: "shipped", carrier: "UPS", tracking: "1Z999AA10123456784" });
        }
        return (await stand.rows("order_lines")).filter((l) => String(l["order_id"]) === String(made.body.data["id"]));
      };
      const review = (tab: Shopper, line: Row) => tab.raw("GET", `/api/v1/public/records/${LINES}/${String(line["id"])}/review`);
      const send = (tab: Shopper, line: Row, body: Row) => tab.raw("POST", `/api/v1/public/records/${LINES}/${String(line["id"])}/review`, body);
      /** The product's totals row, as Forms & surveys keeps it: [count, sum]. */
      const totals = async (productId: unknown): Promise<[number, number]> => {
        const row = (await stand.rows("forms_review_totals")).find((t) => String(t["about_key"]) === String(productId) && String(t["about_table"]).endsWith("products"));
        return row === undefined ? [0, 0] : [num(row["count"]), num(row["sum"])];
      };
      const reviewOf = async (line: Row) => (await stand.rows("forms_reviews")).find((r) => String(r["subject_key"]) === String(line["id"]) && String(r["subject_table"]).endsWith("order_lines"));

      beforeAll(async () => {
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, "reviews");
        shop = await shopOf(stand);
      }, 600_000);

      afterAll(async () => {
        await stand?.server.stop();
      });

      let priya: { tab: Shopper; who: { name: string; email: string } };
      let line: Row;
      it("opens a shipped line of the customer's own to a review, takes one, and stamps the line", async () => {
        priya = await signedIn("priya");
        [line] = (await bought(priya.tab, priya.who, "NL-BSH-EMB-M", true)) as [Row];
        const asked = await review(priya.tab, line);
        expect(asked.status, JSON.stringify(asked.body).slice(0, 400)).toBe(200);
        expect([asked.body.data["open"], asked.body.data["reviewedAt"], asked.body.data["shownName"]]).toEqual([true, null, "Priya R."]);
        const sent = await send(priya.tab, line, { stars: 4, title: "Dry all week", body: "Kept me dry for three days on the coast." });
        expect(sent.status, JSON.stringify(sent.body).slice(0, 400)).toBe(201);
        expect((await stand.row("order_lines", line["id"]))["reviewed_at"]).not.toBeNull();
        const kept = (await reviewOf(line))!;
        expect([kept["state"], num(kept["stars"]), kept["shown_name"], kept["about_name"], kept["about_detail"]]).toEqual(["waiting", 4, "Priya R.", "Basalt Rain Shell", "Ember · M"]);
      }, 240_000);

      it("takes one review a line: the second is refused", async () => {
        const again = await send(priya.tab, line, { stars: 5 });
        expect([again.status, again.code]).toEqual([409, "PUBLIC_REVIEW_DONE"]);
      });

      it("does not open another customer's line, nor a line not yet shipped", async () => {
        const other = await signedIn("omar");
        const theirs = await send(other.tab, line, { stars: 1 });
        expect([theirs.status, theirs.code]).toEqual([404, "PUBLIC_REF_NOT_FOUND"]);
        const [waiting] = (await bought(other.tab, other.who, "NL-MUG-MOS", false)) as [Row];
        const early = await send(other.tab, waiting, { stars: 5 });
        expect([early.status, early.code]).toEqual([409, "PUBLIC_REVIEW_NOT_YET"]);
      }, 240_000);

      it("moves the product's totals when the owner publishes a review, and leaves them when it is hidden", async () => {
        const kept = (await reviewOf(line))!;
        const before = await totals(line["product_id"]);
        await stand.patch("forms_reviews", kept["id"], { state: "published" });
        expect(await totals(line["product_id"])).toEqual([before[0] + 1, before[1] + 4]);
        await stand.patch("forms_reviews", kept["id"], { state: "hidden", hide_reason: "not-about-us" });
        expect(await totals(line["product_id"])).toEqual(before);
        await stand.patch("forms_reviews", kept["id"], { state: "published", hide_reason: null });
        expect(await totals(line["product_id"])).toEqual([before[0] + 1, before[1] + 4]);
      }, 120_000);

      it("reads as the reviews module reads them: the totals, the newest page with its count, and the page after a review (plan 91)", async () => {
        // A second published review, of another customer's line of the same product, five stars.
        const ines = await signedIn("ines");
        const [theirs] = (await bought(ines.tab, ines.who, "NL-BSH-EMB-M", true)) as [Row];
        expect((await send(ines.tab, theirs, { stars: 5, body: "Light, and it packs small." })).status).toBe(201);
        await stand.patch("forms_reviews", (await reviewOf(theirs))!["id"], { state: "published" });
        // The shop's browser key, through a raw fetch, as the shop's door reads them (`src/shop/door.ts`).
        const tab = stand.shopper("shop");
        const get = async (path: string) => {
          const reply = await tab.raw("GET", path);
          if (reply.status !== 200) throw Object.assign(new Error(`${path}: ${String(reply.status)}`), { status: reply.status, code: reply.code });
          return reply.body;
        };
        const source = reviewsSource(get, { reviews: ADD_ON_REFS.reviews, totals: ADD_ON_REFS.reviewTotals }, "products");
        const about = String(line["product_id"]);
        const [count, sum] = await totals(line["product_id"]);
        expect(await source.totals(about)).toEqual(expect.objectContaining({ count, sum }));
        expect((await source.things()).get(about)?.count).toBe(count);
        const first = await source.page({ about, stars: null, limit: 1, offset: 0 });
        expect([first.list.map((r) => r.stars), first.count?.rows, first.next]).toEqual([[5], count, null]);
        // By the engine's own cursor, as "Older" reads past page 100: read on from the newest, then from its next.
        const walked = await source.page({ about, stars: null, limit: 1, offset: 1, after: "" });
        expect(walked.list.map((r) => [r.stars, r.title])).toEqual([[4, "Dry all week"]]);
        const newest = await source.page({ about, stars: null, limit: 1, offset: 0, after: "" });
        expect([newest.list.map((r) => r.stars), newest.next === null]).toEqual([[5], false]);
        const after = await source.page({ about, stars: null, limit: 1, offset: 0, after: newest.next });
        expect(after.list.map((r) => [r.stars, r.title])).toEqual([[4, "Dry all week"]]);
        const fives = await source.page({ about, stars: 5, limit: 10, offset: 0 });
        expect([fives.list.length, fives.count?.rows]).toEqual([1, 1]);
      }, 240_000);

      it("keeps a forgotten customer's stars and words, and drops their name", async () => {
        const forgotten = await priya.tab.raw("DELETE", "/api/v1/public/account");
        expect([200, 202, 204], JSON.stringify(forgotten.body).slice(0, 400)).toContain(forgotten.status);
        const kept = await until(async () => {
          const r = await reviewOf(line);
          return r !== undefined && (r["person_key"] === null || r["person_key"] === "") ? r : undefined;
        }, "the review to lose its person", 60_000);
        expect([num(kept["stars"]), kept["title"], kept["state"]]).toEqual([4, "Dry all week", "published"]);
        expect(kept["shown_name"] ?? "").toBe("");
        expect((await totals(line["product_id"]))[0]).toBeGreaterThan(0);
      }, 120_000);

      // How new reviews go out, and the staff's two routes, read through the reviews module as the desk reads them.
      const settingsRow = async () => (await stand.rows("settings"))[0]!;
      const staffGet = async (path: string) => {
        const reply = await stand.staff.get(path);
        if (reply.status !== 200) throw Object.assign(new Error(`${path}: ${String(reply.status)}`), { status: reply.status, code: reply.code });
        return reply.body;
      };
      const staffPost = async (path: string, body: unknown) => {
        const reply = await stand.staff.post(path, body);
        if (reply.status !== 200) throw Object.assign(new Error(`${path}: ${String(reply.status)} ${JSON.stringify(reply.body).slice(0, 300)}`), { status: reply.status, code: reply.code });
        return reply.body;
      };
      const reviewed = async (who: string, sku: string, body: Row) => {
        const p = await signedIn(who);
        const [l] = (await bought(p.tab, p.who, sku, true)) as [Row];
        const sent = await send(p.tab, l, body);
        expect(sent.status, JSON.stringify(sent.body).slice(0, 400)).toBe(201);
        return { line: l, state: (sent.body.data as Row)["state"], review: (await reviewOf(l))! };
      };

      it("checks each review first on a new install: the reply says it waits", async () => {
        const row = await settingsRow();
        expect([row["reviews_publish"], Boolean(num(row["reviews_publish_noted"] ?? 0))]).toEqual(["check", false]);
        const ana = await reviewed("ana", "NL-MUG-MOS", { stars: 5, body: "Holds the heat." });
        expect([ana.state, ana.review["state"]]).toEqual(["waiting", "waiting"]);
      }, 240_000);

      let published: Row;
      it("holding: plain words go on the shop at once, a phone number waits, and the holds say why", async () => {
        await stand.patch("settings", (await settingsRow())["id"], { reviews_publish: "hold", reviews_publish_noted: true });
        const ben = await reviewed("ben", "NL-MUG-MOS", { stars: 4, body: "Holds the heat all morning." });
        const cara = await reviewed("cara", "NL-MUG-MOS", { stars: 2, body: "Call me on 503 555 0142 about it." });
        expect([ben.state, ben.review["state"], cara.state, cara.review["state"]]).toEqual(["published", "published", "waiting", "waiting"]);
        published = ben.review;
        const holds = await readHolds(staffGet, stand.connectionId, "forms_reviews", [String(ben.review["id"]), String(cara.review["id"])]);
        expect(holds.get(String(cara.review["id"]))).toMatchObject({ reasons: ["phone"], private: null, mode: "hold", held: true });
        expect(holds.get(String(ben.review["id"]))).toMatchObject({ reasons: [], private: null, held: false });
      }, 360_000);

      it("takes a review private for good while the shop shows none", async () => {
        const id = (await settingsRow())["id"];
        await stand.patch("settings", id, { reviews_public: false });
        const dev = await reviewed("dev", "NL-MUG-MOS", { stars: 5, body: "Good mug." });
        expect(dev.state).toBe("waiting");
        await stand.patch("settings", id, { reviews_public: true });
        const holds = await readHolds(staffGet, stand.connectionId, "forms_reviews", [String(dev.review["id"])]);
        expect(holds.get(String(dev.review["id"]))?.private).toBe("site-off");
        // Shown again, the shop still may not publish it.
        const tried = await stand.staff.send("PATCH", `${stand.data("forms_reviews")}/${String(dev.review["id"])}`, { state: "published" });
        expect(tried.status).not.toBe(200);
      }, 240_000);

      it("deletes a review only with a reason from the list, for good, and its stars leave the totals", async () => {
        const id = String(published["id"]);
        const before = await totals(published["about_key"]);
        const bare = await stand.staff.post(`/api/v1/reviews/${encodeURIComponent(stand.connectionId)}/forms_reviews/${id}/delete`, {});
        // No reason, no delete: the body is refused as it stands (the engine's word for a malformed body).
        expect(bare.status).toBe(422);
        await deleteReview(staffPost, stand.connectionId, "forms_reviews", id, "looks-fake");
        expect((await stand.rows("forms_reviews")).find((r) => String(r["id"]) === id)).toBeUndefined();
        expect(await totals(published["about_key"])).toEqual([before[0] - 1, before[1] - 4]);
      }, 120_000);
    });
  });
});
