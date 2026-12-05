// @vitest-environment jsdom
/**
 * SOFT, WORN: EVERY SLOT IT DRAWS, FROM ITS PROPS, IN THE WHOLE SHOP.
 *
 * The shop is mounted against the stand-in for Adminium (`../../testing.ts`)
 * with the owner's choice set to Soft (the settings row's `skin`), so each
 * slot gets the props the shop builds. For each: its words and links are the
 * props', the shop's own controls are placed as hosts (never drawn by Soft),
 * and no host's pop-up is drawn inside a slot. The contract button is the
 * kit's, outside every slot, with no skin class (`contractButtonProblems`),
 * and Soft's sheet has no rule that could reach it. Each screen is swept by
 * axe as the shop's own a11y suites sweep theirs (colour and target size are
 * the visual run's: jsdom lays nothing out).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { contractButtonProblems } from "@adminiumjs/skin-kit/testing";
import axe from "axe-core";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "../../../i18n/index.tsx";
import { resetCheckout } from "../../checkout.ts";
import { setLeave, setOrderReader } from "../../pay.ts";
import ShopApp from "../../ShopApp.tsx";
import { addToBasket, go, resetShop } from "../../store.ts";
import { fakePort, type FakePort } from "../../testing.ts";
import { resetHosts } from "../../skin/hosts.tsx";
import { skinFor } from "../index.ts";
import { SLOT_IDS } from "../../skin/props.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const AXE: axe.RunOptions = {
  runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] },
  rules: { "color-contrast": { enabled: false }, "target-size": { enabled: false } },
};

let port: FakePort;
let root: Root | null = null;
let host: HTMLDivElement | null = null;

async function settle(times = 6): Promise<void> {
  for (let i = 0; i < times; i += 1) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(350);
    });
  }
}

async function mount({ path = "/", locale = "en-US", narrow = false }: { path?: string; locale?: string; narrow?: boolean } = {}): Promise<void> {
  localStorage.setItem("northline-locale", locale);
  window.matchMedia = ((query: string) => ({ matches: narrow && /max-width/.test(query), media: query, addEventListener: () => {}, removeEventListener: () => {} })) as unknown as typeof window.matchMedia;
  window.history.replaceState(null, "", path);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => {
    root!.render(
      <I18nProvider>
        <ShopApp />
      </I18nProvider>,
    );
  });
  await settle();
}

const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector);
const $$ = <T extends HTMLElement = HTMLElement>(selector: string) => [...document.querySelectorAll<T>(selector)];
const words = (el: Element | null) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();
const slot = (id: string) => $(`[data-slot="${id}"]`);
const run = async (fn: () => void | Promise<void>) => {
  await act(async () => {
    await fn();
  });
  await settle();
};

async function sweep(): Promise<string[]> {
  const result = await axe.run(document.body, AXE);
  return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
}

/** No host's pop-up (a dialog, the search panel) is drawn inside a slot. */
const popUpsInSlots = () => $$('[role="dialog"], .nl-search-layer').filter((el) => el.closest("[data-slot]") !== null);

const settings = () => port.world.base.settings;

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  window.scrollTo = () => {};
  localStorage.clear();
  sessionStorage.clear();
  port = fakePort();
  resetShop(port);
  resetCheckout();
  resetHosts();
  setLeave(() => {});
  setOrderReader(null);
  settings().skin = "soft";
});

afterEach(async () => {
  await act(async () => root?.unmount());
  root = null;
  host?.remove();
  host = null;
  vi.useRealTimers();
  localStorage.clear();
});

describe("Soft, registered", () => {
  it("draws every slot of the contract with its own drawing, and loads its own sheet", () => {
    const soft = skinFor("soft");
    expect(SLOT_IDS.filter((id) => soft.drawings[id] === undefined)).toEqual([]);
    expect(soft.sheet).toBeTypeOf("function");
  });
});

