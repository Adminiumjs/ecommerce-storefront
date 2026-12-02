/**
 * @vitest-environment jsdom
 *
 * GIFT CARDS ON PAPER: a batch made and printed, a sold card activated by
 * its code, the batches with how many are still to sell.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

import type { BatchAsked } from "./door.ts";
import { moneyOf } from "./screens/Cards.tsx";
import { FakeDoor } from "./testing/fakeDoor.ts";
import { $, $$, button, clickEl, main, mount, press, type, unmount } from "./testing/mount.tsx";
import { ownerData } from "./testing/fixture.ts";

afterEach(async () => {
  vi.restoreAllMocks();
  await unmount();
});

const withCards = (readsCodes = true) => {
  const data = ownerData();
  data.cards = {
    batches: [{ id: 4, count: 3, amount: "15.00", active: false, made: 3, unsold: 2, note: "Club party", at: "2026-08-10T16:00:00Z" }],
    cards: [
      { id: 31, batch_id: 4, label: "7KQ2", status: "active", face: "15.00", balance: "15.00", ...(readsCodes ? { code: "GC-AAAA-BBBB-7KQ2" } : {}) },
      { id: 32, batch_id: 4, label: "M3XD", status: "inactive", face: "15.00", balance: "0.00", ...(readsCodes ? { code: "GC-AAAA-BBBB-M3XD" } : {}) },
      { id: 33, batch_id: 4, label: "Q9LP", status: "inactive", face: "15.00", balance: "0.00", ...(readsCodes ? { code: "GC-AAAA-BBBB-Q9LP" } : {}) },
    ],
    readsCodes,
  };
  return data;
};

describe("gift cards on paper", () => {
  it("reads typed money as the API takes it", () => {
    expect([moneyOf("25"), moneyOf("25,5"), moneyOf("7.25"), moneyOf("0"), moneyOf("x"), moneyOf("1,234")]).toEqual(["25.00", "25.50", "7.25", null, null, null]);
  });

  it("is a section of the owner's and the manager's desk only where Offers keeps printed batches", async () => {
    await mount(new FakeDoor("manager", { data: withCards() }));
    expect($$(".dk-nav-link .dk-nav-label").map((n) => n.textContent)).toContain("Gift cards");
    await unmount();
    await mount(new FakeDoor("owner"));
    expect($$(".dk-nav-link .dk-nav-label").map((n) => n.textContent)).not.toContain("Gift cards");
  });

  it("makes a batch to activate one by one, and prints it at once with its one print", async () => {
    const tab = { location: { href: "" }, close: vi.fn() };
    vi.spyOn(window, "open").mockReturnValue(tab as unknown as Window);
    const door = new FakeDoor("owner", { data: withCards() });
    await mount(door, { view: "cards" });
    await type($("#cards-count")!, "20");
    await press("$25.00");
    await press("Make and print 20 cards of $25.00");
    const [[asked]] = door.ops("makeCards") as [[BatchAsked]];
    expect(asked).toEqual({ count: 20, amount: "25.00", active: false, paidBy: null, note: null });
    expect(door.ops("printCards")).toEqual([[{ batchId: 9, once: "print-token" }]]);
    expect(tab.location.href).toBe("/api/v1/documents/print-once/ticket");
    expect(main()).toContain("20 cards of $25.00");
  });

  it("makes a batch active at once, paid in cash", async () => {
    vi.spyOn(window, "open").mockReturnValue(null);
    const door = new FakeDoor("owner", { data: withCards() });
    await mount(door, { view: "cards" });
    await clickEl($$("[role=radio]").find((r) => r.textContent?.includes("All active at once"))!);
    await type($("#cards-count")!, "5");
    await type($("#cards-amount")!, "10,00");
    await press("Make and print 5 cards of $10.00");
    expect(door.ops("makeCards")).toEqual([[{ count: 5, amount: "10.00", active: true, paidBy: "cash", note: null }]]);
    // The browser kept the tab shut: a link opens the copy instead.
    expect($("a[href='/api/v1/documents/print-once/ticket']")).not.toBeNull();
  });

  it("refuses a count Offers would not make", async () => {
    await mount(new FakeDoor("owner", { data: withCards() }), { view: "cards" });
    await type($("#cards-count")!, "201");
    expect(main()).toContain("Between 1 and 200 cards.");
    expect(button("Make and print")?.disabled).toBe(true);
  });

  it("activates a sold card by its code, for cash", async () => {
    const door = new FakeDoor("owner", { data: withCards() });
    await mount(door, { view: "cards" });
    await type($("#card-code")!, "gc-aaaa-bbbb-m3xd");
    await press("Activate");
    expect(door.ops("activateCard")).toEqual([["gc-aaaa-bbbb-m3xd", "cash"]]);
    expect(main()).toContain("Last sold: ••••M3XD, $25.00");
  });

  it("lists the batches with what is left to sell, and prints one card again for someone who reads codes", async () => {
    const tab = { location: { href: "" }, close: vi.fn() };
    vi.spyOn(window, "open").mockReturnValue(tab as unknown as Window);
    const door = new FakeDoor("owner", { data: withCards() });
    await mount(door, { view: "cards" });
    expect(main()).toContain("3 cards of $15.00");
    expect(main()).toContain("2 of 3 to sell");
    await press("Show the cards");
    expect($$("tbody tr").map((r) => r.textContent)).toEqual(["••••7KQ2Active$15.00", "••••M3XDNot sold yet$15.00", "••••Q9LPNot sold yet$15.00"]);
    await press("Print card ••••M3XD again");
    expect(door.ops("printCards")).toEqual([[{ cardId: 32, position: 2 }]]);
  });

  it("offers no print again to someone who does not read the codes", async () => {
    await mount(new FakeDoor("owner", { data: withCards(false) }), { view: "cards" });
    expect(button("Print again")).toBeUndefined();
  });
});
