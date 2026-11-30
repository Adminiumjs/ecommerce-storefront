/**
 * THE BUYER'S WORDS ON A BUILT ADMINIUM (plan 84 §1b), ON SQLITE, POSTGRES AND MYSQL.
 *
 * The sample's insulated bottle takes a name of up to twelve characters. A
 * signed-in shopper, through the shop's own door:
 *
 *   1. orders it twice in one colour with two names: two lines, each with its
 *      words as printed (trimmed), its label with the words for the packing
 *      slip and the e-mails, and the review's label without them; the order
 *      counts the pieces made with words, and the confirmation says they don't
 *      come back;
 *   2. is refused words on a product that takes none, words past the limit,
 *      a link, a handle, an emoji, five digits; "Lena 10" goes through;
 *   3. once it is paid, can't cancel it (the pieces may be printed), where an
 *      order without words still can be;
 *   4. once it is shipped, sends a lettered piece back only as faulty;
 *   5. and the owner changes the words on the customer's word: what was
 *      ordered stays, and the customer gets the "words changed" e-mail.
 *
 * It runs with `CONTRACT=1` where a built Adminium and a built add-ons
 * checkout are, and says why it skipped otherwise.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { ENGINES, missing, missingAddOn, PORTS_PER_ENGINE, until, type Engine } from "./harness.ts";
import { ADD_ONS, PREFIX, customer, goodsOrder, inbox, num, place, retryKey, shopOf, standUp, type Row, type Shop, type Shopper, type Stand } from "./stand.ts";

const why = missing() ?? ADD_ONS.map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? null;
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the lettering contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 4960);

/** The bottle that takes a name (twelve characters), and a pack that takes none. */
const BOTTLE = "NL-BTL-GLA";
const PACK = "NL-RDG28-SLA";

