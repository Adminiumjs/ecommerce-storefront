/**
 * A delivery address's country: whether it has states, what its postcode
 * looks like, and how its town line is written. Shared by the shop's
 * checkout, its order page and the desk.
 *
 * The country is an ISO 3166-1 alpha-2 code ("DE"). A shop ships to the
 * countries its regions name (`regions.country`, empty for the shop's own
 * country, `settings.home_country`); a country is asked for a state only when
 * it has states (`STATES`) or when the shop lists more than one region in it.
 *
 * The postcode rules are product research, not legal advice, and not a
 * postal database: they refuse a typing slip (a ZIP with four digits, a
 * German postcode with six), never prove that an address exists. A country
 * without a rule here takes any 2 to 10 letters, digits, spaces and dashes.
 */

/** Countries whose addresses carry a state, province or territory. */
const STATES = new Set(["US", "CA", "AU", "BR", "MX", "IN"]);

interface Rule {
  /** What the postcode must match, once tidied (`tidyPostcode`). */
  pattern: RegExp;
  /** An example in the country's own form, said when one is refused. */
  example: string;
  /** Only digits: a phone keyboard shows numbers. */
  digits: boolean;
}

const digits = (n: number, example: string): Rule => ({ pattern: new RegExp(`^\\d{${String(n)}}$`), example, digits: true });
const split = (example: string): Rule => ({ pattern: /^\d{3} \d{2}$/, example, digits: true });

/** Each country's postcode as it is written there (product research). */
const RULES: Record<string, Rule> = {
  US: { pattern: /^\d{5}(-\d{4})?$/, example: "97209", digits: false },
  DE: digits(5, "10115"),
  FR: digits(5, "75001"),
  IT: digits(5, "00184"),
  ES: digits(5, "28013"),
  FI: digits(5, "00100"),
  EE: digits(5, "10111"),
  HR: digits(5, "10000"),
  AT: digits(4, "1010"),
  CH: digits(4, "8001"),
  DK: digits(4, "1050"),
  BE: digits(4, "1000"),
  LU: digits(4, "1009"),
  NO: digits(4, "0150"),
  HU: digits(4, "1051"),
  SI: digits(4, "1000"),
  AU: digits(4, "2000"),
  CZ: split("110 00"),
  SK: split("811 01"),
  SE: split("111 22"),
  GR: split("105 57"),
  PL: { pattern: /^\d{2}-\d{3}$/, example: "00-001", digits: false },
  PT: { pattern: /^\d{4}-\d{3}$/, example: "1100-148", digits: false },
  NL: { pattern: /^\d{4} [A-Z]{2}$/, example: "1012 AB", digits: false },
  GB: { pattern: /^[A-Z]{1,2}\d[A-Z\d]? \d[A-Z]{2}$/, example: "SW1A 1AA", digits: false },
  IE: { pattern: /^[A-Z]\d[\dW] [\dA-Z]{4}$/, example: "D02 X285", digits: false },
  CA: { pattern: /^[A-Z]\d[A-Z] \d[A-Z]\d$/, example: "K1A 0B1", digits: false },
};

/** Any other country: letters, digits, spaces and dashes, 2 to 10 of them (the column holds 10). */
const ANY: Rule = { pattern: /^[A-Z0-9][A-Z0-9 -]{0,8}[A-Z0-9]$/, example: "", digits: false };

/** A two-letter code as the shop keeps it ("de" → "DE"), or "" when it is not one. */
export function countryCode(value: unknown): string {
  const code = typeof value === "string" ? value.trim().toUpperCase() : "";
  return /^[A-Z]{2}$/.test(code) ? code : "";
}

/** Whether a country's addresses carry a state. */
export function hasStates(country: string): boolean {
  return STATES.has(country);
}

/** The postcode as it is kept: trimmed, upper case, single spaces, and the space where the country writes one. */
export function tidyPostcode(country: string, value: string): string {
  const text = value.trim().toUpperCase().replace(/\s+/g, " ");
  const bare = text.replace(/ /g, "");
  switch (country) {
    case "CZ":
    case "SK":
    case "SE":
    case "GR":
      return /^\d{5}$/.test(bare) ? `${bare.slice(0, 3)} ${bare.slice(3)}` : text;
    case "NL":
      return /^\d{4}[A-Z]{2}$/.test(bare) ? `${bare.slice(0, 4)} ${bare.slice(4)}` : text;
    case "GB":
    case "IE":
    case "CA":
      return bare.length >= 5 && bare.length <= 7 ? `${bare.slice(0, -3)} ${bare.slice(-3)}` : text;
    default:
      return text;
  }
}

/** Whether a postcode fits its country, once tidied. */
export function postcodeOk(country: string, value: string): boolean {
  return (RULES[country] ?? ANY).pattern.test(tidyPostcode(country, value));
}

/** An example postcode for the country's refusal ("10115"); "" for a country with no rule here. */
export function postcodeExample(country: string): string {
  return RULES[country]?.example ?? "";
}

/** Whether the country's postcodes are digits alone (a numeric keyboard on a phone). */
export function postcodeDigits(country: string): boolean {
  return RULES[country]?.digits ?? false;
}

/** The country's name in the reader's language ("Deutschland"); the code itself where the browser has none. */
export function countryName(country: string, locale: string): string {
  try {
    return new Intl.DisplayNames([locale], { type: "region" }).of(country) ?? country;
  } catch {
    return country;
  }
}

/** Countries written "town, ST 12345"; the others put the postcode first ("10115 Berlin"), Britain and Ireland after the town. */
const TOWN_FIRST = new Set(["US", "CA", "AU", "GB", "IE"]);

/**
 * An address's town line: "Portland, OR 97209" in the US, "10115 Berlin" in
 * Germany, "London SW1A 1AA" in Britain. The state is left out where the
 * country has none (a region that is the whole country names no state).
 */
export function townLine(country: string, parts: { city: string | null; state: string | null; postcode: string | null }): string {
  const city = (parts.city ?? "").trim();
  const postcode = (parts.postcode ?? "").trim();
  const state = hasStates(country) ? (parts.state ?? "").trim() : "";
  if (TOWN_FIRST.has(country)) {
    const tail = [state, postcode].filter((x) => x !== "").join(" ");
    return state === "" ? [city, postcode].filter((x) => x !== "").join(" ") : [city, tail].filter((x) => x !== "").join(", ");
  }
  return [postcode, city].filter((x) => x !== "").join(" ");
}
