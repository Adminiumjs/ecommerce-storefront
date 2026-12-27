/**
 * @vitest-environment jsdom
 *
 * AN ORDER WITH THE SHOP'S OWN VAN, on the desk: what the card says of every
 * state Deliveries tells, what each person may do about it, and that nothing
 * changes for a shop without Deliveries.
 */
import { afterEach, describe, expect, it } from "vitest";

import { status } from "./facts.ts";
import { FakeDoor } from "./testing/fakeDoor.ts";
import { ownerData, packerData } from "./testing/fixture.ts";
import { $, $$, button, clickEl, main, mount, press, type, unmount } from "./testing/mount.tsx";

afterEach(unmount);

const ON = ["inventory", "offers", "invoices", "forms", "deliveries"];
const OFF = ON.filter((key) => key !== "deliveries");
/** 14:00–16:00 in Portland, on Thursday 20 August. */
const WINDOW = { delivery_day: "2026-08-20", window_from: "2026-08-20T21:00:00.000Z", window_to: "2026-08-20T23:00:00.000Z" };
const HEARD = { van_receipt: 7, address_open: 1 };

type Role = "owner" | "manager" | "packer";
/** The packed order NL-1059 as one the van takes, as Deliveries last told it. */
function door(role: Role, more: Record<string, unknown>, addOns = ON): FakeDoor {
  const data = role === "packer" ? packerData() : ownerData();
  Object.assign(data.orders.find((o) => o["number"] === "NL-1059")!, { by_van: true, van_day: "2026-08-19", ...more });
  return new FakeDoor(role, { data, addOns });
}
const card = () => $("section[aria-labelledby=od-van]")?.textContent ?? "";
const chip = () => $("section[aria-labelledby=od-van] .dk-van-chip")?.textContent;
const refundHere = () => $$("section[aria-labelledby=od-van] button").find((b) => b.textContent === "Refund");
const openOrder = (d: FakeDoor) => mount(d, { view: "order", orderId: 59 });

const line1 = () => $("#address-address_line1")!;

