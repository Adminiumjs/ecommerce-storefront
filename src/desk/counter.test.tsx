/**
 * @vitest-environment jsdom
 *
 * SELLING IN PERSON: the person's own language and look, the desk-only
 * manager, a sale at the counter paid in cash, and goods handed over.
 */
import { afterEach, describe, expect, it } from "vitest";

import type { CounterSale } from "./door.ts";
import { FakeDoor } from "./testing/fakeDoor.ts";
import { $, $$, button, clickEl, main, mount, press, settle, type, unmount } from "./testing/mount.tsx";
import { ownerData } from "./testing/fixture.ts";

afterEach(unmount);

/** The price is asked a moment after the last tap. */
const priced = async () => {
  await new Promise((resolve) => setTimeout(resolve, 400));
  await settle();
};
const navLabels = () => $$(".dk-nav-link .dk-nav-label").map((n) => n.textContent);

describe("the person's language and light/dark", () => {
  it("opens from the top bar, and changes both, kept in their account", async () => {
    const door = new FakeDoor("owner");
    await mount(door);
    await press("Language and appearance");
    const select = $(".dk-prefs-panel select") as HTMLSelectElement;
    expect(select.value).toBe("en-US");
    await press("Dark");
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    expect(button("Dark")?.getAttribute("aria-pressed")).toBe("true");
    await type(select, "de-DE");
    expect(document.documentElement.getAttribute("lang")).toBe("de-DE");
    expect(navLabels()).toContain("Verkaufen");
    expect(door.ops("savePrefs")).toEqual([[{ theme: "dark" }], [{ locale: "de-DE" }]]);
    // Back to the device's own look.
    await press("System");
    expect(document.documentElement.hasAttribute("data-theme")).toBe(false);
  });
});

describe("the manager", () => {
  it("has the owner's whole desk, named as the manager, with no way into the console", async () => {
    await mount(new FakeDoor("manager"));
    expect(navLabels()).toEqual(["Today", "Sell", "Orders", "Packing", "Returns", "Products", "Reviews", "Customers", "Settings", "Skin"]);
    expect($(".dk-side-role")?.textContent).toBe("Manager");
    await clickEl($$(".dk-nav-link").find((a) => a.textContent?.includes("Settings"))!);
    expect($$("a.dk-link[target=_top]")).toEqual([]);
  });

  it("is not the packer's to sell", async () => {
    await mount(new FakeDoor("packer"));
    expect(navLabels()).not.toContain("Sell");
  });
});

describe("a sale at the counter", () => {
  it("adds what the buyer takes, shows Adminium's total and the change, and sells it for cash, handed over", async () => {
    const door = new FakeDoor("owner");
    await mount(door, { view: "sell" });
    expect($("h1")?.textContent).toBe("Sell in person");
    expect(button("Cash received")?.disabled).toBe(true);
    await press("Add one Basalt Rain Shell · Slate · M");
    await press("Add one Basalt Rain Shell · Slate · M");
    await press("Add one Cascade 45 Trekking Pack · Moss · M/L");
    await priced();
    const sum = $(".dk-sell-sum")?.textContent ?? "";
    expect(sum).toContain("$597.00");
    await type($("#sell-given")!, "600");
    expect(main()).toContain("Change to give$3.00");
    await press("Cash received: $597.00");
    const [[sale, total]] = door.ops("sell") as [[CounterSale, string]];
    expect(total).toBe("597.00");
    expect(sale).toMatchObject({ name: "Walk-in customer", email: null, phone: null, delivery: "now", ship: null, language: "en-US" });
    expect(sale.lines.map((l) => [l.variantId, l.qty])).toEqual([
      [102, 2],
      [200, 1],
    ]);
    expect(main()).toContain("Order NL-1500 is in the shop's orders · handed over");
    // The next buyer starts with an empty sale.
    expect($(".dk-sell-lines")).toBeNull();
  });

  it("asks an address and a service before a sale that ships, and sends them", async () => {
    const door = new FakeDoor("owner");
    await mount(door, { view: "sell" });
    await press("Add one Cascade 45 Trekking Pack · Moss · M/L");
    await type($("#sell-name")!, "Ana Ruiz");
    await clickEl($$("[role=radio]").find((r) => r.textContent?.includes("Sent by parcel"))!);
    await priced();
    expect(main()).toContain("Fill in the address and choose how it ships.");
    expect(button("Cash received: $226.50")?.disabled).toBe(true);
    await type($("#sell-address_line1")!, "12 Fir Lane");
    await type($("#sell-zip")!, "97201");
    await type($("#sell-city")!, "Portland");
    const region = $("#sell-region") as HTMLSelectElement | null;
    if (region !== null) await type(region, String(ownerData().regions.find((r) => r["code"] === "OR")!.id));
    const offer = $("#sell-offer") as HTMLSelectElement;
    await type(offer, (offer.options[1] as HTMLOptionElement).value);
    await priced();
    await press("Cash received: $226.50");
    const [[sale]] = door.ops("sell") as [[CounterSale]];
    expect(sale.delivery).toBe("ship");
    expect(sale.ship).toMatchObject({ ship_name: "Ana Ruiz", address_line1: "12 Fir Lane", zip: "97201", city: "Portland" });
    expect(sale.ship?.offer_id).not.toBeNull();
  });
});

describe("goods handed over in person", () => {
  it("offers Hand over on a paid pickup order, and moves it", async () => {
    const data = ownerData();
    const order = data.orders.find((o) => o["number"] === "NL-1061")!;
    order["pickup"] = true;
    const door = new FakeDoor("owner", { data });
    await mount(door, { view: "order", orderId: order.id });
    await press("Hand over");
    expect(door.ops("moveOrder")).toEqual([["NL-1061", "handed", {}]]);
  });

  it("offers no Hand over on an order sent by parcel", async () => {
    await mount(new FakeDoor("owner"), { view: "order", orderId: 61 });
    expect(button("Hand over")).toBeUndefined();
  });
});