describe("Soft's header", () => {
  it("is worn on the page, the shop's name centred between the shop's own controls (wide)", async () => {
    await mount();
    expect(document.documentElement.dataset["skin"]).toBe("soft");
    const header = slot("header")!;
    expect(header.querySelector(".sf-header")).not.toBeNull();
    const brand = header.querySelector<HTMLAnchorElement>(".sf-brand")!;
    expect(words(brand.querySelector(".sf-brand-name"))).toBe(settings().name);
    expect(brand.getAttribute("href")).toBe("/");
    // The shop's hosts, placed: the search's icon, the categories, sign-in, the basket; no menu button on a wide screen.
    expect(header.querySelector('[data-host-opener="search"]')).not.toBeNull();
    expect(header.querySelector(".nl-nav")).not.toBeNull();
    expect(header.querySelector('.sf-header-account [aria-label="Sign in"]')).not.toBeNull();
    expect(header.querySelector(".nl-basket-btn")).not.toBeNull();
    expect(header.querySelector('[data-host-opener="menu"]')).toBeNull();
    expect(await sweep()).toEqual([]);
  });

  it("on a phone, keeps the name and the basket; the menu opens outside every slot", async () => {
    await mount({ narrow: true });
    const header = slot("header")!;
    expect(header.querySelector('[data-host-opener="search"]')).toBeNull();
    expect(header.querySelector(".nl-nav")).toBeNull();
    expect(header.querySelector(".sf-header-nav")!.childElementCount).toBe(0);
    const menu = header.querySelector<HTMLButtonElement>('[data-host-opener="menu"]')!;
    await run(() => menu.click());
    expect($(".nl-menu")).not.toBeNull();
    expect(popUpsInSlots()).toEqual([]);
    expect(await sweep()).toEqual([]);
  });

  it("opens the search panel outside every slot", async () => {
    await mount();
    await run(() => slot("header")!.querySelector<HTMLButtonElement>('[data-host-opener="search"]')!.click());
    expect($(".nl-search-layer")).not.toBeNull();
    expect(popUpsInSlots()).toEqual([]);
  });

  it("in Arabic, mirrors and stays clean under axe", async () => {
    await mount({ locale: "ar-EG", narrow: true });
    expect(document.documentElement.getAttribute("dir")).toBe("rtl");
    expect(await sweep()).toEqual([]);
  });
});

