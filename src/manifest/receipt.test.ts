/**
 * THE RECEIPT'S FIGURES, AND WHO MAY HAVE ONE WHEN.
 *
 * It says the tax that was paid and its rate, whichever way the shop's prices work: until 0.2.48 a shop whose prices
 * include VAT gave receipts that named none. Its rows add up to the total; what a code took off is the rest. And a
 * customer opens one for an order that was paid, never for one still waiting for its money.
 */
import { evaluateFormula } from "@adminiumjs/manifest";
import { describe, expect, it } from "vitest";

import { isPaid } from "../shop/after.ts";
import { DOCUMENTS } from "./documents.ts";
import { PUBLIC_ACCESS } from "./public.ts";
import { ORDER_STATES, TABLES } from "./tables.ts";

const orders = TABLES.find((one) => one.ref === "orders")!;
const mapping = DOCUMENTS.find((one) => one.kind === "receipt")!.mapping as unknown as Record<string, { column: string }>;

/** An order's figures as Adminium works them out, one after another until none changes. */
function worked(row: Record<string, unknown>): Record<string, number> {
  const all: Record<string, unknown> = { discount: null, gifts: null, free_from: null, ship_price: null, tax_rate: null, vat_rate: null, offer_id: 1, pickup: false, ...row };
  const figures = ["net", "shipping", "tax", "vat", "total", "books_net", "books_tax", "books_rate", "receipt_rate", "receipt_ship", "receipt_goods"];
  for (let round = 0; round < figures.length; round += 1) {
    for (const ref of figures) all[ref] = evaluateFormula(orders.columns.find((one) => one.ref === ref)!.rules!["formula"] as never, all, ref.endsWith("_rate") ? 3 : 2);
  }
  return Object.fromEntries(Object.entries(all).filter(([, value]) => value !== null && !Number.isNaN(Number(value))).map(([ref, value]) => [ref, Number(value)]));
}
/** What the paper prints of it: subtotal, delivery, rate, tax, total, and the reduction that is the rest. */
function paper(row: Record<string, unknown>) {
  const all = worked(row);
  const [goods, delivery, rate, tax, total] = ["subtotal", "delivery", "taxRate", "tax", "total"].map((slot) => all[mapping[slot]!.column] ?? 0) as [number, number, number, number, number];
  return { goods, delivery, rate, tax, total, off: Math.round((total - goods - delivery - tax) * 100) / 100 + 0 };
}

describe("the receipt's figures", () => {
  it("name the VAT that prices included, with the goods and the delivery before it", () => {
    expect(paper({ tax_mode: "included", vat_rate: "19", tax_rate: "5", goods: "119.00", ship_price: "5.95" })).toEqual({ goods: 100, delivery: 5, rate: 19, tax: 19.95, total: 124.95, off: 0 });
  });

  it("add up to the total to the cent, whatever the prices are", () => {
    for (const goods of ["0.01", "9.99", "129.00", "33.33", "1234.57"]) for (const ship of ["0.00", "4.90", "6.99"]) for (const rate of ["0", "5.5", "7", "19", "25"]) {
      const row = paper({ tax_mode: "included", vat_rate: rate, goods, ship_price: ship });
      expect([row.off, row.rate], `${goods} + ${ship} at ${rate}`).toEqual([0, Number(rate)]);
    }
  });

  it("print what a code took off as the rest, before tax like the rows above it", () => {
    const row = paper({ tax_mode: "included", vat_rate: "19", goods: "119.00", discount: "11.90", ship_price: "0.00" });
    expect(row).toEqual({ goods: 100, delivery: 0, rate: 19, tax: 17.1, total: 107.1, off: -10 });
  });

  it("stay as they were where the sales tax is added on top", () => {
    expect(paper({ tax_mode: "added", tax_rate: "6.5", vat_rate: "19", goods: "100.00", discount: "10.00", ship_price: "7.00" })).toEqual({ goods: 100, delivery: 7, rate: 6.5, tax: 5.85, total: 102.85, off: -10 });
  });

  it("say what the gift cards sold on the order cost, which carry no tax", () => {
    for (const mode of ["included", "added"]) expect(paper({ tax_mode: mode, vat_rate: "19", goods: null, gifts: "50.00" }), mode).toMatchObject({ goods: 50, rate: 0, tax: 0, total: 50, off: 0 });
  });
});

describe("a customer's receipt", () => {
  it("opens for an order that was paid, on the account and by its link, and for no other", () => {
    const entries = (PUBLIC_ACCESS as { key?: string; table: string; documents?: { kind: string; when: { status: string[] } }[] }[]).filter((one) => one.documents !== undefined);
    expect(entries.map((one) => [one.key ?? "customer", one.table])).toEqual([["customer", "orders"], ["link", "orders"]]);
    const paid = Object.keys(ORDER_STATES).filter((status) => isPaid({ status }));
    for (const one of entries) expect(one.documents).toEqual([{ kind: "receipt", when: { status: paid } }]);
  });
});
