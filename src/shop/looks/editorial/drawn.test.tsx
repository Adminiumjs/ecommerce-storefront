// @vitest-environment jsdom
/**
 * EDITORIAL, DRAWN: each slot from exactly its props with the skin worn, the
 * whole shop under it, and the one thing no skin may touch.
 *
 *   - every slot the skin draws, from its props: its names, its links, the
 *     shop's hosts placed where the comp puts them, its numbers derived;
 *   - the shop wearing it (the settings row's `skin`): the drawings are the
 *     skin's, the hosts are the shop's, and what a host opens (the menu
 *     sheet, the basket drawer) draws outside every slot;
 *   - the contract button (CD32): outside every slot, no skin class
 *     (`contractButtonProblems`), and no selector in `editorial.css` matches
 *     it or anything inside it, so no small capitals and no skin face can
 *     reach it from this sheet (the comp check's FIX 2);
 *   - the sheet reads every radius, size, weight, face and colour from a
 *     token, as the shop's own sheets do (`src/styles/sheets.test.ts`);
 *   - axe, in jsdom, on the home page, a category, a product and About, in
 *     English and in Arabic.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { contractButtonProblems } from "@adminiumjs/skin-kit/testing";
import axe from "axe-core";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "../../../i18n/index.tsx";
import { resetCheckout } from "../../checkout.ts";
import { setLeave, setOrderReader } from "../../pay.ts";
import ShopApp from "../../ShopApp.tsx";
import type { CardItem, SlotId, SlotProps } from "../../skin/props.ts";
import { Slot } from "../../skin/slot.tsx";
import { addToBasket, go, openDrawer, resetShop } from "../../store.ts";
import { fakePort, type FakePort } from "../../testing.ts";
import { skinFor, WornSkin } from "../index.ts";
import { EDITORIAL, leadOf, place } from "./index.tsx";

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

function narrowScreen(narrow: boolean): void {
  window.matchMedia = ((query: string) => ({ matches: narrow && /max-width/.test(query), media: query, addEventListener: () => {}, removeEventListener: () => {} })) as unknown as typeof window.matchMedia;
}

async function render(node: ReactNode): Promise<void> {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => {
    root!.render(<I18nProvider>{node}</I18nProvider>);
  });
  await settle(2);
}

/** One slot, drawn with Editorial worn. */
const slot = <K extends SlotId>(id: K, props: Omit<SlotProps[K], "t">) =>
  render(
    <WornSkin.Provider value="editorial">
      <Slot id={id} props={props as never} />
    </WornSkin.Provider>,
  );

/** The whole shop, wearing Editorial as its owner chose it. */
async function mount(path = "/", locale = "en-US", narrow = false): Promise<void> {
  localStorage.setItem("northline-locale", locale);
  narrowScreen(narrow);
  window.history.replaceState(null, "", path);
  Object.assign(port.world.base.settings, { skin: "editorial" });
  await render(<ShopApp />);
  await settle();
}

const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector);
const $$ = <T extends HTMLElement = HTMLElement>(selector: string) => [...document.querySelectorAll<T>(selector)];
const words = (el: Element | null) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();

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

/** To the checkout's pay step, where the contract button is. */
async function toPay(): Promise<void> {
  await act(async () => {
    addToBasket(port.world.products.find((p) => p.slug === "basalt-shell")!, port.world.variants.find((v) => v.sku === "NL-BSH-EMB-M")!, 1, "shirt");
  });
  await settle();
  await act(async () => go({ view: "checkout" }));
  await settle();
  const next = () => $$("button").find((b) => words(b) === "Continue") ?? null;
  await type("#co-email", "priya.r@example.com");
  await click(next());
  await type("#co-ship-name", "Priya Raman");
  await type("#co-line1", "3410 Fir Ave");
  await type("#co-city", "Portland");
  await type("#co-zip", "97214");
  await type("#co-region", String(port.world.regions.find((r) => r.code === "OR")!.id));
  await settle();
  await click(next());
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  window.scrollTo = () => {};
  localStorage.clear();
  sessionStorage.clear();
  port = fakePort();
  resetShop(port);
  resetCheckout();
  setLeave(() => {});
  setOrderReader(null);
  narrowScreen(false);
});

afterEach(async () => {
  await act(async () => root?.unmount());
  root = null;
  host?.remove();
  host = null;
  vi.useRealTimers();
  localStorage.clear();
  delete document.documentElement.dataset["skin"];
});

