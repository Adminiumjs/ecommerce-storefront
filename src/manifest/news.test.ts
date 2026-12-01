/**
 * The newsletter ticks: each waits for its e-mailed confirmation in the EU and the EEA (double opt-in), and the
 * footer box's consent log keeps the very words the box shows, in every language.
 */
import { describe, expect, it } from "vitest";

import { pages } from "../i18n/strings/pages.ts";
import { LOCALES } from "./labels.ts";
import { PUBLIC_ACCESS } from "./public.ts";

const ticks = PUBLIC_ACCESS.filter((entry) => "consent" in entry && entry.consent !== undefined);

describe("the newsletter ticks", () => {
  it("are the footer box's and the customer's own, each confirmed by e-mail where the business is in the EU", () => {
    expect(ticks.map((entry) => entry.table).sort()).toEqual(["customers", "news_signups"]);
    for (const entry of ticks) expect((entry.consent as { confirm?: unknown }).confirm).toBe("by-country");
  });

  it("log the box's sentence and the line under it, as the box shows them", () => {
    const box = ticks.find((entry) => entry.table === "news_signups")!;
    const wording = (box.consent as { wording: { version: number; text: Record<string, string> } }).wording;
    expect(wording.version).toBe(2);
    for (const tag of LOCALES) {
      expect(wording.text[tag]).toContain(pages[tag]["pages.news.tick"]);
      expect(wording.text[tag]).toContain(pages[tag]["pages.news.line"]);
    }
  });
});
