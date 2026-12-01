/**
 * THE BUYER'S WORDS ERASED WITH THE CUSTOMER (plan 84 §1b, E1b), ON SQLITE, POSTGRES AND MYSQL.
 *
 * An order line names no customer: the words printed on it are reached
 * through its order (`via: ["order_id", "customer_id"]`), and a return line's
 * through its return and that return's order (a return asked through the
 * order's own link has no customer of its own). The words are not personal
 * (the e-mails and the packing slip print them), so they go as copies, even
 * from an order the tax law keeps.
 *
 *   1. A signed-in customer's lettered orders (one shipped, its words changed
 *      by the owner on her word and a piece sent back through the order's own
 *      link; one paid), an order placed in her address by somebody not signed
 *      in, and another customer's lettered order with a return. Erased from
 *      the desk: the preview counts exactly the rows the erasure writes, and
 *      on her lines only the six columns that hold the words change (on her
 *      return's line, only its label). The other customer's lines and return
 *      lines are untouched. The order placed in her address without signing
 *      in is hers to Adminium: the shop's checkout finds the customer by the
 *      address typed and links the order to her (`identity`, never "proved"),
 *      as it does for the order's own name and address, so its words go too.
 *      Only an order with no customer at all keeps its words (no shop door
 *      makes one).
 *   2. The pieces made with words stay counted on her erased lines: a later
 *      save of such a line keeps the order closed to a customer's cancel.
 *   3. "Delete my details", from the customer's own account: the same six
 *      columns go on her lines and her return's, nobody else's.
 *
 * It runs with `CONTRACT=1` where a built Adminium and a built add-ons
 * checkout are, and says why it skipped otherwise.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, until, type Engine } from "./harness.ts";
import { ADD_ONS, customer, goodsOrder, num, place, PREFIX, shopOf, standUp, yes, type Row, type Shop, type Shopper, type Stand } from "./stand.ts";
import { WORDS_ON_A_LINE } from "../manifest/people.ts";

const why = missing() ?? ADD_ONS.map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? null;
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the erasure contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 4960);

/** The bottle that takes a name (twelve characters), and a pack that takes none. */
const BOTTLE = "NL-BTL-GLA";
const PACK = "NL-RDG28-SLA";
/** The six columns of an order line that hold the words, and the one of a return line. */
const LINE_COLUMNS: readonly string[] = WORDS_ON_A_LINE;
const RETURN_COLUMNS = ["line_label"];

interface Preview {
  goes: { kind: string; count: number; table?: string }[];
}

type Who = { name: string; email: string };

/** The row with only the given columns emptied: what an erasure leaves of `before`. */
const emptied = (before: Row, columns: readonly string[]): Row => ({ ...before, ...Object.fromEntries(columns.map((c) => [c, null])) });

