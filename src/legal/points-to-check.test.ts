/** The points to check: whole in every language, about places there are, in the shape Adminium takes. */
import { describe, expect, it } from "vitest";

import { LOCALE_TAGS, type ShippedTag } from "../i18n/locales.ts";
import { buildManifest } from "../manifest/build.ts";
import { POINTS_TO_CHECK } from "./points-to-check.ts";

const { list, repository, country } = POINTS_TO_CHECK;
const TEXTS = ["title", "does", "why", "choice"] as const;
const words = import.meta.glob<Record<string, string>>("../../translations/{customer,staff,shared}/en-US.json", { eager: true, import: "default" });
const wordsOf = (part: string) => Object.entries(words).find(([path]) => path.includes(`/${part}/`))?.[1] ?? {};
const manifest = buildManifest() as unknown as {
  points: unknown;
  legal: { kinds: string[] };
  emailTemplates: { key: string }[];
  requiredSchema: { tables: { ref: string; columns: { ref: string; maxLength?: number }[] }[] };
};
const column = (name: string) => {
  const [table, ref] = name.split(".");
  return manifest.requiredSchema.tables.find((t) => t.ref === table)?.columns.find((c) => c.ref === ref);
};

/** No fright, and no promise: not what it costs to be wrong, nor that somebody checked it or nobody need to. */
const NEVER = /\bpenalt|\bfines?\b|strafe|\bbu(ß|ss)geld|pénalit|\bamende|\bbøde|\bpokut|غرامة|罚款|罰款|(no|without an?) (lawyer|tax advis|accountant)|(keinen|ohne) (Anwalt|Steuerberat)|guarantee that|legally (safe|compliant)|rechtssicher|—/i;

describe("the points to check", () => {
  it("are each named once, with who to ask, and nothing Adminium does not take", () => {
    expect(list.length).toBeGreaterThan(0);
    expect(list.length).toBeLessThanOrEqual(100);
    expect(new Set(list.map((p) => p.key)).size).toBe(list.length);
    for (const p of list) {
      expect(p.key).toMatch(/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/);
      expect(Number.isInteger(p.rev) && p.rev >= 1, p.key).toBe(true);
      expect(["lawyer", "tax"], p.key).toContain(p.ask);
      for (const code of p.countries ?? []) expect(code, p.key).toMatch(/^[A-Z]{2}$/);
      expect(Object.keys(p).filter((k) => !["key", "rev", "ask", "countries", "where", ...TEXTS].includes(k)), p.key).toEqual([]);
    }
  });

  it("are written in the eight languages, within the length Adminium takes, with no fright and no promise", () => {
    for (const p of list) {
      for (const field of TEXTS) {
        expect(Object.keys(p[field]).sort(), `${p.key} ${field}`).toEqual([...LOCALE_TAGS].sort());
        for (const tag of LOCALE_TAGS as readonly ShippedTag[]) {
          const text = p[field][tag];
          const at = `${p.key} ${field} ${tag}`;
          expect(text.trim(), at).toBe(text);
          expect(text.length, at).toBeGreaterThan(0);
          expect(text.length, at).toBeLessThanOrEqual(field === "title" ? 120 : 1000);
          expect(text, at).not.toMatch(NEVER);
          if (tag !== "en-US") expect(text, at).not.toBe(p[field]["en-US"]);
        }
      }
    }
  });

  it("are about a text, words, an e-mail or a setting there is", () => {
    for (const p of list) {
      expect((p.where ?? []).length, p.key).toBeLessThanOrEqual(6);
      for (const where of p.where ?? []) {
        const [kind, name = "", key = ""] = where.split(":");
        if (kind === "legal") expect(manifest.legal.kinds, where).toContain(name);
        else if (kind === "email") expect(manifest.emailTemplates.map((t) => t.key), where).toContain(name);
        else if (kind === "setting") expect(column(name), where).toBeDefined();
        else {
          expect(kind, where).toBe("words");
          expect(Object.keys(wordsOf(name)), where).toContain(key);
        }
      }
    }
  });

  it("are in the manifest, suggested to this shop's repository, for the country it is in", () => {
    expect(manifest.points).toEqual(POINTS_TO_CHECK);
    expect(repository).toBe("https://github.com/Adminiumjs/ecommerce-storefront");
    expect(column(`${country.table}.${country.column}`)).toBeDefined();
  });

  it("quote the shop's own words as they are in each language", () => {
    const all = import.meta.glob<Record<string, string>>("../../translations/staff/*.json", { eager: true, import: "default" });
    const staff = (tag: string) => Object.entries(all).find(([path]) => path.endsWith(`/${tag}.json`))![1];
    const point = (key: string) => list.find((p) => p.key === key)!;
    for (const tag of LOCALE_TAGS as readonly ShippedTag[]) {
      expect(point("counter-cash").does[tag], tag).toContain(staff(tag)["desk.sell.title"]!);
      expect(point("uk-cancelling").does[tag], tag).toContain(staff(tag)["desk.legal.eu"]!);
    }
  });
});
