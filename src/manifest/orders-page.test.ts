/**
 * The Orders list opens on what an order is and what it came to: its number, when, who, its state, its kind and its
 * money. Left to itself, Adminium showed the table's first columns, goods among them and no total, so a gift card
 * order (no goods) read €0.
 */
import { describe, expect, it } from "vitest";

import { pages } from "./pages.ts";

describe("the Orders list", () => {
  it("opens on the number, the date, the name, the e-mail and phone, the state, the kind, the total, what is paid and what is due", () => {
    const orders = (pages() as { ref: string; config: { columns?: string[] } }[]).find((page) => page.ref === "ecommerce-orders");
    expect(orders?.config.columns).toEqual(["number", "placed_at", "name", "email", "phone", "status", "kind", "total", "paid", "due"]);
  });
});