// ── the sheet, read as text ─────────────────────────────────────────────────

const SHEET = readFileSync(join(process.cwd(), "src/shop/looks/editorial/editorial.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

interface Rule {
  selectors: string[];
  body: string;
}

/** Every style rule in the sheet (inside a media query too), `@font-face` and `@import` left out. */
function rules(): Rule[] {
  const out: Rule[] = [];
  for (const m of SHEET.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const head = m[1]!.replace(/@import[^;]+;/g, "").replace(/@media[^{]*$/, "").trim();
    if (head === "" || head.startsWith("@font-face")) continue;
    const selectors: string[] = [];
    let depth = 0;
    let item = "";
    for (const ch of head) {
      if (ch === "(") depth++;
      if (ch === ")") depth--;
      if (ch === "," && depth === 0) {
        selectors.push(item.trim());
        item = "";
      } else item += ch;
    }
    selectors.push(item.trim());
    out.push({ selectors, body: m[2]! });
  }
  return out;
}

/** A selector as `querySelectorAll` takes it, every state it waits for taken as met: a wider net, never a narrower one. */
const asMatched = (selector: string) => selector.replace(/::(before|after|placeholder)/g, "").replace(/:(hover|focus-visible|focus|active)\b/g, "");

describe("Editorial's sheet", () => {
  it("scopes every rule to the skin", () => {
    const loose = rules()
      .flatMap((r) => r.selectors)
      .filter((s) => !s.startsWith(':root[data-skin="editorial"]'));
    expect(loose).toEqual([]);
  });

  it("reads every radius, size, weight, face and colour from a token", () => {
    const COLOUR = /#[0-9a-f]{3,8}\b|\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(|(^|[\s,(])(white|black|red)(?=$|[\s,);])/i;
    const found: string[] = [];
    for (const r of rules()) {
      for (const d of r.body.matchAll(/([\w-]+)\s*:\s*([^;]+?)\s*(?:!important)?\s*(?:;|$)/g)) {
        const [prop, value] = [d[1]!, d[2]!.replace(/\s+/g, " ").trim()];
        const where = `${r.selectors[0]} { ${prop}: ${value} }`;
        if (prop.startsWith("--")) continue;
        if (prop === "border-radius" && !value.split(" ").every((v) => ["0", "50%"].includes(v) || /^var\(--radius-(card|control|chip|pill|block)\)$/.test(v))) found.push(`${where}: a radius not on --radius-*`);
        if (prop === "font-size" && value !== "0" && !/var\(--text-/.test(value)) found.push(`${where}: a size not on --text-*`);
        if (prop === "font-size" && /\d+px/.test(value.replace(/calc\(var\(--text-[\w-]+\) [-+*] [\d.]+(px)?\)/g, ""))) found.push(`${where}: a size in px, not from --text-*`);
        if (prop === "font-weight" && !/^var\(--weight-(normal|medium|semibold|bold|heavy)\)$/.test(value)) found.push(`${where}: a weight not on --weight-*`);
        if (prop === "font-family" && !/^var\(--(font-display|font-heading|font-text|app-font-text|app-font-mono)\)$/.test(value)) found.push(`${where}: a face not on --font-*`);
        if (COLOUR.test(value)) found.push(`${where}: a colour not on a token`);
        if (/(^|-)(left|right|top|bottom)(-|$)/.test(prop) || /^(margin|padding)-(left|right|top|bottom)/.test(prop)) found.push(`${where}: a physical side`);
      }
    }
    expect(found).toEqual([]);
  });

  it("moves nothing under reduced motion: no hover lift, no transform at all", () => {
    expect(/(^|[^-\w])transform\s*:/.test(SHEET)).toBe(false);
  });

  it("names no element the contract button could be, and never its class", () => {
    const all = rules().flatMap((r) => r.selectors);
    expect(all.filter((s) => /kit-contract/.test(s.replace(/:not\(\.kit-contract(, \.kit-contract \*)?\)/g, "")))).toEqual([]);
    // `.nl-btn` is the contract button's class too: every rule on it says it is not that one.
    expect(all.filter((s) => /\.nl-btn(--accent)?\b(?![-\w])/.test(s) && !/\.nl-btn:not\(\.kit-contract\)/.test(s))).toEqual([]);
    // An element name or `*` could be it; `:not(.kit-contract, .kit-contract *)` is the one place `*` says it is not.
    const named = (s: string) => /(^|[\s>+~(,])(button|\*)(?=$|[\s:.[,)])/.test(s.replace(":not(.kit-contract, .kit-contract *)", ""));
    expect(all.filter(named)).toEqual([]);
  });
});

// ── each slot, from its props ───────────────────────────────────────────────

const card = (over: Partial<CardItem> = {}): CardItem => ({
  name: "Basalt Rain Shell",
  to: "product:basalt-shell",
  category: "Clothing",
  price: "$189.00",
  isNew: true,
  picture: null,
  icon: "shirt",
  stock: "low",
  stockLabel: "Only 2 left",
  variants: "10",
  priceNote: null,
  ...over,
});

describe("Editorial's drawings, each from its slot's props", () => {
  it("draws every slot the comp draws for it", () => {
    expect(Object.keys(EDITORIAL).sort()).toEqual(["announcement", "footer", "header", "home.benefits", "home.categories", "home.featured", "home.hero", "home.new", "home.story", "page.text", "product.card", "product.details", "product.info", "product.related"]);
    expect(skinFor("editorial").drawings).toBe(EDITORIAL);
    expect(skinFor("editorial").sheet).toBeTypeOf("function");
  });

  it("numbers a list from 01, and pulls the first paragraph's words as the quote", () => {
    expect([0, 1, 9].map(place)).toEqual(["01", "02", "10"]);
    expect(leadOf([{ ul: [[{ text: "x" }]] }, { p: [{ text: "We make " }, { text: "gear." }] }, { p: [{ text: "Later." }] }])).toBe("We make gear.");
    expect(leadOf([{ p: [{ text: "  " }] }])).toBeNull();
  });

  it("the masthead: the shop's name to home, the shop's nav, search, account, basket and menu, in the comp's order", async () => {
    await slot("header", { brand: { name: "Northline", logo: { url: "/logo.svg", alt: "Northline" }, tagline: null }, freeFrom: null, theme: "light", pages: [] });
    const header = $(".ed-header")!;
    expect(header.closest("[data-slot='header']")).not.toBeNull();
    const brand = $<HTMLAnchorElement>(".ed-brand")!;
    expect(brand.getAttribute("href")).toBe("/");
    expect(words(brand)).toBe("Northline");
    expect(brand.querySelector("img")!.getAttribute("alt")).toBe("");
    expect(header.querySelector("nav.nl-nav")).not.toBeNull();
    const tools = $$(".ed-header-tools > *").map((el) => el.getAttribute("aria-label") ?? el.className);
    expect(tools[0]).toContain("nl-search-host");
    expect(tools.slice(1, 3)).toEqual(["Sign in", "Basket, 0 items"]);
  });

  it("the owner's line: its words and its link", async () => {
    await slot("announcement", { text: "Autumn shells are in.", link: { label: "Find out more", to: "category:clothing" }, freeFrom: null });
    // A plain block: the shop's `AnnouncementSlot` puts it in a named landmark of its own (no aside inside an aside).
    expect($(".ed-announce")!.tagName).toBe("DIV");
    expect(words($(".ed-announce"))).toBe("Autumn shells are in.Find out more");
    expect($(".ed-announce-link")!.getAttribute("href")).toBe("/shop/clothing");
  });

  it("the hero: a rule without a picture, the picture with its words when there is one, the way to the shop", async () => {
    await slot("home.hero", { title: "Gear for wet trails", sub: "Shells and packs.", logo: null, picture: null, cta: { label: "Shop all", to: "shop" }, figure: "2" });
    expect($(".ed-hero-rule")?.getAttribute("aria-hidden")).toBe("true");
    expect(words($("h1"))).toBe("Gear for wet trails");
    expect($(".ed-button--accent")!.getAttribute("href")).toBe("/shop");
    await act(async () => root?.unmount());
    host?.remove();
    await slot("home.hero", { title: "Gear", sub: null, logo: null, picture: { url: "/hero.jpg", alt: "A wet trail" }, cta: { label: "Shop all", to: "shop" }, figure: null });
    expect($(".ed-hero-pic img")!.getAttribute("alt")).toBe("A wet trail");
    expect($(".ed-hero-sub")).toBeNull();
  });

  it("New this season: the skin's cards in a list, no 'See all' (the comp draws none)", async () => {
    await slot("home.new", { items: [card(), card({ name: "Trail Stove", to: "product:trail-stove", isNew: false })], seeAll: "new" });
    expect($$(".ed-grid--new > li [data-slot='product.card'] .ed-card").length).toBe(2);
    expect($(".ed-more")).toBeNull();
  });

  it("Featured: its cards and 'See all' to the shop", async () => {
    await slot("home.featured", { items: [card(), card({ to: "product:b" })], seeAll: "shop" });
    expect($$(".ed-grid--feat > li").length).toBe(2);
    expect($(".ed-more")!.getAttribute("href")).toBe("/shop");
    expect(words($(".ed-more"))).toBe("See all");
  });

  it("a card: one link with its picture as decoration, the New strip, its category, name, price in mono and stock word in its state's colour", async () => {
    await slot("product.card", { item: card({ priceNote: "incl. VAT, plus delivery" }) });
    const a = $<HTMLAnchorElement>("a.ed-card")!;
    expect(a.getAttribute("href")).toBe("/p/basalt-shell");
    expect(words($(".ed-card-new"))).toBe("New");
    expect(words($(".ed-card-cat"))).toBe("Clothing");
    expect(words($(".ed-card-name"))).toBe("Basalt Rain Shell");
    expect($(".ed-card-price")!.classList.contains("nl-mono")).toBe(true);
    expect(words($(".ed-card-note"))).toBe("incl. VAT, plus delivery");
    expect($(".ed-card-stock--low")).not.toBeNull();
    expect(a.querySelector("img")).toBeNull();
    await act(async () => root?.unmount());
    host?.remove();
    await slot("product.card", { item: card({ picture: { url: "/p.jpg", alt: "Shell" }, isNew: false, stock: null, stockLabel: null }) });
    expect($("a.ed-card img")!.getAttribute("alt")).toBe("");
    expect($(".ed-card-new")).toBeNull();
    expect($(".ed-card-stock")).toBeNull();
  });

  it("the categories: numbered 01 onward, each a link with its name and count, its picture hidden from a reader", async () => {
    await slot("home.categories", {
      items: [
        { name: "Packs & bags", to: "category:packs", icon: "backpack", count: "5", countLabel: "5 products", picture: null },
        { name: "Clothing", to: "category:clothing", icon: "shirt", count: "6", countLabel: "6 products", picture: { url: "/c.jpg", alt: "Clothing" } },
      ],
    });
    const rows = $$<HTMLAnchorElement>("ol.ed-cats > li > a.ed-cat");
    expect(rows.map((a) => [words(a.querySelector(".ed-cat-n")), words(a.querySelector(".ed-cat-name")), words(a.querySelector(".ed-cat-count")), a.getAttribute("href")])).toEqual([
      ["01", "Packs & bags", "5 products", "/shop/packs"],
      ["02", "Clothing", "6 products", "/shop/clothing"],
    ]);
    expect(rows[1]!.querySelector(".ed-cat-pic")!.getAttribute("aria-hidden")).toBe("true");
  });

  it("the promises: each with its icon hidden, nothing with none", async () => {
    await slot("home.benefits", { items: [{ label: "Free shipping from $100", icon: "truck" }, { label: "30 days", icon: "rotate-ccw" }] });
    expect($(".ed-promises")!.getAttribute("aria-label")).toBe("What the shop promises");
    expect($$(".ed-promise").map(words)).toEqual(["Free shipping from $100", "30 days"]);
    await act(async () => root?.unmount());
    host?.remove();
    await slot("home.benefits", { items: [] });
    expect($(".ed-promises")).toBeNull();
  });

  it("the story: the first paragraph as the quote, 'Read more' to About; nothing without words", async () => {
    await slot("home.story", { text: [{ p: [{ text: "We sell shells." }] }, { p: [{ text: "More." }] }], more: "about", picture: { url: "/s.jpg", alt: "The shop" } });
    expect($(".ed-story")!.getAttribute("aria-label")).toBe("Our story");
    expect(words($(".ed-story-quote"))).toBe("We sell shells.");
    expect($(".ed-story-pic img")!.getAttribute("alt")).toBe("The shop");
    expect($(".ed-button--rule")!.getAttribute("href")).toBe("/about");
    await act(async () => root?.unmount());
    host?.remove();
    await slot("home.story", { text: [], more: "about", picture: null });
    expect($(".ed-story")).toBeNull();
  });

  it("a text page with parts: its date, the Print host, the numbered contents, each part under its number", async () => {
    await slot("page.text", {
      title: "Terms",
      body: [],
      changed: "Last changed 3 August 2026",
      sections: [
        { title: "Who we are", body: [{ p: [{ text: "Northline." }] }] },
        { title: "Prices", body: [{ p: [{ text: "In dollars." }] }] },
      ],
      toc: true,
    });
    expect(words($("h1"))).toBe("Terms");
    expect(words($(".ed-page-changed"))).toBe("Last changed 3 August 2026");
    expect($(".ed-page-meta .nl-legal-print")).not.toBeNull();
    const toc = $("nav.ed-toc")!;
    expect(words(toc.querySelector("h2"))).toBe("On this page");
    expect([...toc.querySelectorAll("a")].map((a) => [a.getAttribute("href"), words(a)])).toEqual([
      ["#ed-part-01", "01Who we are"],
      ["#ed-part-02", "02Prices"],
    ]);
    expect($$(".ed-part h2").map((h) => [h.id, words(h)])).toEqual([
      ["ed-part-01", "Who we are"],
      ["ed-part-02", "Prices"],
    ]);
  });

  it("a text page without parts or a date: its title and words, no contents and no Print", async () => {
    await slot("page.text", { title: "About", body: [{ p: [{ text: "We make gear." }] }], changed: null, sections: [], toc: false });
    expect(words($("h1"))).toBe("About");
    expect(words($(".ed-prose"))).toBe("We make gear.");
    expect($(".ed-toc")).toBeNull();
    expect($(".nl-legal-print")).toBeNull();
  });

  it("the colophon: the name huge, its tagline, the owner's contact and own links, the columns, and the shop's hosts", async () => {
    await slot("footer", {
      brand: { name: "Northline", logo: null },
      address: ["1400 NW Kearney St", "Portland"],
      email: { label: "hello@northline.example", to: "mailto:hello@northline.example" },
      shop: [{ label: "Shop all", to: "shop" }],
      help: [{ label: "Shipping & returns", to: "help-shipping" }],
      about: [{ label: "About", to: "about" }],
      info: [],
      theme: "light",
      tagline: "Gear for wet trails",
      contact: [{ text: "+1 503 555 0100", to: "tel:+15035550100" }, { text: "Mon–Fri", to: null }],
      links: [{ label: "Instagram", to: "https://instagram.com/northline" }],
      pages: [{ label: "Our story", to: "page:our-story" }],
    });
    expect(words($(".ed-footer-name"))).toBe("Northline");
    expect(words($(".ed-footer-tag"))).toBe("Gear for wet trails");
    expect(words($(".ed-footer-address"))).toBe("1400 NW Kearney StPortlandhello@northline.example+1 503 555 0100Mon–Fri");
    expect($$(".ed-footer-own a").map((a) => a.getAttribute("href"))).toEqual(["https://instagram.com/northline"]);
    expect($$("nav.ed-footer-col").map((n) => words(n.querySelector("h2")))).toEqual(["Shop", "Help", "About"]);
    expect($$("nav.ed-footer-col").at(-1)!.querySelectorAll("a").length).toBe(2);
    expect($(".ed-footer-news .nl-news")).not.toBeNull();
    expect($(".ed-footer-base .nl-seg")).not.toBeNull();
  });

  it("a product's top: the shop's gallery, stock, rating and buy hosts; its words under a rule; the price note to shipping", async () => {
    await slot("product.info", { name: "Basalt Rain Shell", category: { label: "Clothing", to: "category:clothing" }, price: "$189.00", sku: "NL-BSH-EMB-M", blurb: "Three layers.", promises: [{ label: "Free shipping", icon: "truck" }], priceNote: "incl. VAT, plus delivery" });
    expect(words($("h1.ed-product-title"))).toBe("Basalt Rain Shell");
    expect($(".ed-buy-cat")!.getAttribute("href")).toBe("/shop/clothing");
    expect(words($(".ed-buy-sku"))).toBe("NL-BSH-EMB-M");
    expect($(".ed-price")!.classList.contains("nl-mono")).toBe(true);
    expect($(".ed-price-note")!.getAttribute("href")).toBe("/help/shipping");
    expect(words($(".ed-buy-promises"))).toBe("Free shipping");
  });

  it("a product's details: its words, the shipping promises and link, the specs as a table of row headers", async () => {
    await slot("product.details", { text: [{ p: [{ text: "A three-layer shell." }] }], specs: [{ label: "Fabric", value: "3-layer" }], promises: [{ label: "Free shipping", icon: "truck" }], more: "help-shipping", sku: null });
    expect($("#details")).not.toBeNull();
    expect(words($(".ed-prose"))).toBe("A three-layer shell.");
    expect($$(".ed-specs th[scope='row']").map(words)).toEqual(["Fabric"]);
    expect($(".ed-specs td .nl-mono")).not.toBeNull();
    expect($(".ed-details .ed-more")!.getAttribute("href")).toBe("/help/shipping");
  });

  it("'Goes well with': the skin's cards; nothing with none", async () => {
    await slot("product.related", { items: [card()] });
    expect(words($("#goes h2"))).toBe("Goes well with");
    expect($$("#goes .ed-card").length).toBe(1);
    await act(async () => root?.unmount());
    host?.remove();
    await slot("product.related", { items: [] });
    expect($("#goes")).toBeNull();
  });
});

// ── the shop wearing it ─────────────────────────────────────────────────────

describe("the shop wearing Editorial", () => {
  it("names the skin on the page and draws its slots: the masthead, the spread, the colophon", async () => {
    await mount("/");
    expect(document.documentElement.dataset["skin"]).toBe("editorial");
    expect($("[data-slot='header'] .ed-header")).not.toBeNull();
    expect($("[data-slot='home.hero'] .ed-hero")).not.toBeNull();
    expect($$("[data-slot='home.categories'] .ed-cat-n").map(words)).toEqual(["01", "02", "03", "04"]);
    expect($("[data-slot='footer'] .ed-footer")).not.toBeNull();
    // The shop's own legal band, after the footer, outside every slot.
    expect($("[data-kit-band]")!.closest("[data-slot]")).toBeNull();
  });

  it("draws what a host opens outside every slot: the phone's menu and the basket drawer", async () => {
    await mount("/", "en-US", true);
    await click($('[data-slot="header"] .nl-narrow[aria-haspopup="dialog"]'));
    expect($(".nl-menu")).not.toBeNull();
    expect($(".nl-menu")!.closest("[data-slot]")).toBeNull();
    await act(async () => openDrawer(true));
    await settle();
    for (const dialog of $$("[role='dialog']")) expect(dialog.closest("[data-slot]"), dialog.className).toBeNull();
  });

  it("leaves the contract button the shop's: outside every slot, no skin class, and no rule of the sheet reaches it", async () => {
    await mount("/");
    await toPay();
    const button = $(".kit-contract")!;
    expect(words(button)).toBe("Order and pay");
    expect(contractButtonProblems(document)).toEqual([]);
    expect([...button.classList].filter((c) => c.startsWith("ed-"))).toEqual([]);
    const reached: string[] = [];
    for (const selector of rules().flatMap((r) => r.selectors)) {
      const hits = [...document.querySelectorAll(asMatched(selector))];
      if (hits.some((el) => el.closest(".kit-contract") !== null)) reached.push(selector);
    }
    expect(reached).toEqual([]);
    // The net is real: the same sweep finds the shop's other buttons on this page.
    expect(rules().some((r) => r.selectors.some((s) => document.querySelectorAll(asMatched(s)).length > 0 && /\.nl-btn/.test(s)))).toBe(true);
  });
});

// ── axe ─────────────────────────────────────────────────────────────────────

const PAGES: [string, string, string][] = [
  ["home", "/", ".ed-hero"],
  ["a category", "/shop/clothing", ".ed-card"],
  ["a product", "/p/basalt-shell", ".ed-buy"],
  ["About", "/about", ".ed-page"],
];

for (const locale of ["en-US", "ar-EG"]) {
  describe(`Editorial under axe (${locale})`, () => {
    for (const [name, path, proof] of PAGES) {
      it(name, async () => {
        await mount(path, locale);
        expect($(proof), proof).not.toBeNull();
        vi.useRealTimers();
        const result = await axe.run(document, AXE);
        vi.useFakeTimers({ shouldAdvanceTime: true });
        expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
      });
    }
  });
}
