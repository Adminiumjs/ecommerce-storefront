/**
 * PLAN 91: NORTHLINE ASKS WHAT A CUSTOMER THOUGHT OF THE DEAREST THING THEY BOUGHT.
 *
 * On each engine, Northline installed with its add-ons and its sample at Tuesday 18 August 2026, 11:40 in Portland.
 * Orders placed through the shop's own door, paid, packed and shipped by the desk. Then:
 *
 *   - the sample adds no review, so none can reach a live total (LEG-14);
 *   - a new install asks nobody (the settings row is the owner's own: no seed may fill it), and shows reviews;
 *   - while it asks nobody, a shipped order queues no review e-mail;
 *   - asking, a shipped order of two lines queues the request at 10:00 the day after its latest promised arrival,
 *     and the reminder four days after that, both about its dearest line;
 *   - an order whose box said "Don't send me a review request after my order" queues none;
 *   - at the request's hour the e-mail goes out with its review link and Adminium's stop link (made only on a public
 *     https address, which the shop is given while the requests go out: with none, Adminium sends no review mail at
 *     all); the link names the line's product, takes one review (with a title) into Forms & surveys, waiting, and
 *     stamps the line;
 *   - and once the line is reviewed, the reminder is never sent.
 *
 * It runs with `CONTRACT=1` where a built Adminium and a built add-ons checkout are, and says why it skipped
 * otherwise. Its ports start at `CONTRACT_PORT_BASE` (5800), three an engine.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, until, type Engine } from "./harness.ts";
import { plain, sinkMail, subjectOf } from "./mail.ts";
import { MANIFEST_TEXT } from "./release.ts";
import { ADD_ONS, ADMIN, CLOCK, customer, goodsOrder, num, place, shopOf, standUp, type Row, type Shop, type Shopper, type Stand } from "./stand.ts";

const why = missing() ?? ADD_ONS.map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? null;
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the review mail contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5800);
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** 10:00 in Portland in August (UTC-7) on a day `days` after a date. */
const tenAfter = (date: string, days: number) => Date.parse(`${date.slice(0, 10)}T17:00:00Z`) + days * DAY;
/** A live shop's public https address: the only kind Adminium makes a review mail's stop link on. */
const PUBLIC_ORIGIN = "https://shop.northline-shoppers.dev";

