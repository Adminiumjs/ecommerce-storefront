import { describe, expect, it } from "vitest";

import { bicOk, compactIban, groupedIban, ibanOk } from "./iban.ts";

describe("IBAN", () => {
  it("takes IBANs whose check digits hold", () => {
    // The published examples of each country's form.
    for (const iban of ["DE89 3704 0044 0532 0130 00", "AT61 1904 3002 3457 3201", "GB29 NWBK 6016 1331 9268 19", "NL91 ABNA 0417 1643 00", "FR14 2004 1010 0505 0001 3M02 606", "CH93 0076 2011 6238 5295 7", "DK50 0040 0440 1162 43", "CZ65 0800 0000 1920 0014 5399"]) {
      expect(ibanOk(iban), iban).toBe(true);
    }
  });

  it("refuses a slip: a digit changed, two swapped, the wrong length, not an IBAN", () => {
    expect(ibanOk("DE89 3704 0044 0532 0130 01")).toBe(false);
    expect(ibanOk("DE89 3704 0044 0532 0103 00")).toBe(false);
    expect(ibanOk("DE89 3704 0044 0532 0130 0")).toBe(false);
    expect(ibanOk("")).toBe(false);
    expect(ibanOk("123456789")).toBe(false);
  });

  it("is kept compact and printed in fours", () => {
    expect(compactIban("de89 3704-0044 0532 0130 00")).toBe("DE89370400440532013000");
    expect(groupedIban("DE89370400440532013000")).toBe("DE89 3704 0044 0532 0130 00");
  });
});

describe("BIC", () => {
  it("takes 8 or 11 characters of the right shape", () => {
    expect(bicOk("COBADEFFXXX")).toBe(true);
    expect(bicOk("DEUTDEFF")).toBe(true);
    expect(bicOk("deut de ff")).toBe(true);
  });

  it("refuses anything else", () => {
    expect(bicOk("COBADEFFXX")).toBe(false);
    expect(bicOk("1OBADEFF")).toBe(false);
    expect(bicOk("")).toBe(false);
  });
});
