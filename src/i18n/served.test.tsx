// @vitest-environment jsdom
/**
 * The words people changed in Adminium, read over the app's own.
 *
 * A side's config names where the changed words are and which languages the
 * server offers. The page then offers those languages (a language the server
 * added included, which the dashboard's language may now name), reads the
 * changed words of this side's parts once per language, lays them over the
 * shipped ones, falls back to English for a word nobody wrote, and never shows
 * a key. Plural forms are the language's own, as `Intl` names them. The legal
 * kit's lines are the kit's in its languages, and in an added one the words
 * written for them on the server, over the kit's English. Nothing named,
 * nothing changes and nothing is asked.
 */
import { GUARANTEE, kitSetIn, MODEL_FORM } from "@adminiumjs/legal-kit";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { orderSteps } from "../shop/contract-steps.ts";
import { tOr } from "./ambient.ts";
import { I18nProvider, lookUp, pluralForm, pluralOrder, useI18n } from "./index.tsx";
import { isKitLine, KIT_LINES, kitLine } from "./kit-lines.ts";
import { isLocaleTag, nativeName, offeredTags, resolveLocale } from "./locales.ts";
import { MESSAGES } from "./messages/index.ts";
import { changedWords, partsOfSide, servedLanguages, setServedWords } from "./served.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const SWAHILI = { tag: "sw-KE", name: "Kiswahili", dir: "ltr", plurals: ["one", "other"] };
const SHIPPED = ["en-US", "de-DE", "fr-FR", "da-DK", "cs-CZ", "ar-EG", "zh-CN", "zh-TW"].map((tag) => ({ tag, name: tag, dir: tag === "ar-EG" ? "rtl" : "ltr", plurals: [] }));

/** A server answering `_words/<part>/<tag>.json` from a table, counting what it was asked. */
function server(table: Record<string, Record<string, string>>) {
  const asked: string[] = [];
  const fetchImpl = vi.fn(async (url: string | URL | Request) => {
    const at = String(url);
    asked.push(at);
    const m = /_words\/([a-z]+)\/([^/?]+)\.json/.exec(at);
    const words = m === null ? undefined : table[`${m[1]}/${decodeURIComponent(m[2]!)}`];
    return words === undefined ? new Response("<!doctype html>", { status: 404 }) : Response.json(words);
  }) as unknown as typeof fetch;
  return { fetchImpl, asked };
}

afterEach(() => {
  setServedWords(null);
  vi.unstubAllGlobals();
});

describe("the config", () => {
  it("names nothing on an older server: the app's own eight languages, no words asked", async () => {
    setServedWords({ appName: "Northline" });
    expect(servedLanguages()).toBeNull();
    expect(offeredTags()).toEqual(["en-US", "de-DE", "fr-FR", "cs-CZ", "da-DK", "zh-CN", "zh-TW", "ar-EG"]);
    const { fetchImpl, asked } = server({});
    expect(await changedWords("de-DE", { side: "customer", fetchImpl })).toEqual({ screens: {}, legal: {} });
    expect(asked).toEqual([]);
  });

  it("offers the server's languages in its order, with its name and direction, and drops a broken entry", () => {
    setServedWords({ languages: [SHIPPED[0], { tag: "sw_KE", name: "Kiswahili", dir: "ltr", plurals: ["one", "other"] }, { tag: 7 }, { tag: "de-DE", name: "Deutsch" }, { tag: "sw-KE" }] });
    expect(offeredTags()).toEqual(["en-US", "sw-KE", "de-DE"]);
    expect(nativeName("sw-KE")).toBe("Kiswahili");
    expect(isLocaleTag("sw-KE")).toBe(true);
    expect(isLocaleTag("fr-FR")).toBe(false);
    // The dashboard's language, as the desk takes it (`resolveLocale([hostLocale])`): an added one is kept.
    expect(resolveLocale(["sw_KE"])).toBe("sw-KE");
    expect(resolveLocale(["sw"])).toBe("sw-KE");
    expect(resolveLocale(["fr-FR"])).toBe("en-US");
  });

  it("serves a staff side its staff and shared parts, a customer side its customer and shared parts", () => {
    expect(partsOfSide("staff")).toEqual(["staff", "shared"]);
    expect(partsOfSide("customer")).toEqual(["customer", "shared"]);
    expect(partsOfSide(null)).toEqual([]);
  });

  it("asks each part of a language once, with the version, and takes a failed ask as no change", async () => {
    setServedWords({ translations: { v: 4, base: "/apps/ecommerce-shop/customer/_words" } });
    const { fetchImpl, asked } = server({ "customer/de-DE": { "shop.retry": "Nochmal" }, "legal/de-DE": { "buttons.order": "ignored by the kit" } });
    const first = await changedWords("de-DE", { side: "customer", fetchImpl });
    const again = await changedWords("de-DE", { side: "customer", fetchImpl });
    expect(again).toBe(first);
    expect(first.screens).toEqual({ "shop.retry": "Nochmal" });
    expect(asked.sort()).toEqual([
      "/apps/ecommerce-shop/customer/_words/customer/de-DE.json?v=4",
      "/apps/ecommerce-shop/customer/_words/legal/de-DE.json?v=4",
      "/apps/ecommerce-shop/customer/_words/shared/de-DE.json?v=4",
    ]);
  });
});

