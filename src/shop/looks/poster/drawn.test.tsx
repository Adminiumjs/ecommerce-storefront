// @vitest-environment jsdom
/**
 * POSTER, WORN: EVERY SLOT DRAWN FROM ITS PROPS, THE HOSTS PLACED, THE
 * CONTRACT BUTTON OUT OF ITS REACH, AND AXE CLEAN.
 *
 * The whole shop is mounted with Poster chosen in its settings, against the
 * stand-in for Adminium (`../../testing.ts`), and each slot is also drawn
 * alone from props a skin package would get. What this holds:
 *
 *   - each of the fourteen slots is Poster's drawing, in its `[data-slot]`,
 *     with its names, its links and the hosts the contract lets it place;
 *   - no host's pop-up (the menu sheet, the basket drawer, the search panel)
 *     is drawn inside a slot;
 *   - the contract button (CD32): the kit's check finds no problem with
 *     Poster worn, and no selector of `poster.css` matches the button or
 *     anything inside it, left to right and right to left;
 *   - axe, in jsdom as the shop's own a11y suites run it, on the home page,
 *     a product, About, a text page with its contents, and the Pay step.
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
import { resetHosts, useHosts } from "../../skin/hosts.tsx";
import type { SlotId, SlotProps } from "../../skin/props.ts";
import { SLOT_HOSTS, SLOT_IDS } from "../../skin/props.ts";
import { Slot } from "../../skin/slot.tsx";
import { addToBasket, go, openDrawer, resetShop } from "../../store.ts";
import { fakePort, type FakePort } from "../../testing.ts";
import { skinFor, WornSkin } from "../index.ts";
import { POSTER } from "./index.tsx";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** As the shop's a11y suites: colours and target sizes need a laid-out page, which jsdom does not draw. */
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

async function mount(path = "/", narrow = false, locale = "en-US"): Promise<void> {
  localStorage.setItem("northline-locale", locale);
  window.matchMedia = ((query: string) => ({ matches: narrow && /max-width/.test(query), media: query, addEventListener: () => {}, removeEventListener: () => {} })) as unknown as typeof window.matchMedia;
  window.history.replaceState(null, "", path);
  port.world.base.settings.skin = "poster";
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

/** One slot alone, Poster worn, from the props given. */
async function draw<K extends SlotId>(id: K, props: Omit<SlotProps[K], "t">): Promise<HTMLElement> {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => {
    root!.render(
      <I18nProvider>
        <WornSkin.Provider value="poster">
          <main>
            <Slot id={id} props={props as never} />
          </main>
        </WornSkin.Provider>
      </I18nProvider>,
    );
  });
  return host.querySelector<HTMLElement>(`[data-slot="${id}"]`)!;
}

const run = async (fn: () => void | Promise<void>) => {
  await act(async () => {
    await fn();
  });
  await settle();
};
const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector);
const $$ = <T extends HTMLElement = HTMLElement>(selector: string) => [...document.querySelectorAll<T>(selector)];
const words = (el: Element | null) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();
const slotOf = (el: Element | null) => el?.closest("[data-slot]")?.getAttribute("data-slot") ?? null;
const byText = (selector: string, text: string) => $$(selector).find((el) => words(el) === text) ?? null;

async function click(el: Element | null): Promise<void> {
  if (el === null) throw new Error("nothing to click");
  await act(async () => (el as HTMLElement).click());
  await settle();
}

async function type(selector: string, value: string): Promise<void> {
  const el = $<HTMLInputElement | HTMLSelectElement>(selector);
  if (el === null) throw new Error(`nothing to type into: ${selector}`);
  const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value")!.set!;
  await act(async () => {
    setter.call(el, value);
    el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
  });
  await settle(2);
}

async function sweep(): Promise<string[]> {
  const result = await axe.run(document.body, AXE);
  return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
}