describe("Soft's home", () => {
  it("draws the hero, the cards, the categories as circles, the promises and the footer from their props", async () => {
    await mount();
    const hero = slot("home.hero")!;
    expect(words(hero.querySelector("h1.sf-hero-title"))).toBe(settings().homeTitle);
    expect(words(hero.querySelector(".sf-hero-sub"))).toBe(settings().homeSub);
    expect(hero.querySelector<HTMLAnchorElement>(".sf-hero-cta")!.getAttribute("href")).toBe("/shop");

    const cards = $$('[data-slot="product.card"] .sf-card');
    expect(cards.length).toBeGreaterThan(0);
    for (const card of cards) {
      expect(card.tagName).toBe("A");
      expect(card.getAttribute("href")).toMatch(/^\/p\//);
      expect(card.querySelector(".sf-card-name")?.textContent).not.toBe("");
      expect(card.querySelector(".sf-card-price.nl-mono")).not.toBeNull();
    }

    const circles = $$('[data-slot="home.categories"] .sf-circle');
    expect(circles.length).toBe(port.world.base.categories.length);
    // The count's figure is in mono (BN 11), inside the shop's own words for it.
    for (const c of circles) expect(c.querySelector(".sf-circle-count .nl-mono")).not.toBeNull();
    expect(words(circles[0]!.querySelector(".sf-circle-count"))).toMatch(/^\d+ products?$/);

    expect($$('[data-slot="home.benefits"] .sf-benefit').map(words)).toEqual(settings().promises);
    expect(await sweep()).toEqual([]);
  });

  it("draws the owner's announcement on the sage, its link a real link", async () => {
    Object.assign(settings(), { announcement: { on: true, text: "Free repairs all winter", link: "help-shipping" } });
    await mount();
    const band = slot("announcement")!;
    expect(words(band.querySelector(".sf-announce-row span"))).toBe("Free repairs all winter");
    expect(band.querySelector(".sf-announce-link")?.getAttribute("href")).toBe("/help/shipping");
    // The band sits outside every landmark, as Outfitter's does: its slot is given no words to name a region by.
    // The shop's to settle (a label word, or the band inside the header's landmark); kept, named, here.
    expect(await sweep()).toEqual(['region: div[data-slot="announcement"]']);
  });
});

describe("Soft's footer", () => {
  it("places the newsletter, the language and the theme; the legal band stays after it", async () => {
    await mount();
    const footer = slot("footer")!;
    expect(words(footer.querySelector(".sf-footer-name"))).toBe(settings().name);
    expect(footer.querySelector(".sf-footer-news .nl-news")).not.toBeNull();
    expect(footer.querySelector(".sf-footer-prefs .nl-seg")).not.toBeNull();
    expect(footer.querySelectorAll(".sf-footer-col").length).toBe(3);
    expect(footer.querySelector(".sf-footer-col a")?.getAttribute("href")).toBe("/shop");
    const band = $("[data-kit-band]")!;
    expect(band.closest("[data-slot]")).toBeNull();
  });
});

describe("Soft's product page", () => {
  it("places the gallery, the choices, the stock words and the rating; details, specs and related as panels and cards", async () => {
    await mount({ path: "/p/basalt-shell" });
    const info = slot("product.info")!;
    expect(info.querySelector(".sf-info.nl-buy")).not.toBeNull();
    expect(info.querySelector(".nl-gallery")).not.toBeNull();
    expect(info.querySelector(".nl-stock-status")).not.toBeNull();
    expect(words(info.querySelector("h1"))).toBe("Basalt Rain Shell");
    expect(info.querySelector(".sf-info-price.nl-mono")).not.toBeNull();
    expect($$('[data-slot="product.details"] .sf-panel').length).toBeGreaterThanOrEqual(2);
    expect($$('[data-slot="product.details"] .sf-spec dd .nl-mono').length).toBeGreaterThan(0);
    expect(await sweep()).toEqual([]);
  });
});

describe("Soft's text page", () => {
  it("draws About on one rounded sheet", async () => {
    await mount({ path: "/about" });
    const page = slot("page.text")!;
    expect(page.querySelector(".sf-doc-sheet h1")).not.toBeNull();
    expect(page.querySelectorAll(".sf-doc-sheet p").length).toBeGreaterThan(0);
    expect(await sweep()).toEqual([]);
  });
});

describe("the contract button under Soft (N7, CD32)", () => {
  it("is the kit's, outside every slot, with no skin class", async () => {
    await mount();
    await act(async () => {
      addToBasket(port.world.products.find((p) => p.slug === "wool-beanie")!, port.world.variants.find((v) => v.sku === "NL-BEA-MOS")!, 1, "shirt");
      go({ view: "checkout" });
    });
    await settle();
    // The checkout wears Soft's header and footer (contract 1.3) and keeps its own main.
    expect(slot("header")!.querySelector(".sf-header")).not.toBeNull();
    expect($("[data-kit-rules-main] [data-slot]")).toBeNull();
    expect(contractButtonProblems(document)).toEqual([]);
    for (const button of $$(".kit-contract")) expect([...button.classList].some((c) => c.startsWith("sf-"))).toBe(false);
  });

  it("is out of reach of every rule in Soft's sheet", () => {
    const css = readFileSync(join(process.cwd(), "src/shop/looks/soft/soft.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const selectors = [...css.matchAll(/([^{}]+)\{[^{}]*\}/g)].map((m) => m[1]!.trim()).filter((s) => !s.startsWith("@"));
    for (const selector of selectors) {
      for (const one of selector.split(/,(?![^(]*\))/).map((s) => s.trim())) {
        // Every rule is the skin's own; none names the button, its classes or a bare button.
        expect(one, one).toMatch(/^:root\[data-skin="soft"\]/);
        expect(one, one).not.toMatch(/\.nl-btn\b|\.nl-co-pay\b|\bbutton\b/);
        expect(one.replace(":not(.kit-contract)", ""), one).not.toMatch(/kit-contract/);
      }
    }
  });
});
