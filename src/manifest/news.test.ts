/**
 * The newsletter ticks: each waits for its e-mailed confirmation in the EU and the EEA (double opt-in), and the
 * footer box and the customer's own change log one sentence, the shop's own, naming no shop (`NEWS_TICK`, version 2).
 */
import { describe, expect, it } from "vitest";

import { LOCALES } from "./labels.ts";
import { NEWS_TICK } from "./people.ts";
import { NO_REVIEWS, PUBLIC_ACCESS } from "./public.ts";

/** A door as these tests read it. */
type Door = { table: string; methods: readonly string[]; writable?: readonly string[]; consent?: { purpose: string; confirm?: unknown } };
const DOORS = PUBLIC_ACCESS as readonly Door[];

const ticks = DOORS.filter((entry) => entry.consent?.purpose === "newsletter");

/** The checkout's "no" to review requests (plan 91): its own sentence, never confirmed, on every door with an address. */
const noes = DOORS.filter((entry) => entry.consent?.purpose === "surveys");

describe("the newsletter ticks", () => {
  it("are the footer box's and the customer's own, each confirmed by e-mail where the business is in the EU", () => {
    expect(ticks.map((entry) => entry.table).sort()).toEqual(["customers", "news_signups"]);
    for (const entry of ticks) expect((entry.consent as { confirm?: unknown }).confirm).toBe("by-country");
  });

  it("log one sentence in every language, the same for the box and the customer", () => {
    for (const entry of ticks) expect(entry.consent).toBe(NEWS_TICK);
    expect(NEWS_TICK.wording.version).toBe(2);
    for (const tag of LOCALES) expect(NEWS_TICK.wording.text[tag]?.trim()).toBeTruthy();
  });
});

describe("the checkout's review box", () => {
  it("says no to the review requests on every order door that takes an address, and is never confirmed", () => {
    const doors = DOORS.filter((entry) => entry.table === "orders" && entry.methods.includes("POST"));
    const withAddress = doors.filter((entry) => (entry.writable ?? []).includes("email"));
    expect(withAddress.length).toBeGreaterThan(0);
    expect(noes).toEqual(withAddress);
    for (const entry of noes) {
      expect(entry.consent).toBe(NO_REVIEWS);
      expect((entry.consent as { confirm?: unknown }).confirm).toBeUndefined();
      expect(entry.writable).toContain("no_review_request");
    }
    for (const tag of LOCALES) expect(NO_REVIEWS.wording.text[tag]?.trim()).toBeTruthy();
  });
});
