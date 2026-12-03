/**
 * THE LEGAL TEXTS ADMINIUM KEEPS, AS THE SHOP READS THEM (0.3.86): the config's `legal` entry, the public read's
 * answer, Adminium's texts in place of the settings' own only while a version is published (the settings texts are
 * the fallback), and the version an order sends only where the install takes one.
 */
import { describe, expect, it } from "vitest";

import { legalAnswerOf, servedLegalOf, versionToSend, withLegal } from "./legal-texts.ts";
import type { ShopBase } from "./port.ts";

const base = (): ShopBase =>
  ({ settings: { legalNotice: "Ours, from Settings", privacy: "Privacy, from Settings", terms: "Terms, from Settings", withdrawalInfo: null } as ShopBase["settings"], categories: [], regions: [], zones: [], services: [], offers: [], closures: [], giftAmounts: [], sizeGuides: [], facets: [] }) as ShopBase;

describe("the config's legal entry", () => {
  it("is read only with an install and where a create sends the version", () => {
    expect(servedLegalOf({ scope: "i-1", version: 4, legalVersion: { orders: "legal_version" } })).toEqual({ scope: "i-1", legalVersion: { orders: "legal_version" } });
    expect(servedLegalOf({ scope: "i-1", version: 4 })).toBeNull();
    expect(servedLegalOf({ version: 4, legalVersion: { orders: "legal_version" } })).toBeNull();
    expect(servedLegalOf({ scope: "i-1", legalVersion: { orders: "Robert'); DROP" } })).toBeNull();
    expect(servedLegalOf(null)).toBeNull();
  });
});

describe("the public read", () => {
  it("takes the version, the texts by kind and the business", () => {
    const answer = legalAnswerOf({ data: { version: 2, publishedAt: "x", texts: { terms: { body: "T2", source: "own" }, privacy: { body: "  ", source: "own" }, other: { body: "no" } }, identity: { name: "Shop GmbH", address: "Street 1\n10000 Town", email: "a@b.example" } } });
    expect(answer).toEqual({ version: 2, texts: { terms: "T2" }, identity: { name: "Shop GmbH", address: "Street 1\n10000 Town", email: "a@b.example", phone: null } });
    expect(legalAnswerOf({ data: { version: null, texts: {}, identity: null } })).toEqual({ version: null, texts: {}, identity: null });
    expect(legalAnswerOf("<html>")).toBeNull();
  });
});

describe("which texts the shop shows", () => {
  it("shows Adminium's published version in place of the settings texts, a kind it has not written as empty", () => {
    const shown = withLegal(base(), { version: 2, texts: { terms: "T2", legal_notice: "N2" }, identity: { name: "Shop GmbH", address: null, email: null, phone: null } });
    expect([shown.settings.terms, shown.settings.legalNotice, shown.settings.privacy, shown.settings.withdrawalInfo]).toEqual(["T2", "N2", null, null]);
    expect(shown.legal).toEqual({ version: 2, identity: { name: "Shop GmbH", address: null, email: null, phone: null } });
  });

  it("keeps its own settings texts while Adminium has nothing published, or no answer", () => {
    for (const answer of [{ version: null, texts: {}, identity: null }, null]) {
      const shown = withLegal(base(), answer);
      expect([shown.settings.terms, shown.settings.legalNotice]).toEqual(["Terms, from Settings", "Ours, from Settings"]);
      expect(shown.legal?.version).toBeNull();
    }
  });
});

describe("the version an order sends", () => {
  it("only where the install takes one, and only a version that was shown", () => {
    expect(versionToSend(3, { scope: "i", legalVersion: { orders: "legal_version" } }, "ref", null)).toEqual({ column: "legal_version", value: "3" });
    expect(versionToSend(3, null, "ref", { ref: "legal_version" })).toEqual({ column: "legal_version", value: "3" });
    expect(versionToSend(3, null, "ref", null)).toBeNull();
    expect(versionToSend(3, null, "ref", { other: "legal_version" })).toBeNull();
    expect(versionToSend(null, { scope: "i", legalVersion: { orders: "legal_version" } }, "ref", null)).toBeNull();
  });
});
