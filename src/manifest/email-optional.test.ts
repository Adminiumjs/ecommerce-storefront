/**
 * A guest's goods may go without an e-mail address where the shop allows it: for every order (Settings) or with a
 * service that says so (owner, 2026-12-01). Adminium holds the order to it: `orders.email` is required while the order's
 * `email_needed` is 1, worked out from the shop's setting and the service when the order is placed. Such an order comes
 * through a door of its own, online only, that takes no e-mail and so finds and makes no customer.
 */
import { describe, expect, it } from "vitest";

import manifest from "../../manifest.json" with { type: "json" };
import { placeRef } from "../shop/door.ts";
import { SHOP_REFS } from "../shop/refs.ts";

type Col = { ref: string; nullable?: boolean; rules?: Record<string, unknown> };
type Entry = { table: string; level?: string; writable?: string[]; requires?: string[]; defaults?: Record<string, unknown>; identity?: unknown; anonymous?: { perValue?: unknown } };

const table = (ref: string) => (manifest.requiredSchema.tables as { ref: string; columns: Col[] }[]).find((t) => t.ref === ref)!;
const column = (t: string, ref: string) => table(t).columns.find((c) => c.ref === ref)!;
const orderDoors = (manifest.publicAccess as Entry[]).filter((e) => e.table === "orders" && e.level === "verified" && e.defaults?.["kind"] !== undefined);

describe("an order without an e-mail address", () => {
  it("is allowed by the shop's setting or by a service, both off to begin with", () => {
    expect(column("settings", "email_optional")).toMatchObject({ type: "bool", default: false });
    expect(column("shipping_services", "email_optional")).toMatchObject({ type: "bool", default: false });
    expect(column("shipping_offers", "email_optional").rules?.["copy"]).toMatchObject({ via: "service_id", from: "email_optional" });
  });

  it("keeps the e-mail required while the order's email_needed is 1, which only goods the shop or the service lets go are not", () => {
    expect(column("orders", "email").nullable).toBe(true);
    expect(column("orders", "email").rules?.["requiredWhen"]).toEqual({ column: "email_needed", in: [1] });
    expect(column("orders", "email_optional_shop").rules?.["default"]).toEqual({ from: { table: "settings", column: "email_optional" } });
    expect(column("orders", "email_optional_service").rules?.["copy"]).toMatchObject({ via: "offer_id", from: "email_optional" });
    // An order taken at the counter never needs one; the buyer was there.
    expect(column("orders", "email_needed").rules?.["formula"]).toEqual({
      if: [{ eq: ["counter", true] }, 0, { if: [{ eq: ["kind", "goods"] }, { if: [{ eq: ["email_optional_shop", true] }, 0, { if: [{ eq: ["email_optional_service", true] }, 0, 1] }] }, 1] }],
    });
  });

  it("comes through two doors of its own, goods paid online, that take no e-mail and find nobody by it", () => {
    const without = orderDoors.filter((e) => !(e.writable ?? []).includes("email"));
    expect(without.map((e) => [e.defaults?.["kind"], e.defaults?.["pay_method"], e.defaults?.["pickup"]])).toEqual([
      ["goods", "online", false],
      ["goods", "online", true],
    ]);
    for (const door of without) {
      expect(door.requires).not.toContain("email");
      expect(door.identity).toBeUndefined();
      expect(door.anonymous?.perValue).toBeUndefined();
    }
    // Every other door still asks for it.
    for (const door of orderDoors.filter((e) => (e.writable ?? []).includes("email"))) expect(door.requires).toContain("email");
  });

  it("is sent by the shop through those doors, and only for goods paid online", () => {
    expect(placeRef(SHOP_REFS as never, "goods", "online", false, true)).toBe(SHOP_REFS.placeGoodsNoEmail);
    expect(placeRef(SHOP_REFS as never, "goods", "online", true, true)).toBe(SHOP_REFS.placePickupNoEmail);
    expect(placeRef(SHOP_REFS as never, "goods", "transfer", true, true)).toBe(SHOP_REFS.placePickupTransfer);
    expect(placeRef(SHOP_REFS as never, "gift", "online", false, true)).toBe(SHOP_REFS.placeGiftOnline);
  });
});