describe("an order with the shop's own van", () => {
  it("packed: the office puts it on a round, and nothing asks for a label, a carrier or a number", async () => {
    await openOrder(door("packer", { ...HEARD, delivery_state: "waiting", delivery_stage: 1 }));
    expect(chip()).toBe("To plan");
    expect(card()).toContain("for Wed 19 Aug");
    expect(card()).toContain("Packed. The office puts it on a round.");
    expect(button("Shipped")).toBeUndefined();
    expect(button("Move back to Paid")).toBeDefined();
    expect(button("Correct the address")).toBeUndefined();
  });

  it("planned and on the van: its day and window, and the way back to Paid", async () => {
    const d = door("packer", { ...HEARD, ...WINDOW, delivery_state: "planned", delivery_stage: 2 });
    await openOrder(d);
    expect(chip()).toBe("On the van");
    expect(card()).toContain("Thu 20 Aug, 14:00–16:00");
    expect(card()).toContain("The order turns to “Shipped” by itself when the driver sets off for this door.");
    await press("Move back to Paid");
    expect(d.calls).toEqual([{ op: "moveOrder", args: ["NL-1059", "paid", {}] }]);
  });

  it("on its way: no way back, and the address is the office's to change by telephone", async () => {
    await openOrder(door("owner", { ...HEARD, ...WINDOW, status: "shipped", address_open: 0, delivery_state: "on_way", delivery_stage: 3 }));
    expect(chip()).toBe("On its way");
    expect(card()).toContain("The order says “Shipped” now. It cannot be called back any more.");
    expect(card()).toContain("The address cannot be changed now.");
    expect(button("Move back to Paid")).toBeUndefined();
    expect(button("Correct the address")).toBeUndefined();
    expect(main()).not.toContain("Arrives");
  });

  it("being checked is neither delivered nor not delivered", async () => {
    await openOrder(door("owner", { ...HEARD, status: "shipped", address_open: 0, delivery_state: "in_doubt", delivery_stage: 3 }));
    expect(chip()).toBe("Being checked");
    expect(card()).toContain("neither delivered nor not delivered");
    expect(card()).not.toContain("You decide");
  });

  it("delivered: with a neighbour, and whom to ask for the name", async () => {
    await openOrder(door("packer", { ...HEARD, ...WINDOW, status: "shipped", delivery_state: "delivered", delivery_stage: 4, delivered_at: "2026-08-20T22:20:00.000Z", delivery_note: "neighbour", delivery_how: 2 }));
    expect(chip()).toBe("Delivered");
    expect(card()).toContain("Handed to a neighbour, 15:20");
    expect(card()).toContain("Which neighbour? The office has the name.");
  });

  it("not delivered, with a new day: nothing to do", async () => {
    const d = door("owner", { ...HEARD, status: "shipped", delivery_state: "failed", delivery_stage: 5, delivered_at: "2026-08-20T22:20:00.000Z", delivery_note: "nobody_there", delivery_how: 5, again_on: "2026-08-21" });
    await openOrder(d);
    expect(card()).toContain("Nobody there, 15:20");
    expect(card()).toContain("The van comes again on Fri 21 Aug");
    expect(card()).toContain("Nothing to do here.");
    expect(refundHere()).toBeUndefined();
    await unmount();
    await mount(d);
    expect($("[data-tile=undelivered]")).toBeNull();
  });

  it("not delivered and no new day: the shop decides, and money is for the owner", async () => {
    const failed = { ...HEARD, status: "shipped", delivery_state: "failed", delivery_stage: 5, delivered_at: "2026-08-20T22:20:00.000Z", delivery_note: "refused", again_on: null };
    const d = door("owner", failed);
    await openOrder(d);
    expect(card()).toContain("Refused at the door, 15:20");
    expect(card()).toContain("You decide:");
    await clickEl(refundHere()!);
    expect($("[role=dialog], [role=alertdialog]")).not.toBeNull();
    // Nothing moved by itself: the order and its money are as they were.
    expect(d.calls).toEqual([]);
    await unmount();
    await openOrder(door("packer", failed));
    expect(button("Refund")).toBeUndefined();
    expect(card()).toContain("Money back is for the owner.");
    await unmount();
    await mount(door("packer", failed));
    expect($("[data-tile=undelivered] .dk-tile-num")?.textContent).toBe("1");
  });

  it("handed over in part: how many of how many, and the shop decides about the rest", async () => {
    const part = { ...HEARD, status: "shipped", delivery_state: "delivered", delivery_stage: 4, delivered_at: "2026-08-20T22:20:00.000Z", delivery_note: "3/6", delivery_how: 6 };
    const d = door("owner", part);
    await openOrder(d);
    expect(chip()).toBe("Delivered in part");
    expect(card()).toContain("3 of 6 handed over, 15:20");
    expect(card()).toContain("The rest comes back to the shop with the van.");
    expect(refundHere()).toBeDefined();
    await unmount();
    await mount(d);
    expect($("[data-tile=undelivered] .dk-tile-num")?.textContent).toBe("1");
    await unmount();
    // Money went back for it, or a month went by: it is no longer named.
    await mount(door("owner", { ...part, refunded: "10.00" }));
    expect($("[data-tile=undelivered]")).toBeNull();
    await unmount();
    await mount(door("owner", { ...part, delivered_at: "2026-06-20T22:20:00.000Z" }));
    expect($("[data-tile=undelivered]")).toBeNull();
  });

  it("Deliveries switched off: the address of an order it never had can be put right, that of one with a stop cannot", async () => {
    const d = door("owner", { address_open: 1 }, OFF);
    await openOrder(d);
    await press("Correct the address");
    await type(line1(), "12 Fir Lane");
    await press("Save the address");
    expect(d.calls).toEqual([{ op: "saveOrder", args: ["NL-1059", { address_line1: "12 Fir Lane" }] }]);
    await unmount();
    await openOrder(door("owner", { ...HEARD, ...WINDOW, delivery_state: "planned", delivery_stage: 1 }, OFF));
    expect(card()).toContain("The address can be corrected when Deliveries is back.");
    expect(button("Correct the address")).toBeUndefined();
  });

  it("a reason of the shop's own stands in quotes, as it was written", async () => {
    await openOrder(door("owner", { ...HEARD, status: "shipped", delivery_state: "failed", delivery_stage: 5, delivery_note: "Schranke zu", delivery_how: null }));
    expect($(".dk-van-big")?.textContent).toBe("“Schranke zu”");
  });

  it("taken back while the van is out: it may still be handed over, and then the order can say so", async () => {
    await openOrder(door("owner", { ...HEARD, status: "paid", delivery_state: "planned", delivery_stage: 0 }));
    expect(chip()).toBe("Taken back");
    expect(card()).toContain("Until then it may still be handed over.");
    expect(button("Hand over")).toBeUndefined();
    await unmount();
    const d = door("owner", { ...HEARD, status: "paid", delivery_state: "delivered", delivery_stage: 4, delivery_note: "door", delivery_how: 1, in_person: 1 });
    await openOrder(d);
    expect(card()).toContain("It was handed over before it could be called back.");
    expect(button("Packed")).toBeUndefined();
    await press("Hand over");
    expect(d.calls).toEqual([{ op: "moveOrder", args: ["NL-1059", "handed", {}] }]);
  });

  it("the owner and the manager correct the address: only what changed is written", async () => {
    for (const role of ["owner", "manager"] as const) {
      const d = door(role, { ...HEARD, ...WINDOW, delivery_state: "planned", delivery_stage: 1 });
      await openOrder(d);
      await press("Correct the address");
      await type(line1(), "");
      await press("Save the address");
      expect(d.calls).toEqual([]);
      expect($("#address-address_line1-err")?.textContent).toBe("This is needed.");
      await type(line1(), "12 Fir Lane");
      await press("Save the address");
      expect(d.calls).toEqual([{ op: "saveOrder", args: ["NL-1059", { address_line1: "12 Fir Lane" }] }]);
      await unmount();
    }
  });

  describe("a person who had their details removed", () => {
    /** Their order, packed on 16 August; they had their details removed at `at`. */
    const gone = (at: string, more: Record<string, unknown> = {}, deliveries?: string): FakeDoor => {
      const d = door("owner", { ...HEARD, status: "shipped", delivery_state: "delivered", delivery_stage: 4, delivery_note: "door", delivery_how: 1, customer_id: 1, packed_at: "2026-08-16T10:00:00.000Z", ...more });
      d.data.customers[0]!["forgotten_at"] = at;
      if (deliveries !== undefined) d.addOnVersions = { deliveries };
      return d;
    };
    const says = async (d: FakeDoor): Promise<[card: boolean, today: boolean]> => {
      await openOrder(d);
      const on = card().includes("“Remove this person’s details”");
      await unmount();
      await mount(d);
      const today = main().includes("Deliveries still has the name and address");
      await unmount();
      return [on, today];
    };

    it("their removal reaches Deliveries, so nobody is asked to do it by hand", async () => {
      for (const version of [undefined, "1.0.59", "1.0.60", "1.1.0", "2.0.0"]) expect(await says(gone("2026-08-17T10:00:00.000Z", {}, version)), version).toEqual([false, false]);
    });

    it("the owner is still told where the Deliveries here is an older one, the order was packed after the removal, or the shop could not pass it on then", async () => {
      for (const version of ["1.0.58", "1.0.9", "0.9.99"]) expect(await says(gone("2026-08-17T10:00:00.000Z", {}, version)), version).toEqual([true, true]);
      expect(await says(gone("2026-08-15T10:00:00.000Z", {}, "1.0.59"))).toEqual([true, true]);
      for (const [mark, told] of [[true, true], [1, true], [false, false], [0, false]] as const) {
        const d = gone("2026-08-17T10:00:00.000Z", {}, "1.0.59");
        d.data.customers[0]!["in_deliveries"] = mark;
        expect(await says(d), String(mark)).toEqual([told, told]);
      }
    });

    it("a stop still to drive names nobody: the owner is told where the address is, and cannot write it back onto the stop", async () => {
      const planned = { ...WINDOW, status: "packed", delivery_state: "planned", delivery_stage: 1, delivery_note: null, delivery_how: null };
      await openOrder(gone("2026-08-17T10:00:00.000Z", planned, "1.0.59"));
      expect(card()).toContain("names nobody any more");
      expect(button("Correct the address")).toBeUndefined();
      await unmount();
      await openOrder(gone("2026-08-15T10:00:00.000Z", planned, "1.0.59"));
      expect(card()).not.toContain("names nobody any more");
      expect(button("Correct the address")).toBeDefined();
    });
  });

  it("the packing screen lists what goes with the van apart from the parcels", async () => {
    const d = door("packer", { ...HEARD, ...WINDOW, delivery_state: "planned", delivery_stage: 1 });
    Object.assign(d.data.orders.find((o) => o["number"] === "NL-1065")!, { by_van: true });
    await mount(d, { view: "packing" });
    const van = $("section[aria-labelledby=pk-van-h]")!;
    expect(van.textContent).toContain("NL-1059");
    expect(van.textContent).toContain("Planned");
    expect(van.textContent).toContain("No label to print, no number to type.");
    expect($("section[aria-labelledby=pk-packed-h]")!.textContent).toContain("Nothing");
    expect(button("Mark shipped")).toBeUndefined();
    expect($$(".dk-pack-order").find((r) => r.textContent?.includes("NL-1065"))?.textContent).toContain("Own van");
  });

  it("switched off: the last that was heard, and the order may go like any other", async () => {
    const heard = { ...HEARD, ...WINDOW, delivery_state: "planned", delivery_stage: 1 };
    await openOrder(door("packer", heard, ["inventory"]));
    expect(card()).toContain("Deliveries cannot be reached.");
    expect(card()).toContain("Thu 20 Aug, 14:00–16:00");
    expect(button("Shipped")).toBeDefined();
    await unmount();
    await mount(door("packer", heard, ["inventory"]), { view: "packing" });
    expect($("section[aria-labelledby=pk-van-h]")).toBeNull();
    expect($("section[aria-labelledby=pk-packed-h]")!.textContent).toContain("NL-1059");
  });

  it("a shop without it sees none of this", async () => {
    const plain = new FakeDoor("owner", { addOns: ["inventory"] });
    for (const order of plain.data.orders) {
      await mount(plain, { view: "order", orderId: order.id });
      expect($("section[aria-labelledby=od-van]"), `${String(order["number"])} ${status(order)}`).toBeNull();
      await unmount();
    }
  });
});
