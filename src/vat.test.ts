import { describe, expect, it } from "vitest";

import { taxModeOf, vatInside } from "./vat.ts";

describe("the VAT inside a price that includes it", () => {
  it("is exact where the rate divides", () => {
    expect(vatInside(11_900, "19")).toBe(1_900);
    expect(vatInside(12_000, "20")).toBe(2_000);
    expect(vatInside(10_700, 7)).toBe(700);
  });

  it("rounds once to the cent", () => {
    // 10.00 × 19 / 119 = 1.5966… → 1.60
    expect(vatInside(1_000, "19")).toBe(160);
    // 0.01 × 19 / 119 = 0.0016… → 0.00
    expect(vatInside(1, "19")).toBe(0);
    // 0.07 × 19 / 119 = 0.0111… → 0.01
    expect(vatInside(7, "19")).toBe(1);
    // 2.10 × 2.5 / 102.5 = 0.0512… → 0.05
    expect(vatInside(210, "2.5")).toBe(5);
  });

  it("rounds a half cent away from zero", () => {
    // At 20 % the VAT inside is a sixth: 0.03 holds 0.005 → 0.01, 0.09 holds 0.015 → 0.02.
    expect(vatInside(3, "20")).toBe(1);
    expect(vatInside(9, "20")).toBe(2);
    expect(vatInside(-9, "20")).toBe(-2);
  });

  it("reads three places of a rate and no more", () => {
    // 100.00 × 7.7 / 107.7 = 7.1495… → 7.15
    expect(vatInside(10_000, "7.7")).toBe(715);
    expect(vatInside(10_000, "7.700")).toBe(715);
    expect(vatInside(10_000, "8.125")).toBe(751);
  });

  it("is nothing at no rate, or a rate that is not one", () => {
    expect(vatInside(11_900, "0")).toBe(0);
    expect(vatInside(11_900, "")).toBe(0);
    expect(vatInside(11_900, "abc")).toBe(0);
  });

  it("adds up with the goods and shipping it is inside of", () => {
    // 189.00 of goods and 6.95 of shipping at 19 %: 195.95 × 19 / 119 = 31.2857… → 31.29
    expect(vatInside(18_900 + 695, "19")).toBe(3_129);
  });
});

describe("the tax mode", () => {
  it("is included only when the shop says so", () => {
    expect(taxModeOf("included")).toBe("included");
    expect(taxModeOf("added")).toBe("added");
    expect(taxModeOf(null)).toBe("added");
    expect(taxModeOf(undefined)).toBe("added");
  });
});