describe.skipIf(why !== null)(`the buyer's words erased with the customer${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let stand: Stand;
      let shop: Shop;
      let linkRefs: Record<string, Row> = {};
      const mail = (who: string) => `${who}.${engine}@northline-shoppers.dev`;
      const person = (who: string): Who => ({ name: `${who.replace(/^./, (c) => c.toUpperCase())} Okafor`, email: mail(who) });

      const signedIn = async (who: string): Promise<{ tab: Shopper; who: Who }> => {
        const them = person(who);
        await customer(stand, them.name, them.email);
        const tab = await stand.rehearsing();
        await tab.signIn(stand.server, them.email);
        return { tab, who: them };
      };
      /** A goods order whose lines carry words where given: [sku, qty, words?]. */
      const order = (who: Who, lines: [string, number, string?][]) => {
        const write = goodsOrder(shop, who, "WA", "standard", lines.map(([sku, qty]) => [sku, qty]));
        write.children["order_lines"] = write.children["order_lines"]!.map((line, i) => (lines[i]![2] === undefined ? line : { values: { ...line.values, lettering: lines[i]![2] } }));
        return write;
      };
      /** Placed and paid online: the order, and its own link's code. */
      const paid = async (tab: Shopper, who: Who, lines: [string, number, string?][]): Promise<{ order: Row; token: string }> => {
        const made = await place(tab, stand.placeRef("goods", "online"), order(who, lines));
        expect(made.status, JSON.stringify(made.body).slice(0, 600)).toBe(201);
        await stand.payDemo(made.body.payUrl!);
        const row = await until(async () => {
          const found = await stand.row("orders", made.body.data["id"]);
          return found["status"] === "paid" ? found : undefined;
        }, "the order paid", 60_000);
        return { order: row, token: made.body.link!.token };
      };
      const ship = async (orderId: unknown) => {
        await stand.patch("orders", orderId, { status: "packed" });
        await stand.patch("orders", orderId, { status: "shipped", carrier: "UPS", tracking: "1Z999AA10123456784" });
      };
      /** The link key's entry on a table that creates. */
      const linkCreate = (table: string) => {
        const found = Object.entries(linkRefs).find(([ref, entry]) => new RegExp(`^${PREFIX}${table}(_verified)?(_\\d+)?$`).test(ref) && JSON.stringify(entry["actions"]).includes("create"));
        if (found === undefined) throw new Error(`no create entry on ${table} through the link: ${JSON.stringify(Object.keys(linkRefs))}`);
        return found[0];
      };
      /** A faulty piece of a line sent back through the order's own link, in its two writes: the return's line. */
      const returnByLink = async (orderId: unknown, token: string, lineId: unknown): Promise<Row> => {
        const link = stand.shopper("link");
        const opened = await link.openLink(token);
        expect(opened.status, JSON.stringify(opened.body).slice(0, 400)).toBe(200);
        const asked = await link.create(linkCreate("returns"), { values: { order_id: orderId, reason: "faulty", note: "The name peeled off" } });
        expect(asked.status, JSON.stringify(asked.body).slice(0, 600)).toBe(201);
        const piece = await link.create(linkCreate("return_lines"), { values: { return_id: asked.body.data["id"], line_id: lineId, qty: 1 } });
        expect(piece.status, JSON.stringify(piece.body).slice(0, 600)).toBe(201);
        return piece.body.data;
      };
      const linesOf = async (orderId: unknown) => (await stand.rows("order_lines")).filter((l) => String(l["order_id"]) === String(orderId)).sort((a, b) => num(a["id"]) - num(b["id"]));
      /** Every order line and return line, by its key: what an erasure is compared with. */
      const snapshot = async () => ({
        lines: new Map((await stand.rows("order_lines")).map((l) => [String(l["id"]), l])),
        returns: new Map((await stand.rows("return_lines")).map((l) => [String(l["id"]), l])),
      });

      beforeAll(async () => {
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, "erase");
        shop = await shopOf(stand);
        const config = ok(await new Caller(stand.server.base, { origin: stand.server.base, authorization: `Bearer ${stand.linkKey}` }).get<{ data?: { refs?: Record<string, Row> } }>("/api/v1/public/config"));
        linkRefs = config.data?.refs ?? {};
      }, 600_000);

      afterAll(async () => {
        await stand?.server.stop();
      });

      let lea: { tab: Shopper; who: Who };
      let shipped: Row;
      let open: Row;
      let guestOrder: Row;
      let theirs: Set<string>;
      let theirReturn: Row;
      let maxLines: Row[];
      let maxReturn: Row;
      let before: Awaited<ReturnType<typeof snapshot>>;

      it("erases her words from the desk on every line of her orders and her return, and nobody else's", async () => {
        lea = await signedIn("lea");
        // Shipped: the owner changed a name on her word while it was paid, and a piece came back through the order's link.
        const first = await paid(lea.tab, lea.who, [[BOTTLE, 1, "Lena"], [BOTTLE, 2, "Tom"], [PACK, 1]]);
        shipped = first.order;
        const [lena] = await linesOf(shipped["id"]);
        await stand.patch("order_lines", lena!["id"], { lettering: "Lena M", lettering_change_reason: "Asked for Lena M, not Lena" });
        await ship(shipped["id"]);
        theirReturn = await returnByLink(shipped["id"], first.token, lena!["id"]);
        // Paid, not yet packed.
        open = (await paid(lea.tab, lea.who, [[BOTTLE, 1, "Mia"]])).order;
        // Somebody not signed in orders in her address: Adminium finds her by it and links the order to her.
        const guestTab = await stand.rehearsing();
        guestOrder = (await paid(guestTab, { name: "L. Okafor", email: lea.who.email }, [[BOTTLE, 1, "Gus"]])).order;
        // Another customer's lettered order, shipped, a piece sent back the same way.
        const max = await signedIn("max");
        const theirs$ = await paid(max.tab, max.who, [[BOTTLE, 1, "Max"]]);
        await ship(theirs$.order["id"]);
        maxLines = await linesOf(theirs$.order["id"]);
        maxReturn = await returnByLink(theirs$.order["id"], theirs$.token, maxLines[0]!["id"]);

        const customerId = String((await stand.rows("customers")).find((c) => c["email"] === lea.who.email)!["id"]);
        expect([shipped, open, guestOrder].map((o) => String(o["customer_id"]))).toEqual([customerId, customerId, customerId]);
        expect(yes((await stand.row("orders", guestOrder["id"]))["customer_proved"])).toBe(false);
        theirs = new Set([...(await linesOf(shipped["id"])), ...(await linesOf(open["id"])), ...(await linesOf(guestOrder["id"]))].map((l) => String(l["id"])));
        before = await snapshot();
        const changed = before.lines.get(String(lena!["id"]))!;
        expect([changed["lettering"], changed["lettering_as_ordered"], changed["lettering_change_reason"]]).toEqual(["Lena M", "Lena", "Asked for Lena M, not Lena"]);
        expect(String(changed["line_label"])).toContain("Lena M");
        expect(String(before.returns.get(String(theirReturn["id"]))!["line_label"])).toContain("Lena M");

        const address = lea.who.email;
        const preview = ok(await stand.staff.post<{ data: Preview }>("/api/v1/privacy/erase/preview", { address })).data;
        // By the table's own name (a database with schemas says it as `public.…`, SQLite as `main.…`).
        const goes = Object.fromEntries(preview.goes.filter((item) => item.kind === "copy").map((item) => [String(item.table).split(".").pop(), item.count]));
        const erased = ok(await stand.staff.post<{ data: { counts: Record<string, number> } }>("/api/v1/privacy/erase", { address, confirm: address })).data.counts;
        const counted = (table: string) => Object.entries(erased).find(([source]) => source.startsWith("copy-") && source.endsWith(`-${table}`))?.[1];
        // The preview counts exactly the rows the erasure writes: every line of her three orders, and her return's line.
        expect(goes[`${PREFIX}order_lines`], JSON.stringify({ goes: preview.goes, erased })).toBe(theirs.size);
        expect(counted("order_lines")).toBe(goes[`${PREFIX}order_lines`]);
        expect(goes[`${PREFIX}return_lines`]).toBe(1);
        expect(counted("return_lines")).toBe(1);

        const after = await snapshot();
        for (const [key, line] of before.lines) {
          // Her lines: the six columns that hold the words, and nothing else. Anybody else's: nothing.
          expect(after.lines.get(key), `order line ${key}`).toEqual(theirs.has(key) ? emptied(line, LINE_COLUMNS) : line);
        }
        for (const [key, line] of before.returns) {
          expect(after.returns.get(key), `return line ${key}`).toEqual(key === String(theirReturn["id"]) ? emptied(line, RETURN_COLUMNS) : line);
        }
        // The other customer's words stay, on the line and on the return's.
        expect(after.lines.get(String(maxLines[0]!["id"]))!["lettering"]).toBe("Max");
        expect(String(after.returns.get(String(maxReturn["id"]))!["line_label"])).toContain("Max");
        // Her kept orders still count the pieces made with words, and still close a paid one to her cancel.
        expect(num((await stand.row("orders", shipped["id"]))["lettered_pieces"])).toBe(3);
        expect(num((await stand.row("orders", open["id"]))["self_cancel"])).toBe(0);
      }, 900_000);

      it("keeps the pieces made with words counted when the desk saves an erased line again", async () => {
        const [line] = await linesOf(open["id"]);
        expect(line!["lettering"]).toBeNull();
        await stand.patch("order_lines", line!["id"], { lettering: "" });
        expect(num((await stand.row("order_lines", line!["id"]))["kept_back"])).toBe(1);
        const order = await stand.row("orders", open["id"]);
        expect([num(order["lettered_pieces"]), num(order["self_cancel"]), order["status"]]).toEqual([1, 0, "paid"]);
      }, 120_000);

      it("erases a customer's words on her own \"Delete my details\", and nobody else's", async () => {
        const nora = await signedIn("nora");
        const placed = await paid(nora.tab, nora.who, [[BOTTLE, 1, "Nils"], [PACK, 1]]);
        await ship(placed.order["id"]);
        const [nils] = await linesOf(placed.order["id"]);
        const back = await returnByLink(placed.order["id"], placed.token, nils!["id"]);
        const hers = new Set((await linesOf(placed.order["id"])).map((l) => String(l["id"])));
        const was = await snapshot();
        // "Delete my details" asks for a code confirmed moments ago: signed in again, then asked.
        await nora.tab.signIn(stand.server, nora.who.email);
        const forgot = await nora.tab.raw("DELETE", "/api/v1/public/account");
        expect(forgot.status, JSON.stringify(forgot.body).slice(0, 600)).toBe(200);
        const after = await until(async () => {
          const now = await snapshot();
          return now.lines.get(String(nils!["id"]))!["lettering"] === null ? now : undefined;
        }, "her words gone", 60_000);
        for (const [key, line] of was.lines) expect(after.lines.get(key), `order line ${key}`).toEqual(hers.has(key) ? emptied(line, LINE_COLUMNS) : line);
        for (const [key, line] of was.returns) expect(after.returns.get(key), `return line ${key}`).toEqual(key === String(back["id"]) ? emptied(line, RETURN_COLUMNS) : line);
        expect(num((await stand.row("orders", placed.order["id"]))["lettered_pieces"])).toBe(1);
      }, 600_000);
    });
  });
});