describe("a word", () => {
  it("is the changed word, else the shipped one, else English, and never the key", () => {
    expect(lookUp("shop.retry", "de-DE", { "shop.retry": "Nochmal" })).toEqual({ raw: "Nochmal", tag: "de-DE" });
    expect(lookUp("shop.retry", "de-DE", {})).toEqual({ raw: "Noch einmal versuchen", tag: "de-DE" });
    expect(lookUp("shop.retry", "sw-KE", {})).toEqual({ raw: "Try again", tag: "en-US" });
    expect(lookUp("shop.retry", "sw-KE", { "shop.retry": "Jaribu tena" })).toEqual({ raw: "Jaribu tena", tag: "sw-KE" });
    expect(lookUp("no.such.key", "de-DE", {})).toBeNull();
    // A key built from data that names no word gives its fallback, never itself.
    expect(tOr("data.colour.no-such", "Moss")).toBe("Moss");
  });

  it("takes the plural forms of the language it is written in, for any tag", () => {
    expect(pluralOrder("fr-FR")).toEqual(["one", "many", "other"]);
    expect(pluralOrder("cs-CZ")).toEqual(["one", "few", "many", "other"]);
    expect(pluralOrder("sw-KE")).toEqual(["one", "other"]);
    expect(pluralOrder("not a tag")).toEqual(["other"]);
    expect(pluralForm("{count} kitu|{count} vitu", 1, "sw-KE")).toBe("{count} kitu");
    expect(pluralForm("{count} kitu|{count} vitu", 3, "sw-KE")).toBe("{count} vitu");
    expect(pluralForm("{n} kus|{n} kusy|{n} kusu|{n} kusů", 1.5, "cs-CZ")).toBe("{n} kusu");
  });

  it("of a `|` English reads English's forms in a language the server added and nobody wrote", () => {
    const found = lookUp("desk.items", "sw-KE", {});
    expect(found?.tag).toBe("en-US");
    expect(pluralForm(found!.raw, 3, found!.tag)).toBe("{count} items");
  });
});