describe.skipIf(why !== null)(`the review e-mail${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let stand: Stand;
      let shop: Shop;
      const mail = (who: string) => `${who}.review.${engine}@northline-shoppers.dev`;

      const signedIn = async (who: string): Promise<{ tab: Shopper; who: { name: string; email: string } }> => {
        const p = { name: `${who.replace(/^./, (c) => c.toUpperCase())} Okafor`, email: mail(who) };
        await customer(stand, p.name, p.email);
        const tab = stand.shopper();
        await tab.signIn(stand.server, p.email);
        return { tab, who: p };
      };
      /**
       * Placed at the shop's transfer door, its payment recorded by the desk, packed and shipped: the order as it is
       * after. A real order, not a rehearsed one: Adminium writes about a rehearsal to the person rehearsing alone.
       */
      const shipped = async (who: { tab: Shopper; who: { name: string; email: string } }, lines: [string, number][], more: Row = {}): Promise<Row> => {
        const write = goodsOrder(shop, who.who, "OR", "standard", lines);
        const made = await place(who.tab, stand.placeRef("goods", "transfer"), { ...write, values: { ...write.values, ...more } });
        expect(made.status, JSON.stringify(made.body).slice(0, 600)).toBe(201);
        const id = made.body.data["id"];
        await stand.create("payments", { order_id: id, method: "transfer", amount: made.body.data["total"], paid_at: new Date(CLOCK + 60_000).toISOString() });
        await stand.patch("orders", id, { status: "paid" });
        await stand.patch("orders", id, { status: "packed" });
        await stand.patch("orders", id, { status: "shipped", carrier: "UPS", tracking: "1Z999AA10123456784" });
        return stand.row("orders", id);
      };
      const reviewMails = async (order: Row): Promise<Row[]> => (await stand.rows("messages")).filter((m) => String(m["order_id"]) === String(order["id"]) && String(m["kind"]).startsWith("review-"));
      const settings = async (): Promise<Row> => (await stand.rows("settings"))[0]!;

      beforeAll(async () => {
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, "review_mail");
        shop = await shopOf(stand);
      }, 600_000);

      afterAll(async () => {
        await stand?.server.stop();
      });

      it("adds no review with the sample, so no sample review ever counts in a live total (LEG-14)", async () => {
        // Only the website's demo shows sample reviews (`src/sample/northline-data.json`); an install's sample has none.
        expect(await stand.rows("forms_reviews")).toEqual([]);
        expect(await stand.rows("forms_review_totals")).toEqual([]);
      });

      it("starts asking nobody and showing reviews, and queues nothing for a shipped order while it asks nobody", async () => {
        const row = await settings();
        expect([row["reviews_on"], row["reviews_public"], row["reviews_public_since"] ?? null]).toEqual([false, true, null]);
        const order = await shipped(await signedIn("ada"), [["NL-MUG-MOS", 1]]);
        expect(await reviewMails(order)).toEqual([]);
      }, 300_000);

      let asked: Row;
      let who: { tab: Shopper; who: { name: string; email: string } };
      it("asking, queues the request and the reminder about the order's dearest line, at the hours they are due", async () => {
        await stand.patch("settings", (await settings())["id"], { reviews_on: true });
        who = await signedIn("bea");
        asked = await shipped(who, [
          ["NL-MUG-MOS", 2],
          ["NL-BSH-EMB-M", 1],
        ]);
        const lines = (await stand.rows("order_lines")).filter((l) => String(l["order_id"]) === String(asked["id"]));
        const dearest = [...lines].sort((a, b) => num(b["line"]) - num(a["line"]))[0]!;
        expect([asked["channel"], String(asked["line_id"]), Number(asked["review_ask"])]).toEqual(["online", String(dearest["id"]), 1]);
        const queued = await until(async () => {
          const found = await reviewMails(asked);
          return found.length === 2 ? found : undefined;
        }, "the review request and its reminder queued", 60_000);
        expect(queued.map((m) => [m["kind"], Date.parse(String(m["due"])), String(m["line_id"]), m["status"]]).sort()).toEqual(
          [
            ["review-reminder", tenAfter(String(asked["arrives_to"]), 5), String(dearest["id"]), "queued"],
            ["review-request", tenAfter(String(asked["arrives_to"]), 1), String(dearest["id"]), "queued"],
          ].sort(),
        );
      }, 300_000);

      it("queues none for an order whose box said no", async () => {
        const order = await shipped(await signedIn("cy"), [["NL-BSH-EMB-M", 1]], { no_review_request: true });
        expect([order["no_review_request"], Number(order["review_ask"])]).toEqual([true, 0]);
        // Long enough for a producer to have queued one, if it would.
        await new Promise((resolve) => setTimeout(resolve, 5_000));
        expect(await reviewMails(order)).toEqual([]);
      }, 300_000);

      it("sends the request at its hour; its link names the product and takes one review, waiting, with its title", async () => {
        const due = tenAfter(String(asked["arrives_to"]), 1);
        // Adminium sends a review mail only with a stop link, and makes one only on a public https address, as a live
        // shop's is. Given before the clock moves: a sender that ran first would skip the mail for good. The stand's own
        // address comes back once the reminder has left the queue (the next case).
        ok(await stand.staff.put("/api/v1/settings/email", { publicOrigin: PUBLIC_ORIGIN }));
        await stand.server.setClock(due + 60_000);
        // A day and more on: the staff session has run out, as a person's would; signed in again.
        await stand.staff.signIn(ADMIN.email, ADMIN.password);
        const subject = subjectOf(MANIFEST_TEXT, "review-request");
        const sent = await until(async () => (await sinkMail(stand.server.sink)).find((m) => m.to.includes(who.who.email) && subject.test(m.subject)), "the review request in the sink", 180_000);
        const words = plain(sent.html);
        expect(words).toContain("Basalt");
        // The stop link, and never the line to write instead: a mail that could carry none is not sent at all.
        expect(words).toContain("Stop review requests");
        expect(words).not.toContain("Don't want these?");
        const token = /\/review#([A-Za-z0-9_.-]{20,})/.exec(sent.html)?.[1];
        expect(token, sent.html.slice(0, 2000)).toBeDefined();
        const tab = stand.shopper("shop");
        const read = await tab.raw("POST", "/api/v1/public/review-link", { token });
        expect(read.status, JSON.stringify(read.body).slice(0, 400)).toBe(200);
        expect([read.body.data["open"], read.body.data["reviewedAt"], read.body.data["about"]]).toEqual([true, null, "Basalt Rain Shell"]);
        const took = await tab.raw("POST", "/api/v1/public/review-link/take", { token, stars: 5, title: "Dry on the coast", body: "Three wet days and dry underneath." });
        expect(took.status, JSON.stringify(took.body).slice(0, 400)).toBe(201);
        const again = await tab.raw("POST", "/api/v1/public/review-link/take", { token, stars: 1, body: null });
        expect(again.status).not.toBe(201);
        const review = await until(async () => (await stand.rows("forms_reviews")).find((r) => String(r["subject_key"]) === String(asked["line_id"])), "the review in Forms", 30_000);
        expect([review["state"], num(review["stars"]), review["title"], review["about_name"]]).toEqual(["waiting", 5, "Dry on the coast", "Basalt Rain Shell"]);
        expect((await stand.row("order_lines", asked["line_id"]))["reviewed_at"]).not.toBeNull();
      }, 300_000);

      it("never sends the reminder once the line is reviewed", async () => {
        await stand.server.setClock(tenAfter(String(asked["arrives_to"]), 5) + 60_000);
        await stand.staff.signIn(ADMIN.email, ADMIN.password);
        let reminder: Row;
        try {
          // Still on the public address, so a reminder that went out would have been sent: it must not be.
          reminder = await until(async () => {
            const found = (await reviewMails(asked)).find((m) => m["kind"] === "review-reminder");
            return found !== undefined && found["status"] !== "queued" ? found : undefined;
          }, "the reminder to leave the queue", 180_000);
        } finally {
          ok(await stand.staff.put("/api/v1/settings/email", { publicOrigin: stand.server.base }));
        }
        expect(reminder["status"], JSON.stringify(reminder)).not.toBe("sent");
        const subject = subjectOf(MANIFEST_TEXT, "review-reminder");
        expect((await sinkMail(stand.server.sink)).filter((m) => m.to.includes(who.who.email) && subject.test(m.subject))).toEqual([]);
      }, 300_000);
    });
  });
});