/** The hosts drawn inside a slot, by the marks each host's markup carries. */
const HOST_MARKS: Record<string, string> = {
  menu: '[data-host-opener="menu"]',
  search: '[data-host-opener="search"]',
  nav: ".nl-nav",
  basket: ".nl-basket-btn",
  account: '[aria-label="Sign in"], .nl-avatar',
  news: ".nl-news",
  language: ".nl-pref-select",
  theme: ".nl-seg",
  gallery: ".nl-thumbs, .nl-pic--main",
  buy: ".nl-btn--add",
  rating: ".nl-rating-link",
  print: ".nl-legal-print",
};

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
});

afterEach(async () => {
  await act(async () => root?.unmount());
  root = null;
  host?.remove();
  host = null;
  vi.useRealTimers();
  localStorage.clear();
  delete document.documentElement.dataset["skin"];
  document.documentElement.removeAttribute("dir");
});

describe("Poster's drawings", () => {
  it("draws all fourteen slots, and is registered with its sheet", () => {
    expect(Object.keys(POSTER).sort()).toEqual([...SLOT_IDS].sort());
    expect(skinFor("poster").drawings).toBe(POSTER);
    expect(skinFor("poster").sheet).toBeTypeOf("function");
  });
});

describe("the shop, Poster worn", () => {
  it("wears it on the page, and draws home's slots as Poster's", async () => {
    await mount();
    expect(document.documentElement.dataset["skin"]).toBe("poster");
    expect(slotOf($(".po-header"))).toBe("header");
    expect(slotOf($(".po-hero"))).toBe("home.hero");
    expect(slotOf($("#h-new"))).toBe("home.new");
    expect(slotOf($("#h-feat"))).toBe("home.featured");
    expect(slotOf($("#home-cats"))).toBe("home.categories");
    expect(slotOf($(".po-story"))).toBe("home.story");
    expect(slotOf($(".po-benefits"))).toBe("home.benefits");
    expect(slotOf($(".po-footer"))).toBe("footer");
    expect($$(".po-card").length).toBeGreaterThan(0);
    expect($$(".po-card").every((c) => slotOf(c) === "product.card")).toBe(true);
    // Outfitter's drawings are not on the page.
    expect($(".nl-header, .nl-hero, .nl-footer, .nl-card")).toBeNull();
  });

  it("places in the header only the hosts the contract gives it, and every one of them (the menu among them on a phone)", async () => {
    await mount("/", true);
    const header = $("[data-slot='header']")!;
    expect(header.querySelector(HOST_MARKS["menu"]!)).not.toBeNull();
    expect(header.querySelector(HOST_MARKS["basket"]!)).not.toBeNull();
    expect(header.querySelector(HOST_MARKS["account"]!)).not.toBeNull();
    // On a phone the categories and the search live in the menu sheet (the hosts draw nothing in the header).
    expect(header.querySelector(".nl-nav")).toBeNull();
    for (const id of ["news", "language", "theme"]) expect(header.querySelector(HOST_MARKS[id]!), id).toBeNull();
    // Its brand is the shop's name, a link home.
    expect(words(header.querySelector(".po-brand"))).toBe("Northline");
    expect(header.querySelector(".po-brand")!.getAttribute("href")).toBe("/");
    // The menu sheet opens outside every slot.
    await run(() => useHosts.setState({ menu: true }));
    expect($(".nl-menu")).not.toBeNull();
    expect(slotOf($(".nl-menu"))).toBeNull();
  });

  it("places the nav and the search in the header on a wide screen; the search panel opens outside every slot", async () => {
    await mount("/");
    const header = $("[data-slot='header']")!;
    expect(header.querySelector(".nl-nav")).not.toBeNull();
    expect([...header.querySelectorAll(".nl-nav .nl-nav-item")].map(words)).toContain("Packs & bags");
    expect(header.querySelector(HOST_MARKS["menu"]!)).toBeNull();
    await click(header.querySelector(HOST_MARKS["search"]!));
    expect($(".nl-search-layer")).not.toBeNull();
    expect(slotOf($(".nl-search-layer"))).toBeNull();
  });

  it("draws the basket's count on the basket button, and its drawer outside every slot", async () => {
    await mount("/");
    await run(() => addToBasket(port.world.products.find((p) => p.slug === "wool-beanie")!, port.world.variants.find((v) => v.sku === "NL-BEA-MOS")!, 2, "shirt"));
    const basket = $("[data-slot='header'] .nl-basket-btn")!;
    expect(words(basket.querySelector(".nl-badge"))).toBe("2");
    await run(() => openDrawer(true));
    expect($(".nl-drawer")).not.toBeNull();
    expect(slotOf($(".nl-drawer"))).toBeNull();
  });

  it("draws the hero's words, its link to the shop and the sticker with how many things are new", async () => {
    await mount();
    const hero = $("[data-slot='home.hero']")!;
    expect(words(hero.querySelector("h1"))).toBe("Gear for wet trails and long days");
    expect(words(hero.querySelector(".po-hero-sub"))).toBe("Shells, packs and camp kit, sent from our shop in Portland, Oregon.");
    const cta = hero.querySelector<HTMLAnchorElement>(".po-btn--accent")!;
    expect(cta.getAttribute("href")).toBe("/shop");
    const fresh = $$("[data-slot='home.new'] .po-card").length;
    const sticker = hero.querySelector(".po-hero-sticker")!;
    expect(sticker.getAttribute("role")).toBe("img");
    expect(sticker.getAttribute("aria-label")).toBe(`${String(fresh)} · New this season`);
    // The block without a picture is decoration.
    expect(hero.querySelector(".po-hero-block")!.getAttribute("aria-hidden")).toBe("true");
  });

  it("draws New, Featured with See all, the categories as three colour blocks, the story and the promises", async () => {
    await mount();
    expect(words($("#h-new"))).toBe("New this season");
    // New has no See all in Poster (the comp draws none).
    expect($("[data-slot='home.new'] .po-btn")).toBeNull();
    expect($("[data-slot='home.featured'] .po-section-head .po-btn")!.getAttribute("href")).toBe("/shop");
    const tiles = $$<HTMLAnchorElement>("#home-cats .po-cat");
    expect(tiles.length).toBeGreaterThan(3);
    expect(tiles.map((a) => a.className.match(/po-cat--(\d)/)![1])).toEqual(tiles.map((_, i) => String(i % 3)));
    expect(tiles[0]!.getAttribute("href")).toMatch(/^\/shop\//);
    expect(words(tiles[0]!.querySelector(".po-cat-count"))).toMatch(/\d+ products?/);
    const story = $("[data-slot='home.story'] .po-story")!;
    expect(story.getAttribute("aria-label")).toBe("Our story");
    expect(words(story.querySelector(".po-story-text"))).toBe("Northline is a small outdoor-gear shop in Portland, Oregon. We sell shells, packs, boots and camp kit that we use ourselves on wet trails.");
    expect(story.querySelector(".po-btn--on-accent")!.getAttribute("href")).toBe("/about");
    expect($$("[data-slot='home.benefits'] .po-benefit").length).toBe(port.world.base.settings.promises.length);
  });

  it("draws a card's name, category, price chip and stock words, and New on a sticker", async () => {
    await mount();
    const card = $<HTMLAnchorElement>("[data-slot='home.new'] .po-card")!;
    expect(card.getAttribute("href")).toMatch(/^\/p\//);
    expect(card.querySelector(".po-card-name")).not.toBeNull();
    expect(words(card.querySelector(".po-card-price"))).toMatch(/^\$\d/);
    expect(words(card.querySelector(".po-card-new"))).toBe("New");
    // Featured has no New stickers.
    expect($("[data-slot='home.featured'] .po-card-new")).toBeNull();
  });

  it("draws the footer's columns and places the newsletter, the language and the theme, none of the header's", async () => {
    await mount();
    const footer = $("[data-slot='footer']")!;
    expect([...footer.querySelectorAll(".po-footer-h")].map(words)).toEqual(["Get in touch", "Shop", "Help", "About"]);
    expect(footer.querySelector(".po-footer-mail")!.getAttribute("href")).toMatch(/^mailto:/);
    for (const id of ["news", "language", "theme"]) expect(footer.querySelector(HOST_MARKS[id]!), id).not.toBeNull();
    for (const id of ["basket", "menu", "search"]) expect(footer.querySelector(HOST_MARKS[id]!), id).toBeNull();
    // The huge name is said already: hidden from a reader.
    expect(footer.querySelector(".po-footer-name")!.getAttribute("aria-hidden")).toBe("true");
    // The legal band stays the shop's, after the footer.
    expect(slotOf($("[data-kit-band]"))).toBeNull();
  });

  it("draws a product's top in Poster's card with the shop's gallery, choices, stock and rating, then its details and related cards", async () => {
    await mount("/p/basalt-shell");
    const info = $("[data-slot='product.info']")!;
    expect(info.querySelector(".nl-buy.po-buy")).not.toBeNull();
    expect(words(info.querySelector("h1"))).toBe("Basalt Rain Shell");
    for (const id of ["gallery", "buy"]) expect(info.querySelector(HOST_MARKS[id]!), id).not.toBeNull();
    expect(slotOf($(".nl-btn--add"))).toBe("product.info");
    const details = $("[data-slot='product.details']")!;
    expect([...details.querySelectorAll(".po-h3")].map(words)).toEqual(["Details", "Specs", "Shipping & returns"]);
    expect(details.querySelector(".po-text-link")!.getAttribute("href")).toBe("/help/shipping");
    const related = $("[data-slot='product.related']");
    if (related !== null) expect([...related.querySelectorAll(".po-card")].every((c) => slotOf(c) === "product.card")).toBe(true);
  });

  it("draws About as Poster's sheet, with no Print (About carries no version date)", async () => {
    await mount("/about");
    const page = $("[data-slot='page.text']")!;
    expect(words(page.querySelector("h1"))).toBe("About");
    expect(page.querySelector(".po-text-body")).not.toBeNull();
    expect(page.querySelector(".po-toc")).toBeNull();
    expect(page.querySelector(HOST_MARKS["print"]!)).toBeNull();
    expect(words(page.querySelector(".po-prose"))).toContain("Northline is a small outdoor-gear shop");
  });
});

describe("each slot alone, from a skin's props", () => {
  it("the announcement: the owner's words and the link, on the accent", async () => {
    const el = await draw("announcement", { text: "Free shipping this weekend", link: { label: "See more", to: "category:packs" }, freeFrom: null });
    expect(words(el.querySelector(".po-announce-row > span"))).toBe("Free shipping this weekend");
    expect(el.querySelector(".po-announce-link")!.getAttribute("href")).toBe("/shop/packs");
    expect(el.querySelector(".po-announce")!.getAttribute("data-po-ring")).toBe("accent");
  });

  it("the header: a logo is decoration beside the name, and the owner's pages follow the nav", async () => {
    const el = await draw("header", { brand: { name: "Fernlight", logo: { url: "/logo.png", alt: "Fernlight" }, tagline: null }, freeFrom: null, theme: "light", pages: [{ label: "Our story", to: "page:our-story" }] });
    expect(el.querySelector(".po-brand-logo")!.getAttribute("alt")).toBe("");
    expect(words(el.querySelector(".po-brand-name"))).toBe("Fernlight");
    const page = el.querySelector<HTMLAnchorElement>(".po-page-link")!;
    expect(words(page)).toBe("Our story");
  });

  it("the hero: a picture is read, a logo is not; no sticker without a figure", async () => {
    const el = await draw("home.hero", { title: "Hello", sub: null, logo: null, picture: { url: "/hero.jpg", alt: "A wet trail" }, cta: { label: "Shop all", to: "shop" }, figure: null });
    expect(el.querySelector(".po-hero-pic img")!.getAttribute("alt")).toBe("A wet trail");
    expect(el.querySelector(".po-hero-sticker")).toBeNull();
    expect(el.querySelector(".po-hero-sub")).toBeNull();
  });

  it("the card: the price note under the price while prices include VAT", async () => {
    const item = { name: "Wool Beanie", to: "product:wool-beanie" as const, category: "Accessories", price: "€28.00", isNew: false, picture: null, icon: "shirt", stock: "low" as const, stockLabel: "Only 2 left", variants: null, priceNote: "incl. VAT, plus delivery" };
    const el = await draw("product.card", { item });
    expect(words(el.querySelector(".po-card-note"))).toBe("incl. VAT, plus delivery");
    expect(words(el.querySelector(".nl-pill"))).toBe("Only 2 left");
    expect(el.querySelector(".po-card-cat")).not.toBeNull();
  });

  it("the story: nothing at all without words", async () => {
    const el = await draw("home.story", { text: [], more: "about", picture: null });
    expect(el.children).toHaveLength(0);
  });

  it("the footer: the owner's contact lines and own links where they are given, and its pages under About", async () => {
    const el = await draw("footer", {
      brand: { name: "Fernlight", logo: null },
      address: ["1 Main St"],
      email: null,
      shop: [{ label: "All", to: "shop" }],
      help: [],
      about: [{ label: "About us", to: "about" }],
      info: [],
      theme: "light",
      tagline: null,
      contact: [{ text: "+1 555 0100", to: "tel:+15550100" }, { text: "Mon–Fri 9–5", to: null }],
      links: [{ label: "Instagram", to: "https://instagram.com/fernlight" }],
      pages: [{ label: "Our story", to: "page:our-story" }],
    });
    expect([...el.querySelectorAll(".po-footer-address > *")].map(words)).toEqual(["1 Main St", "+1 555 0100", "Mon–Fri 9–5"]);
    expect(el.querySelector('.po-footer-address a[href="tel:+15550100"]')).not.toBeNull();
    expect(el.querySelector<HTMLAnchorElement>(".po-footer-own a")!.getAttribute("href")).toBe("https://instagram.com/fernlight");
    expect([...el.querySelectorAll("#po-f-about ~ a")].map(words)).toEqual(["About us", "Our story"]);
    // An empty column draws no heading.
    expect(el.querySelector("#po-f-help")).toBeNull();
  });

  it("a text page: its contents beside it, each part reachable, the date and Print where it has a version", async () => {
    const el = await draw("page.text", {
      title: "Terms of sale",
      body: [],
      changed: "Last changed 3 August 2026",
      sections: [
        { title: "Who we are", body: [{ p: [{ text: "Northline." }] }] },
        { title: "Your order", body: [{ p: [{ text: "Orders." }] }] },
      ],
      toc: true,
    });
    const toc = el.querySelector("nav.po-toc")!;
    expect(words(toc.querySelector("h2"))).toBe("On this page");
    const links = [...toc.querySelectorAll<HTMLAnchorElement>("a")];
    expect(links.map((a) => a.getAttribute("href"))).toEqual(["#po-part-1", "#po-part-2"]);
    await act(async () => links[1]!.click());
    expect(document.activeElement).toBe(el.querySelector("#po-part-2"));
    expect(words(el.querySelector(".po-text-changed"))).toBe("Last changed 3 August 2026");
    expect(el.querySelector(HOST_MARKS["print"]!)).not.toBeNull();
    expect(toc.hasAttribute("data-noprint")).toBe(true);
  });

  it("places only the hosts each slot may hold", () => {
    const source = readFileSync(join(process.cwd(), "src/shop/looks/poster/index.tsx"), "utf8");
    const fns = new Map<string, string>([...source.matchAll(/function (\w+)\([^)]*\)[^{]*\{([\s\S]*?)\n\}/g)].map((m) => [m[1]!, m[2]!]));
    const drawing: Record<string, string> = { header: "Header", footer: "Footer", "product.info": "ProductInfo", "page.text": "PageText", announcement: "Announcement", "home.hero": "Hero", "product.card": "Card", "product.details": "ProductDetails" };
    for (const [slot, fn] of Object.entries(drawing)) {
      const placed = [...fns.get(fn)!.matchAll(/<Host id="(\w+)"/g)].map((m) => m[1]!);
      const allowed = SLOT_HOSTS[slot as SlotId] ?? [];
      expect(placed.filter((h) => !(allowed as readonly string[]).includes(h)), slot).toEqual([]);
    }
  });
});

// ── the contract button (CD32) ────────────────────────────────────────────

async function toPay(): Promise<void> {
  await act(async () => {
    addToBasket(port.world.products.find((p) => p.slug === "basalt-shell")!, port.world.variants.find((v) => v.sku === "NL-BSH-EMB-M")!, 1, "shirt");
  });
  await settle();
  await act(async () => go({ view: "checkout" }));
  await settle();
  await type("#co-email", "priya.r@example.com");
  await click(byText("button", "Continue"));
  await type("#co-ship-name", "Priya Raman");
  await type("#co-line1", "3410 Fir Ave");
  await type("#co-city", "Portland");
  await type("#co-zip", "97214");
  await type("#co-region", String(port.world.regions.find((r) => r.code === "OR")!.id));
  await settle();
  await click(byText("button", "Continue"));
}

/** Every style rule's selectors in Poster's sheet: faces and keyframes out, media queries opened. */
function sheetSelectors(): string[] {
  const css = readFileSync(join(process.cwd(), "src/shop/looks/poster/poster.css"), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/@import[^;]+;/g, "")
    .replace(/@font-face\s*\{[^}]*\}/g, "")
    .replace(/@keyframes[^{]+\{(?:[^{}]*\{[^}]*\})*[^{}]*\}/g, "")
    .replace(/@media[^{]+\{/g, "");
  const out: string[] = [];
  for (const m of css.matchAll(/([^{}]+)\{[^{}]*\}/g)) {
    let depth = 0;
    let item = "";
    for (const ch of m[1]!) {
      if (ch === "(") depth++;
      if (ch === ")") depth--;
      if (ch === "," && depth === 0) {
        out.push(item.trim());
        item = "";
      } else item += ch;
    }
    out.push(item.trim());
  }
  return out.filter((s) => s !== "" && s !== "}");
}

/**
 * A selector as a static one: the states a press, a hover or the keyboard bring dropped, and pseudo-elements, so it
 * matches every element it could ever style (dropping a condition only widens the match).
 */
const widened = (selector: string) => selector.replace(/::?(hover|active|focus-visible|focus|before|after|placeholder)\b/g, "");

describe("the contract button, Poster worn (N7, CD32)", () => {
  it("passes the kit's check, and no rule of Poster's sheet reaches it or anything inside it, either way round", async () => {
    await mount("/");
    await toPay();
    const button = $(".kit-contract");
    expect(button).not.toBeNull();
    expect(words(button)).toBe("Order and pay");
    expect(contractButtonProblems(document)).toEqual([]);
    const selectors = sheetSelectors();
    expect(selectors.length).toBeGreaterThan(100);
    for (const dir of ["ltr", "rtl"]) {
      document.documentElement.setAttribute("dir", dir);
      const reached = selectors.filter((s) => {
        const matched = [...document.querySelectorAll(widened(s))];
        return matched.some((el) => el.closest(".kit-contract") !== null);
      });
      expect(reached, dir).toEqual([]);
    }
    // And the sheet names the button only to keep its own rules off it.
    const css = readFileSync(join(process.cwd(), "src/shop/looks/poster/poster.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    expect(css.split("kit-contract").length - 1).toBe(css.split(":not(.kit-contract)").length - 1);
  });

  it("is still the kit's button, its words the shop's, under axe", async () => {
    await mount("/");
    await toPay();
    expect($(".kit-contract")!.matches("[data-kit-contract]")).toBe(true);
    expect(slotOf($(".kit-contract"))).toBeNull();
    expect(await sweep()).toEqual([]);
  });
});

describe("axe, Poster worn", () => {
  it.each([
    ["the home page, wide", "/", false, "en-US"],
    ["the home page on a phone, in Arabic", "/", true, "ar-EG"],
    ["a category", "/shop/clothing", false, "en-US"],
    ["a product", "/p/basalt-shell", false, "en-US"],
    ["About", "/about", false, "en-US"],
  ])("finds nothing on %s", async (_name, path, narrow, locale) => {
    await mount(path, narrow, locale);
    expect(await sweep()).toEqual([]);
  });

  it("finds nothing on a text page with its contents", async () => {
    await draw("page.text", { title: "Terms of sale", body: [], changed: "Last changed 3 August 2026", sections: [{ title: "Who we are", body: [{ p: [{ text: "Northline." }] }] }], toc: true });
    expect(await sweep()).toEqual([]);
  });
});