describe("the legal kit's lines", () => {
  it("are in no part of the folder, and read the kit's words in every language the app ships", () => {
    for (const key of Object.keys(KIT_LINES)) {
      expect(isKitLine(key)).toBe(true);
      for (const tag of Object.keys(MESSAGES) as (keyof typeof MESSAGES)[]) expect(MESSAGES[tag][key], `${tag} ${key}`).toBe(kitLine(key as keyof typeof KIT_LINES, tag));
    }
    expect(kitLine("legal.orderButton", "de-DE")).toBe("Zahlungspflichtig bestellen");
  });

  it("stay the kit's own in its languages whatever was written, and in an added language read the written words over English", () => {
    expect(lookUp("legal.orderButton", "de-DE", { "legal.orderButton": "Kaufen" }, { "buttons.order": "Kaufen" })?.raw).toBe("Zahlungspflichtig bestellen");
    expect(lookUp("legal.orderButton", "sw-KE", {}, {})?.raw).toBe("Order and pay");
    expect(lookUp("legal.orderButton", "sw-KE", {}, { "buttons.order": "Agiza na ulipe" })?.raw).toBe("Agiza na ulipe");
    expect(lookUp("legal.co.total", "sw-KE", {}, { "checkout.total": "Jumla" })?.raw).toBe("Jumla");
    expect(lookUp("legal.wd.title", "sw-KE", {}, { "withdrawalButtons.start": "Ghairi mkataba" })?.raw).toBe("Ghairi mkataba");
    expect(kitSetIn(GUARANTEE, "guarantee", "sw-KE", {}).title).toBe(GUARANTEE["en-US"].title);
    expect(kitSetIn(MODEL_FORM, "modelForm", "sw-KE", { "modelForm.title": "Fomu ya kujiondoa" }).title).toBe("Fomu ya kujiondoa");
  });

  it("tell how the contract is made in English in a language the kit does not ship", () => {
    const t = ((key: string) => key) as never;
    const steps = (tag: string) => orderSteps(tag, t, { shopLanguage: null, emailOptional: false });
    expect(steps("sw-KE")).toEqual(steps("en-US"));
  });
});

describe("the page", () => {
  let root: Root;
  let host: HTMLElement;
  let seen: ReturnType<typeof useI18n>;

  function Probe() {
    seen = useI18n();
    return <p>{seen.t("shop.retry")}</p>;
  }

  beforeEach(() => {
    host = document.createElement("div");
    document.body.append(host);
  });
  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });

  it("opens in a language the server added, its changed words over English, and the legal kit's written words", async () => {
    const { fetchImpl } = server({ "shared/sw-KE": {}, "customer/sw-KE": { "shop.retry": "Jaribu tena" }, "legal/sw-KE": { "buttons.order": "Agiza na ulipe" } });
    vi.stubGlobal("fetch", fetchImpl);
    vi.stubGlobal("navigator", { languages: ["sw-KE"], language: "sw-KE" });
    setServedWords({ translations: { v: 1, base: "/_words/" }, languages: [SHIPPED[0], SWAHILI] }, "customer");
    await changedWords("sw-KE");
    root = createRoot(host);
    await act(async () => root.render(<I18nProvider><Probe /></I18nProvider>));
    expect(seen.locale).toBe("sw-KE");
    expect(document.documentElement.getAttribute("lang")).toBe("sw-KE");
    expect(host.textContent).toBe("Jaribu tena");
    expect(seen.t("legal.orderButton")).toBe("Agiza na ulipe");
    // A word nobody wrote in Swahili is the English, never its key.
    expect(seen.t("shop.loading")).toBe("Loading the shop");
    expect(seen.t("desk.items", undefined, 2)).toBe("2 items");
  });

  it("switches to a shipped language and back, each with its own words", async () => {
    const { fetchImpl } = server({ "customer/de-DE": { "shop.retry": "Nochmal" } });
    vi.stubGlobal("fetch", fetchImpl);
    setServedWords({ translations: { v: 2, base: "/_words/" } }, "customer");
    root = createRoot(host);
    await act(async () => root.render(<I18nProvider><Probe /></I18nProvider>));
    await act(async () => seen.setLocale("de-DE"));
    expect(host.textContent).toBe("Nochmal");
    expect(seen.t("legal.orderButton")).toBe("Zahlungspflichtig bestellen");
    await act(async () => seen.setLocale("en-US"));
    expect(host.textContent).toBe("Try again");
  });
});
