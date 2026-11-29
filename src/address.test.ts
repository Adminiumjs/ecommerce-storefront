import { describe, expect, it } from "vitest";

import { countryCode, countryName, hasStates, postcodeDigits, postcodeExample, postcodeOk, tidyPostcode, townLine } from "./address.ts";

describe("postcode rules per country", () => {
  const cases: [string, string[], string[]][] = [
    ["US", ["97209", "97209-1234"], ["9720", "972091", "97209-12", "ABCDE"]],
    ["DE", ["10115", "01067"], ["1011", "101155", "1011A"]],
    ["AT", ["1010"], ["10100", "101"]],
    ["CH", ["8001"], ["80011"]],
    ["DK", ["1050"], ["105"]],
    ["FR", ["75001"], ["7500"]],
    ["CZ", ["110 00", "11000"], ["1100", "110 0"]],
    ["GB", ["SW1A 1AA", "sw1a1aa", "M1 1AE", "EC1A 1BB"], ["SW1A", "12345"]],
    ["NL", ["1012 AB", "1012ab"], ["1012", "AB 1012", "10123 AB"]],
    ["PL", ["00-001"], ["00001"]],
  ];
  for (const [country, good, bad] of cases) {
    it(`${country} takes ${good.join(", ")} and refuses ${bad.join(", ")}`, () => {
      for (const p of good) expect(postcodeOk(country, p), p).toBe(true);
      for (const p of bad) expect(postcodeOk(country, p), p).toBe(false);
    });
  }

  it("takes any short code for a country with no rule, and refuses nothing typed or too long", () => {
    expect(postcodeOk("NZ", "6011")).toBe(true);
    expect(postcodeOk("JP", "100-0001")).toBe(true);
    expect(postcodeOk("NZ", "")).toBe(false);
    expect(postcodeOk("NZ", "1")).toBe(false);
    expect(postcodeOk("NZ", "12345678901")).toBe(false);
    expect(postcodeOk("NZ", "60#11")).toBe(false);
  });

  it("keeps the postcode the way the country writes it", () => {
    expect(tidyPostcode("CZ", "11000")).toBe("110 00");
    expect(tidyPostcode("NL", " 1012ab ")).toBe("1012 AB");
    expect(tidyPostcode("GB", "sw1a1aa")).toBe("SW1A 1AA");
    expect(tidyPostcode("DE", " 10115 ")).toBe("10115");
    expect(tidyPostcode("US", "97209")).toBe("97209");
  });

  it("gives an example and the keyboard", () => {
    expect(postcodeExample("CZ")).toBe("110 00");
    expect(postcodeExample("NZ")).toBe("");
    expect(postcodeDigits("DE")).toBe(true);
    expect(postcodeDigits("GB")).toBe(false);
  });
});

describe("countries", () => {
  it("reads a two-letter code", () => {
    expect(countryCode(" de ")).toBe("DE");
    expect(countryCode("DEU")).toBe("");
    expect(countryCode(null)).toBe("");
  });

  it("says which countries have states", () => {
    expect(hasStates("US")).toBe(true);
    expect(hasStates("DE")).toBe(false);
  });

  it("names a country in the reader's language", () => {
    expect(countryName("DE", "de-DE")).toBe("Deutschland");
    expect(countryName("US", "en-US")).toBe("United States");
  });

  it("writes the town line the country's way", () => {
    expect(townLine("US", { city: "Portland", state: "OR", postcode: "97209" })).toBe("Portland, OR 97209");
    expect(townLine("DE", { city: "Berlin", state: "DE", postcode: "10115" })).toBe("10115 Berlin");
    expect(townLine("GB", { city: "London", state: "GB", postcode: "SW1A 1AA" })).toBe("London SW1A 1AA");
    expect(townLine("CZ", { city: "Praha", state: null, postcode: "110 00" })).toBe("110 00 Praha");
  });
});
