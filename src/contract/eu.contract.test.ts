/**
 * NORTHLINE GOES TO GERMANY: THE COUNTRY ON THE ORDER AND PRICES THAT INCLUDE VAT (OS-EU).
 *
 * On each engine, Northline installed with its add-ons and its sample at the
 * sample's moment, then:
 *
 *   - A SHOP FROM BEFORE READS AS IT DID: its settings say the US and sales
 *     tax added, its regions are the US's, and a Washington order ships to
 *     the US with the state's tax on top and no VAT; its bank details are
 *     the same four lines;
 *   - THE OWNER SWITCHES: the shop's country Germany, prices including 19 %
 *     VAT, an IBAN and a BIC, and two regions that are whole countries
 *     (Germany in place of Delaware, whose code it is, and Austria);
 *   - A GERMAN ORDER: its country copied from its region, no tax added even
 *     where the region still carries a sales tax rate, the VAT inside the
 *     goods and shipping worked out exactly, its lines giving back no tax on
 *     a return, and the paid e-mail saying "Incl. VAT 19%", its receipt the
 *     same VAT at its rate;
 *   - an Austrian order ships to Austria; a gift-cards-only order takes the
 *     shop's own country;
 *   - the Washington order placed before the switch keeps its figures.
 *
 * It runs with `CONTRACT=1` where a built Adminium and a built add-ons
 * checkout are, and says why it skipped otherwise.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, until, type Engine } from "./harness.ts";
import { plain } from "./mail.ts";
import { ADD_ONS, ADMIN, giftOrder, goodsOrder, inbox, num, place, shopOf, standUp, type Row, type Shop, type Shopper, type Stand } from "./stand.ts";
import { vatInside } from "../vat.ts";

const why = missing() ?? ADD_ONS.map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? null;
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the EU contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5460);
const money = (value: unknown) => num(value).toFixed(2);
const cents = (value: unknown) => Math.round(num(value) * 100);

describe.skipIf(why !== null)(`Northline sells from Germany on a built Adminium${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let stand: Stand;
      let shop: Shop;
      let paying: Shopper;
      let before: Row;
      const who = (name: string) => ({ name: `${name} Hale`, email: `${name.toLowerCase()}.${engine}@northline-shoppers.dev` });

      /** The words of an order's receipt, as the shop's team draws it: styles and tags left out. */
      const receipt = async (id: unknown) => {
        const drawn = ok(await stand.staff.post<{ printUrl: string }>("/api/v1/apps/ecommerce-shop/documents/render", { kind: "receipt", ref: "orders", pk: { id } }), 201);
        return String((await stand.staff.get(drawn.printUrl)).body).replace(/<(style|script)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
      };

      beforeAll(async () => {
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, "eu");
        shop = await shopOf(stand);
        paying = await stand.rehearsing();
      }, 600_000);

      afterAll(async () => {
        await stand?.server.stop();
      });

      it("reads as a US shop always did: its country, sales tax added, its regions the US's, its bank details four lines", async () => {
        const settings = (await stand.rows("settings"))[0]!;
        expect([settings["home_country"], settings["tax_mode"], money(settings["vat_rate"])]).toEqual(["US", "added", "0.00"]);
        expect(settings["transfer_details"]).toBe([settings["transfer_name"], settings["transfer_bank"], settings["transfer_routing"], settings["transfer_account"]].join("\n"));
        const countries = new Set((await stand.rows("regions")).map((r) => r["country"]));
        expect([...countries]).toEqual(["US"]);
      });

      it("ships a Washington order to the US, the state's tax on top and no VAT", async () => {
        const made = await place(paying, stand.placeRef("goods", "online"), goodsOrder(shop, who("Ada"), "WA", "standard", [["NL-RDG28-SLA", 1]]));
        expect(made.status, JSON.stringify(made.body).slice(0, 800)).toBe(201);
        before = made.body.data;
        expect([before["ship_country"], before["tax_mode"], before["vat"]]).toEqual(["US", "added", null]);
        expect([before["goods"], before["shipping"], before["tax"], before["total"]].map(money)).toEqual(["129.00", "0.00", "8.39", "137.39"]);
      });

      it("switches to Germany: its country, prices including 19 % VAT, an IBAN and BIC, and two whole-country regions", async () => {
        const settings = (await stand.rows("settings"))[0]!;
        const saved = await stand.patch("settings", settings["id"], { home_country: "DE", tax_mode: "included", vat_rate: "19", transfer_iban: "DE89 3704 0044 0532 0130 00", transfer_bic: "COBADEFFXXX" });
        expect([saved["home_country"], saved["tax_mode"], money(saved["vat_rate"])]).toEqual(["DE", "included", "19.00"]);
        // The US lines, then the IBAN and BIC, each labelled: what a transfer order is told to pay into.
        expect(String(saved["transfer_details"]).split("\n").slice(-2)).toEqual(["IBAN DE89 3704 0044 0532 0130 00", "BIC COBADEFFXXX"]);
        // Delaware's code is Germany's: the region becomes Germany, still carrying a sales tax rate it must not add.
        const delaware = shop.region("DE");
        await stand.patch("regions", delaware["id"], { name: "Deutschland", country: "DE", tax_rate: "5" });
        const alaska = shop.region("AK");
        const austria = await stand.create("regions", { code: "AT", name: "Österreich", zone_id: alaska["zone_id"], tax_rate: "0" });
        // A new region takes the shop's own country unless told: Austria is told.
        expect(austria["country"]).toBe("DE");
        await stand.patch("regions", austria["id"], { country: "AT" });
        shop = await shopOf(stand);
      });

      it("places a German order: its country copied, no tax added, the VAT inside worked out exactly", async () => {
        const made = await place(paying, stand.placeRef("goods", "online"), goodsOrder(shop, who("Bea"), "DE", "standard", [["NL-RDG28-SLA", 1]]));
        expect(made.status, JSON.stringify(made.body).slice(0, 800)).toBe(201);
        const order = made.body.data;
        expect([order["ship_country"], order["tax_mode"], money(order["vat_rate"])]).toEqual(["DE", "included", "19.00"]);
        // 129.00 × 19 ÷ 119 = 20.596… → 20.60, and nothing on top.
        expect([order["goods"], order["shipping"], order["tax"], order["vat"], order["total"]].map(money)).toEqual(["129.00", "0.00", "0.00", "20.60", "129.00"]);
        expect(cents(order["vat"])).toBe(vatInside(cents(order["net"]) + cents(order["shipping"]), "19"));
        // A return of its line gives back what was paid, with no tax added: the line's rate is none.
        const lines = (await stand.rows("order_lines")).filter((l) => String(l["order_id"]) === String(order["id"]));
        expect(lines.map((l) => money(l["tax_rate"]))).toEqual(["0.00"]);
        // The dry run said the same before it was placed.
        expect([money(made.quoted["vat"]), money(made.quoted["total"])]).toEqual(["20.60", "129.00"]);

        // Paid, its e-mail says the VAT the total includes. (A rehearsal's mail goes to the person rehearsing.)
        await stand.payDemo(made.body.payUrl!);
        const message = await until(async () => (await stand.rows("messages")).find((m) => m["kind"] === "order-paid" && String(m["order_id"]) === String(order["id"]) && m["status"] !== "queued"), "the paid e-mail to leave the outbox", 120_000);
        expect([message["status"], message["error"] ?? null]).toEqual(["sent", null]);
        const mail = await until(async () => (await inbox(stand.server)).find((m) => m.to.includes(ADMIN.email) && m.subject.includes(`Your order ${String(order["number"])} is paid`)), "the paid e-mail in the sink", 60_000);
        const words = plain(mail.html);
        expect(words).toMatch(/Incl\. VAT 19\s?%\s*\S*20\.60/);
        expect(words).not.toMatch(/Tax · /);
        // So does its receipt, with the goods before it: 108.40 and 20.60 are the 129.00 paid.
        expect(await receipt(order["id"])).toMatch(/Subtotal\s+\S*108\.40\s.*19\s?%\s+\S*20\.60\s.*Total\s+\S*129\.00/);
      }, 180_000);

      it("works the VAT out on the shipping too: an order under the free threshold", async () => {
        const made = await place(paying, stand.placeRef("goods", "online"), goodsOrder(shop, who("Cleo"), "DE", "standard", [["NL-BEA-MOS", 1]]));
        expect(made.status, JSON.stringify(made.body).slice(0, 800)).toBe(201);
        const order = made.body.data;
        expect(cents(order["shipping"])).toBeGreaterThan(0);
        expect(cents(order["total"])).toBe(cents(order["net"]) + cents(order["shipping"]));
        expect(cents(order["vat"])).toBe(vatInside(cents(order["net"]) + cents(order["shipping"]), "19"));
        // The receipt's rows before tax, its VAT and its total add up, to the cent.
        const row = await stand.row("orders", order["id"]);
        expect(cents(row["receipt_goods"]) + cents(row["receipt_ship"]) + cents(row["vat"])).toBe(cents(row["total"]));
        const paper = await receipt(order["id"]);
        for (const figure of ["receipt_goods", "receipt_ship", "vat", "total"]) expect(paper, figure).toContain(money(row[figure]));
      });

      it("ships an Austrian order to Austria", async () => {
        const made = await place(paying, stand.placeRef("goods", "online"), goodsOrder(shop, who("Dora"), "AT", "standard", [["NL-RDG28-SLA", 1]]));
        expect(made.status, JSON.stringify(made.body).slice(0, 800)).toBe(201);
        expect([made.body.data["ship_country"], money(made.body.data["tax"])]).toEqual(["AT", "0.00"]);
      });

      it("gives a gift-cards-only order the shop's own country", async () => {
        const made = await place(paying, stand.placeRef("gift", "online"), giftOrder(shop, who("Eve"), [{ amount: 25, to_name: "Finn", to_email: `finn.${engine}@northline-shoppers.dev` }]));
        expect(made.status, JSON.stringify(made.body).slice(0, 800)).toBe(201);
        expect([made.body.data["ship_country"], money(made.body.data["tax"])]).toEqual(["DE", "0.00"]);
      });

      it("keeps the order placed before the switch as it was", async () => {
        const row = await stand.row("orders", before["id"]);
        expect([row["ship_country"], row["tax_mode"], row["vat"]]).toEqual(["US", "added", null]);
        expect([row["tax"], row["total"]].map(money)).toEqual(["8.39", "137.39"]);
        expect(await receipt(before["id"])).toMatch(/Subtotal\s+\S*129\.00\s.*6\.5\s?%\s+\S*8\.39\s.*Total\s+\S*137\.39/);
      });
    });
  });
});
