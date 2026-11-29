/**
 * How the shop's tax works, and the VAT inside a price that includes it.
 *
 *   added     (every shop before this) the prices are before tax; the state
 *             an order ships to adds its sales tax on the goods after
 *             reductions, never on shipping (`orders.tax`).
 *   included  the prices already include VAT at the rate the shop sets
 *             (`settings.vat_rate`); nothing is added, and the VAT inside
 *             the goods after reductions and the shipping is shown
 *             ("incl. VAT 19 %: 3.19", `orders.vat`). Gift cards sold carry
 *             none: their VAT falls when a card is spent. (Product research,
 *             not legal advice.)
 *
 * Adminium works the figure out (`src/manifest/tables.ts`, `orders.vat`); the
 * shop shows Adminium's. This is the same arithmetic in whole cents, for the
 * demo's own Adminium and the tests: exact, rounded once, half away from
 * zero, as Adminium's formulas round.
 */

export type TaxMode = "added" | "included";

/** A stored mode, read: anything but "included" is today's sales tax on top (an order from before has none). */
export function taxModeOf(value: unknown): TaxMode {
  return value === "included" ? "included" : "added";
}

/** A rate as thousandths of a percent ("19" → 19000, "6.5" → 6500), or null when it is not a rate. */
function milli(rate: string | number): bigint | null {
  const text = String(rate).trim();
  const match = /^(\d+)(?:\.(\d{1,3})\d*)?$/.exec(text);
  if (match === null) return null;
  return BigInt(match[1]!) * 1000n + BigInt((match[2] ?? "").padEnd(3, "0"));
}

/**
 * The VAT inside an amount that includes it, in cents: gross × rate ÷ (100 + rate),
 * rounded once, half away from zero. 119.00 at 19 % holds 19.00; 10.00 at 19 % holds 1.60.
 */
export function vatInside(grossCents: number, rate: string | number): number {
  const r = milli(rate);
  if (r === null || r === 0n || !Number.isInteger(grossCents)) return 0;
  const negative = grossCents < 0;
  const num = BigInt(Math.abs(grossCents)) * r;
  const den = 100_000n + r;
  const out = (2n * num + den) / (2n * den);
  return Number(negative ? -out : out);
}
