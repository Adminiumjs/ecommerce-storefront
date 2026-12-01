/**
 * The newsletter ticks: each waits for its e-mailed confirmation in the EU and the EEA (double opt-in), and the
 * footer box and the customer's own change log one sentence, the shop's own, naming no shop (`NEWS_TICK`, version 2).
 */
import { describe, expect, it } from "vitest";

import { LOCALES } from "./labels.ts";
import { NEWS_TICK } from "./people.ts";
import { PUBLIC_ACCESS } from "./public.ts";

const ticks = PUBLIC_ACCESS.filter((entry) => "consent" in entry && entry.consent !== undefined);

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