describe.skipIf(why !== null)(`the buyer's words on a built Adminium${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let stand: Stand;
      let shop: Shop;
      const mail = (who: string) => `${who}.${engine}@northline-shoppers.dev`;

      const signedIn = async (who: string): Promise<{ tab: Shopper; who: { name: string; email: string } }> => {
        const person = { name: `${who.replace(/^./, (c) => c.toUpperCase())} Lindqvist`, email: mail(who) };
        await customer(stand, person.name, person.email);
        const tab = await stand.rehearsing();
        await tab.signIn(stand.server, person.email);
        return { tab, who: person };
      };
      /** A goods order whose lines carry words where given: [sku, qty, words?]. */
      const order = (who: { name: string; email: string }, lines: [string, number, string?][]) => {
        const write = goodsOrder(shop, who, "WA", "standard", lines.map(([sku, qty]) => [sku, qty]));
        write.children["order_lines"] = write.children["order_lines"]!.map((line, i) => (lines[i]![2] === undefined ? line : { values: { ...line.values, lettering: lines[i]![2] } }));
        return write;
      };
      const paid = async (made: { body: { data: Row; payUrl?: string | null } }) => {
        await stand.payDemo(made.body.payUrl!);
        return until(async () => {
          const row = await stand.row("orders", made.body.data["id"]);
          return row["status"] === "paid" ? row : undefined;
        }, "the order paid", 60_000);
      };
      /** A kind's one e-mail about an order, once it left the outbox: sent with no error, and the mail the sink holds. */
      const sentMail = async (kind: string, orderId: unknown, number: string) => {
        const message = await until(async () => {
          const rows = (await stand.rows("messages")).filter((m) => m["kind"] === kind && String(m["order_id"]) === String(orderId));
          return rows.some((m) => m["status"] !== "queued") ? rows : undefined;
        }, `the ${kind} e-mail to leave the outbox`, 120_000);
        expect(message.map((m) => [m["status"], m["error"] ?? null]), kind).toEqual([["sent", null]]);
        // A rehearsal's mail goes to the person rehearsing, its subject marked so: found by the order's number.
        return until(async () => (await inbox(stand.server)).filter((m) => m.subject.includes(number)).find((m) => (kind === "order-paid" ? /paid/i.test(m.subject) : /changed the words/i.test(m.subject))), `the ${kind} mail`, 60_000);
      };
      const linesOf = async (orderId: unknown) => (await stand.rows("order_lines")).filter((l) => String(l["order_id"]) === String(orderId)).sort((a, b) => num(a["id"]) - num(b["id"]));

      beforeAll(async () => {
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, "lettering");
        shop = await shopOf(stand);
      }, 600_000);

      afterAll(async () => {
        await stand?.server.stop();
      });

      let lena: { tab: Shopper; who: { name: string; email: string } };
      let named: Row;
      it("takes two names in one colour as two lines, each with its words, and says they don't come back", async () => {
        lena = await signedIn("lena");
        const made = await place(lena.tab, stand.placeRef("goods", "online"), order(lena.who, [[BOTTLE, 1, "  Lena  "], [BOTTLE, 2, "Tom"]]));
        expect(made.status, JSON.stringify(made.body).slice(0, 600)).toBe(201);
        // Placing answers no words back: the answer goes to whoever placed it.
        expect(JSON.stringify(made.body)).not.toContain("Tom");
        const lines = await linesOf(made.body.data["id"]);
        expect(lines.map((l) => [l["lettering"], num(l["qty"]), num(l["kept_back"])])).toEqual([
          ["Lena", 1, 1],
          ["Tom", 2, 2],
        ]);
        expect(lines[0]!["lettering_as_ordered"]).toBe("Lena");
        expect(String(lines[0]!["line_label"])).toContain("“Lena”");
        expect(String(lines[0]!["variant_label"])).not.toContain("Lena");
        named = await paid(made);
        expect(num(named["lettered_pieces"])).toBe(3);
        expect(num(named["self_cancel"])).toBe(0);
        const confirmation = await sentMail("order-paid", named["id"], String(named["number"]));
        expect(confirmation.text).toContain("“Lena”");
        expect(confirmation.text).toContain("“Tom”");
        expect(confirmation.text).toContain("can't be sent back unless they're faulty");
      }, 300_000);

      it("refuses words a product doesn't take, past its limit, or that aren't plain; takes a name with a number", async () => {
        const who = { name: "Tara Lindqvist", email: mail("tara") };
        const ask = (lines: [string, number, string?][]) => lena.tab.quote(stand.placeRef("goods", "online"), order(who, lines));
        const refusedOn = (reply: { status: number; params: Row }) => [reply.status >= 400, reply.params["child"], reply.params["column"]];
        expect(refusedOn(await ask([[PACK, 1, "Lena"]]))).toEqual([true, "order_lines", "lettering"]);
        expect(refusedOn(await ask([[BOTTLE, 1, "Maximiliane B"]]))).toEqual([true, "order_lines", "lettering"]);
        for (const words of ["lena.com", "@lena", "Lena 🐱", "12345"]) expect(refusedOn(await ask([[BOTTLE, 1, words]])), words).toEqual([true, "order_lines", "lettering"]);
        expect((await ask([[BOTTLE, 1, "Lena 10"]])).status).toBe(200);
        expect((await ask([[BOTTLE, 1, "Zoë-Marie"]])).status).toBe(200);
        // Two lines of one colour, neither with words: taken (the shop merges them; Adminium keeps no key on the words).
        expect((await ask([[PACK, 1], [PACK, 1]])).status).toBe(200);
      }, 120_000);

      it("lets the customer cancel a paid order without words, never one with words", async () => {
        const plain = await place(lena.tab, stand.placeRef("goods", "online"), order(lena.who, [[PACK, 1]]));
        expect(plain.status, JSON.stringify(plain.body).slice(0, 400)).toBe(201);
        const plainPaid = await paid(plain);
        const own = `${PREFIX}orders_verified`;
        const words = await lena.tab.patch(own, named["id"], { status: "cancelled", cancel_reason: "customer" });
        expect(words.status).toBeGreaterThanOrEqual(400);
        expect((await stand.row("orders", named["id"]))["status"]).toBe("paid");
        const cancelled = await lena.tab.patch(own, plainPaid["id"], { status: "cancelled", cancel_reason: "customer" });
        expect(cancelled.status, JSON.stringify(cancelled.body).slice(0, 400)).toBe(200);
      }, 240_000);

      it("changes the words on the customer's word: what was ordered stays, and the customer is told", async () => {
        const [first] = await linesOf(named["id"]);
        await stand.patch("order_lines", first!["id"], { lettering: "Lena M", lettering_change_reason: "Asked by e-mail" });
        await stand.patch("orders", named["id"], { words_changed_at: new Date().toISOString() });
        const after = await stand.row("order_lines", first!["id"]);
        expect([after["lettering"], after["lettering_as_ordered"]]).toEqual(["Lena M", "Lena"]);
        expect(String(after["line_label"])).toContain("“Lena M”");
        const told = await sentMail("order-words-changed", named["id"], String(named["number"]));
        expect(told.text).toContain("“Lena M”");
      }, 180_000);

      it("takes a lettered piece back only as faulty", async () => {
        await stand.patch("orders", named["id"], { status: "packed" });
        await stand.patch("orders", named["id"], { status: "shipped", carrier: "UPS", tracking: "1Z999AA10123456784" });
        const [first] = await linesOf(named["id"]);
        const askRef = `${PREFIX}returns_verified_2`;
        const mind = await lena.tab.create(askRef, { values: { order_id: named["id"], reason: "mind", client_key: retryKey("rt") }, children: { return_lines: [{ values: { line_id: first!["id"], qty: 1 } }] } });
        expect(mind.status).toBeGreaterThanOrEqual(400);
        const faulty = await lena.tab.create(askRef, { values: { order_id: named["id"], reason: "faulty", note: "The name is printed crooked", client_key: retryKey("rt") }, children: { return_lines: [{ values: { line_id: first!["id"], qty: 1 } }] } });
        expect(faulty.status, JSON.stringify(faulty.body).slice(0, 600)).toBe(201);
      }, 180_000);
    });
  });
});
