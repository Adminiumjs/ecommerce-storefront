/**
 * @vitest-environment jsdom
 *
 * THE DESK OF A SHOP THAT SELLS FROM EUROPE (OS-EU): its settings and one order.
 *
 * Northline as it is reads as before: sales tax by state, no note. A shop
 * whose regions take no tax is told how to switch to its country and prices
 * that include VAT, in a note that pauses nothing; the switch saves the
 * country, the mode, the rate, and an IBAN whose check digits hold. An order
 * whose prices include VAT shows the VAT in its total, no tax added, and its
 * German address the German way.
 */
import { afterEach, describe, expect, it } from "vitest";

import { FakeDoor } from "./testing/fakeDoor.ts";
import { ownerData } from "./testing/fixture.ts";
import { $, main, mount, press, type, unmount } from "./testing/mount.tsx";

afterEach(unmount);

const field = (id: string) => document.getElementById(id) as HTMLInputElement;

describe("the settings of a shop selling from Europe", () => {
  it("leaves a US shop that adds sales tax as it was: no note, the states' rates", async () => {
    await mount(new FakeDoor("owner"), { view: "settings" });
    expect(main()).not.toContain("Selling from outside the US?");
    expect((field("set-tax_mode") as unknown as HTMLSelectElement).value).toBe("added");
    expect(main()).toContain("Washington");
    expect(field("set-vat_rate")).toBeNull();
  });

  it("tells a shop whose regions take no tax how to switch, and saves the switch", async () => {
    const data = ownerData();
    for (const r of data.regions) r["tax_rate"] = "0.000";
    const door = new FakeDoor("owner", { data });
    await mount(door, { view: "settings" });
    expect(main()).toContain("Selling from outside the US?");
    expect(main()).toContain("Nothing pauses while you do.");
    await type(field("set-tax_mode"), "included");
    // Switched: the VAT rate asked, the note gone, the states' sales tax no longer listed.
    expect(main()).not.toContain("Selling from outside the US?");
    expect(main()).toContain("show the VAT each order includes");
    await type(field("set-home_country"), "Germany");
    await type(field("set-vat_rate"), "19");
    await type(field("set-transfer_iban"), "DE89 3704 0044 0532 0130 01");
    await type(field("set-transfer_bic"), "COBADEFF");
    await press("Save");
    expect(main()).toContain("Enter the country's two letters, like DE.");
    expect(main()).toContain("This IBAN's check digits don't add up.");
    expect(door.ops("saveSettings")).toEqual([]);
    await type(field("set-home_country"), "de");
    await type(field("set-transfer_iban"), "de89370400440532013000");
    await press("Save");
    expect(door.ops("saveSettings")).toEqual([[{ tax_mode: "included", home_country: "DE", vat_rate: "19", transfer_iban: "DE89 3704 0044 0532 0130 00", transfer_bic: "COBADEFF" }]]);
  });
});

describe("an order whose prices include VAT", () => {
  it("shows the VAT in its total, adds no tax, and writes its address the German way", async () => {
    const data = ownerData();
    data.settings!["home_country"] = "DE";
    const order = data.orders.find((o) => o.id === 65)!;
    Object.assign(order, { tax_mode: "included", vat_rate: "19.000", tax: "0.00", vat: "32.88", total: "204.15", ship_country: "AT", state_code: "AT", city: "Wien", zip: "1010" });
    await mount(new FakeDoor("owner", { data }), { view: "order", orderId: 65 });
    expect(main()).toContain("Incl. VAT 19.0%");
    expect(main()).not.toContain("Tax · AT");
    expect($(".dk-address")?.textContent).toContain("1010 Wien");
    expect($(".dk-address")?.textContent).toContain("Austria");
  });
});
