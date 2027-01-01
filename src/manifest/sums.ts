/**
 * The figures of a sale, as a bookkeeper asks for them: goods before tax, the
 * tax beside them at the order's own rate, delivery untaxed, and the state a
 * sales tax is owed in.
 *
 * Where prices include VAT the delivery holds its part of it, so both stand in
 * one figure, and no state is named.
 *
 * Every figure is worked out by Adminium, with empty read as nothing, and an
 * update works them out for the orders already there.
 */
import { l } from "./labels.ts";
import type { Column } from "./tables.ts";

const c0 = (ref: string) => ({ coalesce: [ref, 0] });
const INCLUDED = { eq: ["tax_mode", "included"] };
const byMode = (included: unknown, added: unknown) => ({ if: [INCLUDED, included, added] });
/** A price with VAT in it, without: at the rate the order was placed with. */
const withoutVat = (gross: unknown) => ({ round: [{ div: [{ mul: [gross, 100] }, { add: [100, c0("vat_rate")] }] }, 2] });
const sum = (ref: string, label: string, formula: unknown): Column => ({ ref, type: "decimal", scale: "currency", nullable: true, hidden: true, label: l(label), rules: { personal: false, formula } });

export const BOOKS_COLUMNS: Column[] = [
  sum("books_net", "Sales before tax", byMode({ sub: [{ add: [c0("net"), c0("shipping")] }, c0("vat")] }, c0("net"))),
  sum("books_tax", "Tax of the sale", byMode(c0("vat"), c0("tax"))),
  sum("books_ship", "Delivery, untaxed", byMode(0, c0("shipping"))),
  { ref: "books_rate", type: "decimal", scale: 3, nullable: true, hidden: true, label: l("Tax rate of the sale (%)"), rules: { personal: false, formula: byMode(c0("vat_rate"), c0("tax_rate")) } },
  // Always empty: a formula has no empty text of its own, and a text joined of nothing is one.
  { ref: "books_nowhere", type: "int", nullable: true, hidden: true, label: l("No place"), rules: { personal: false, formula: { div: [0, 0] } } },
  { ref: "books_place", type: "text", maxLength: 2, nullable: true, hidden: true, label: l("State the tax is owed in"), rules: { personal: false, formula: byMode({ join: ["books_nowhere", "books_nowhere"] }, "state_code") } },
];

/**
 * The receipt's rows above its tax, which add up with the tax to the total: where prices include VAT, the goods and the
 * delivery without it, so that the receipt can say the VAT that was paid and its rate. A reduction is the rest, and the
 * receipt prints it as one.
 */
export const RECEIPT_COLUMNS: Column[] = [
  // No rate where nothing taxed is on the order: gift cards alone carry no tax, and a receipt never says "19 %" of them.
  { ref: "receipt_rate", type: "decimal", scale: 3, nullable: true, hidden: true, label: l("Tax rate on the receipt (%)"), rules: { personal: false, formula: { if: [{ gt: [{ add: [c0("net"), c0("shipping")] }, 0] }, "books_rate", 0] } } },
  sum("receipt_ship", "Delivery before tax", byMode(withoutVat(c0("shipping")), c0("shipping"))),
  sum(
    "receipt_goods",
    "Goods before tax",
    byMode(
      { if: [{ gt: [c0("discount"), 0] }, { add: [withoutVat(c0("goods")), c0("gifts")] }, { sub: ["total", { add: [c0("vat"), "receipt_ship"] }] }] },
      { add: [c0("goods"), c0("gifts")] },
    ),
  ),
];
