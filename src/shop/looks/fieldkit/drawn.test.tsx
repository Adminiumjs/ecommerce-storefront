// @vitest-environment jsdom
/**
 * FIELD KIT, DRAWN: each slot from exactly its props with the skin worn, the
 * shop's hosts placed where the slot puts them and their pop-ups outside every
 * slot, the contract button out of the skin's reach (CD32, skin kit
 * `contractButtonProblems`, and every selector of `fieldkit.css` matched
 * against a checkout's Pay step), and axe over the skin's own screens in
 * English and Arabic.
 *
 * The shop is mounted whole against the stand-in for Adminium (`../../testing.ts`)
 * with Field Kit chosen in its settings; what the shop leaves empty today (a
 * tagline, contact lines, own links, a text page's parts) is drawn from props
 * given to the slot directly.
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
import { addToBasket, go, resetShop } from "../../store.ts";
import { fakePort, type FakePort } from "../../testing.ts";
import { SLOT_IDS, type SlotId, type SlotProps } from "../../skin/props.ts";
import { Slot } from "../../skin/slot.tsx";
import { skinFor, WornSkin } from "../index.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** Two rules are off, each because jsdom draws nothing: colours need a laid-out page, target size the boxes a layout gives. */
const AXE: axe.RunOptions = {
  runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] },
  rules: {
    "color-contrast": { enabled: false },
    "target-size": { enabled: false },
  },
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

/** The whole shop, wearing Field Kit, at a path, in a language, on a wide screen or a phone. */
async function mount(path = "/", locale = "en-US", narrow = false): Promise<void> {
  localStorage.setItem("northline-locale", locale);
  window.history.replaceState(null, "", path);
  window.matchMedia = ((query: string) => ({ matches: narrow && /max-width/.test(query), media: query, addEventListener: () => {}, removeEventListener: () => {} })) as unknown as typeof window.matchMedia;
  port.world.base.settings.skin = "fieldkit";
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

/** One slot alone, drawn by Field Kit from the props given. */
async function draw<K extends SlotId>(id: K, props: Omit<SlotProps[K], "t">): Promise<void> {
  await render(<Slot id={id} props={props} />);
}

async function render(node: ReactNode): Promise<void> {
  localStorage.setItem("northline-locale", "en-US");
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => {
    root!.render(
      <I18nProvider>
        <WornSkin.Provider value="fieldkit">{node}</WornSkin.Provider>
      </I18nProvider>,
    );
  });
  await settle(2);
}

const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector);
const $$ = <T extends HTMLElement = HTMLElement>(selector: string) => [...document.querySelectorAll<T>(selector)];
const words = (el: Element | null) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();
/** The slot an element is drawn in, or null outside every slot. */
const slotOf = (el: Element | null) => el?.closest("[data-slot]")?.getAttribute("data-slot") ?? null;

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

describe("Field Kit in the switch", () => {
  it("draws every one of the fourteen slots and loads its own sheet", () => {
    const skin = skinFor("fieldkit");
    expect(SLOT_IDS.filter((id) => skin.drawings[id] === undefined)).toEqual([]);
    expect(typeof skin.sheet).toBe("function");
  });

  it("is worn when the owner chooses it: the page names it, and the header is Field Kit's", async () => {
    await mount("/");
    expect(document.documentElement.dataset["skin"]).toBe("fieldkit");
    expect(slotOf($(".fk-header"))).toBe("header");
    expect($(".nl-header")).toBeNull();
  });
});

describe("the home page, as the shop gives it", () => {
  it("draws the header: the shop's name home, the categories, the search, the account and the basket placed, no theme switch", async () => {
    await mount("/");
    const brand = $<HTMLAnchorElement>(".fk-brand")!;
    expect(brand.getAttribute("href")).toBe("/");
    expect(words(brand)).toBe("Northline");
    for (const sel of [".nl-nav", ".nl-search-host", 'a[href="/sign-in"]', ".nl-basket-btn"]) expect(slotOf($(sel)), sel).toBe("header");
    // The theme switch is a footer host, never the header's (the comp draws one there; the contract does not).
    expect(slotOf($(".nl-seg"))).toBe("footer");
  });

  it("draws the hero from its props: the heading, the words, Shop all; contour lines and the mark hidden as decoration", async () => {
    await mount("/");
    const hero = $("[data-slot='home.hero']")!;
    expect(words(hero.querySelector("h1"))).toBe("Gear for wet trails and long days");
    expect(words(hero.querySelector(".fk-hero-sub"))).toBe("Shells, packs and camp kit, sent from our shop in Portland, Oregon.");
    expect(hero.querySelector(".fk-btn--accent")?.getAttribute("href")).toBe("/shop");
    // No picture yet: the plain margin's contour lines and a mountain, both hidden.
    for (const deco of hero.querySelectorAll(".fk-contour, .fk-hero-glyph, .fk-stitch")) expect(deco.getAttribute("aria-hidden")).toBe("true");
    // No logo: no mark in the heading block.
    expect(hero.querySelector(".fk-hero-logo")).toBeNull();
  });

  it("draws New this season and Featured as gear tags, each through the card slot, each with See all", async () => {
    await mount("/");
    for (const id of ["home.new", "home.featured"]) {
      const row = $(`[data-slot='${id}']`)!;
      expect(row.querySelector("h2")?.id).toMatch(/^h-(new|feat)$/);
      expect(row.querySelector(".fk-section-head .fk-btn")?.getAttribute("href")).toMatch(/^\/shop(\/new)?$/);
      const cards = [...row.querySelectorAll("[data-slot='product.card'] .fk-card")];
      expect(cards.length).toBeGreaterThan(0);
      for (const card of cards) {
        expect(card.getAttribute("href")).toMatch(/^\/p\//);
        expect(card.querySelector(".fk-card-name")?.textContent).not.toBe("");
        expect(card.querySelector(".fk-card-price.nl-mono")).not.toBeNull();
        expect(card.querySelector(".fk-card-hole")?.getAttribute("aria-hidden")).toBe("true");
      }
    }
    // "New" only on the new row's tags, never on Featured's.
    expect($("[data-slot='home.new'] .fk-card-new")).not.toBeNull();
    expect($("[data-slot='home.featured'] .fk-card-new")).toBeNull();
  });

  it("draws the categories as a kit list: one row per category, its name, its count, the box and the arrow hidden", async () => {
    await mount("/");
    const rows = $$("[data-slot='home.categories'] .fk-kit-row");
    expect(rows.length).toBe(port.world.base.categories.length);
    for (const [i, row] of rows.entries()) {
      const c = port.world.base.categories[i]!;
      const link = row.querySelector("a")!;
      expect(link.getAttribute("href")).toBe(`/shop/${c.slug}`);
      expect(words(link.querySelector(".fk-kit-name"))).toBe(c.name);
      expect(words(link.querySelector(".fk-kit-count"))).toContain(String(c.count));
      for (const deco of link.querySelectorAll(".fk-kit-box, .fk-kit-icon, .fk-kit-arrow")) expect(deco.getAttribute("aria-hidden")).toBe("true");
    }
  });

  it("draws the promises as stitched patches, and the footer as the care label, the link lists and the newsletter box", async () => {
    await mount("/");
    expect($$("[data-slot='home.benefits'] .fk-patch-label").map(words)).toEqual(port.world.base.settings.promises);
    const footer = $("[data-slot='footer'] .fk-footer")!;
    expect(words(footer.querySelector("#fk-f-label"))).toBe("Northline");
    expect(footer.querySelector(".fk-footer-address")?.tagName).toBe("ADDRESS");
    expect([...footer.querySelectorAll(".fk-footer-h")].map(words)).toEqual(["Shop", "Help", "About"]);
    expect(slotOf($("#nl-news-email"))).toBe("footer");
    expect($$(".nl-pref-select, .nl-seg").map(slotOf)).toEqual(["footer", "footer"]);
  });
});

describe("the hosts' pop-ups stay outside every slot", () => {
  it("opens the menu sheet from Field Kit's header on a phone, outside the slot", async () => {
    await mount("/", "en-US", true);
    const button = $('.nl-narrow[aria-haspopup="dialog"]');
    expect(slotOf(button)).toBe("header");
    await click(button);
    expect($(".nl-menu")).not.toBeNull();
    expect(slotOf($(".nl-menu"))).toBeNull();
  });

  it("opens the basket drawer and the search panel outside the header slot", async () => {
    await mount("/");
    await click($(".nl-basket-btn"));
    expect(slotOf($(".nl-drawer"))).toBeNull();
    await act(async () => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })));
    await settle();
    await click($(".nl-search-host > button"));
    expect($(".nl-search-layer")).not.toBeNull();
    expect(slotOf($(".nl-search-layer"))).toBeNull();
  });
});

describe("a product's page", () => {
  it("draws its top with the shop's own pictures, choices, stock words and Add to basket placed, unchanged", async () => {
    await mount("/p/basalt-shell");
    const info = $("[data-slot='product.info']")!;
    expect(words(info.querySelector("h1"))).toBe("Basalt Rain Shell");
    for (const sel of [".nl-gallery", ".nl-buy-controls", ".nl-stock-status", ".nl-btn--add"]) expect(slotOf($(sel)), sel).toBe("product.info");
    // The fabric chips are the shop's own buttons: each keeps its name and its pressed state (CD43).
    const chips = $$<HTMLButtonElement>(".fk-buy .nl-swatch--big");
    expect(chips.length).toBeGreaterThan(1);
    for (const chip of chips) {
      expect(chip.getAttribute("aria-label")).not.toBe("");
      expect(["true", "false"]).toContain(chip.getAttribute("aria-pressed"));
    }
  });

  it("draws the specs as a care label: a row each, its name as a row heading, its value in mono, a generic symbol", async () => {
    await mount("/p/basalt-shell");
    const product = port.world.products.find((p) => p.slug === "basalt-shell")!;
    const rows = $$("[data-slot='product.details'] .fk-care-table tr");
    expect(rows.map((r) => [words(r.querySelector("th[scope='row']")), words(r.querySelector("td .nl-mono"))])).toEqual(product.specs.map(([k, v]) => [k, v]));
    for (const symbol of $$("[data-slot='product.details'] .fk-care-name svg")) expect(symbol.getAttribute("aria-hidden")).toBe("true");
    expect($("[data-slot='product.details'] a.fk-btn")?.getAttribute("href")).toBe("/help/shipping");
  });

  it("draws Goes well with as gear tags", async () => {
    await mount("/p/basalt-shell");
    const related = $("[data-slot='product.related']");
    if (related === null) return;
    expect(related.querySelectorAll(".fk-card").length).toBeGreaterThan(0);
  });
});

describe("slots drawn from the props the shop leaves empty today", () => {
  it("draws the header's tagline and the owner's pages beside the categories", async () => {
    await draw("header", { brand: { name: "Northline", logo: { url: "/logo.png", alt: "Northline" }, tagline: "Outfitters since 1998" }, freeFrom: null, theme: "light", pages: [{ label: "Our story", to: "page:our-story" }] });
    expect(words($(".fk-brand-tagline"))).toBe("Outfitters since 1998");
    // A logo is decoration beside the name, which is read.
    expect($(".fk-brand-mark")?.getAttribute("aria-hidden")).toBe("true");
    expect($(".fk-brand-mark img")?.getAttribute("alt")).toBe("");
    expect(words($(".fk-brand"))).toBe("NorthlineOutfitters since 1998");
    expect(words($(".fk-page-link"))).toBe("Our story");
  });

  it("draws the footer's tagline, contact lines and own links on the care label, the owner's pages under About", async () => {
    await draw("footer", {
      brand: { name: "Northline", logo: null },
      address: ["3410 Fir Ave", "Portland OR 97214"],
      email: { label: "hello@northline.example", to: "mailto:hello@northline.example" },
      shop: [{ label: "Shop all", to: "shop" }],
      help: [{ label: "Shipping & returns", to: "help-shipping" }],
      about: [{ label: "About us", to: "about" }],
      info: [],
      theme: "light",
      tagline: "Outfitters since 1998",
      contact: [{ text: "+1 503 555 0142", to: "tel:+15035550142" }, { text: "Mon–Fri 9–5", to: null }],
      links: [{ label: "Instagram", to: "https://instagram.com/northline" }],
      pages: [{ label: "Our story", to: "page:our-story" }],
    });
    expect(words($(".fk-footer-tagline"))).toBe("Outfitters since 1998");
    expect($$(".fk-footer-address .fk-footer-line").map(words)).toEqual(["3410 Fir Ave", "Portland OR 97214", "hello@northline.example", "+1 503 555 0142", "Mon–Fri 9–5"]);
    expect($<HTMLAnchorElement>('.fk-footer-address a[href^="tel:"]')).not.toBeNull();
    expect($(".fk-footer-own a")?.getAttribute("href")).toBe("https://instagram.com/northline");
    expect($$("#fk-f-about ~ a, nav[aria-labelledby='fk-f-about'] a").map(words)).toEqual(["About us", "Our story"]);
  });

  it("draws a text page with its parts: On this page, the day it changed, Print, each part a focusable section", async () => {
    await draw("page.text", {
      title: "Terms",
      body: [],
      changed: "Last changed 5 December 2026",
      sections: [1, 2, 3, 4, 5].map((n) => ({ title: `Part ${String(n)}`, body: [{ p: [{ text: `The words of part ${String(n)}.` }] }] })),
      toc: true,
    });
    expect(words($(".fk-text-title"))).toBe("Terms");
    expect(words($(".fk-text-changed"))).toBe("Last changed 5 December 2026");
    expect($(".nl-legal-print")).not.toBeNull();
    const links = $$<HTMLAnchorElement>(".fk-toc-link");
    expect(links.map((a) => a.getAttribute("href"))).toEqual(["#fk-part-1", "#fk-part-2", "#fk-part-3", "#fk-part-4", "#fk-part-5"]);
    expect(words(links[0]!)).toBe("01Part 1");
    await click(links[2]!);
    expect(document.activeElement?.id).toBe("fk-part-3");
    expect($$(".fk-part h2").map(words)).toEqual(["Part 1", "Part 2", "Part 3", "Part 4", "Part 5"]);
  });

  it("draws a text page without parts (About) as its title and its words, with no Print and no contents", async () => {
    await draw("page.text", { title: "About us", body: [{ p: [{ text: "We make gear." }] }], changed: null, sections: [], toc: false });
    expect(words($("h1"))).toBe("About us");
    expect(words($(".fk-prose"))).toBe("We make gear.");
    expect($(".fk-toc")).toBeNull();
    expect($(".nl-legal-print")).toBeNull();
  });

  it("draws the story's first paragraph under its eyebrow, the picture beside it, and nothing at all without words", async () => {
    await draw("home.story", { text: [{ p: [{ text: "Made in Portland since 1998." }] }, { p: [{ text: "Second." }] }], more: "about", picture: { url: "/story.jpg", alt: "The workshop" } });
    const story = $(".fk-story")!;
    expect(story.getAttribute("aria-label")).toBe("Our story");
    expect(words(story.querySelector(".fk-story-text"))).toBe("Made in Portland since 1998.");
    expect(story.querySelector(".fk-eyebrow")?.getAttribute("aria-hidden")).toBe("true");
    expect(story.querySelector("img")?.getAttribute("alt")).toBe("The workshop");
    expect(story.querySelector("a")?.getAttribute("href")).toBe("/about");
    await act(async () => root?.unmount());
    host?.remove();
    await draw("home.story", { text: [], more: "about", picture: null });
    expect($(".fk-story")).toBeNull();
  });

  it("draws a card's price note, its New strip and its stock word in its state", async () => {
    await draw("product.card", { item: { name: "Wool Beanie", to: "product:wool-beanie", category: "Clothing", price: "$28.00", isNew: true, picture: null, icon: "shirt", stock: "low", stockLabel: "Only 2 left", variants: null, priceNote: "incl. VAT, plus delivery" } });
    expect(words($(".fk-card-new"))).toBe("New");
    expect($(".fk-stock--low")?.textContent).toBe("Only 2 left");
    expect(words($(".fk-card-note"))).toBe("incl. VAT, plus delivery");
  });

  it("prints the variant's code on the care label's header, hidden as the decoration it is", async () => {
    await draw("product.details", { text: [], specs: [{ label: "Fabric", value: "3-layer" }], promises: [], more: "help-shipping", sku: "NL-BSH-EMB-M" });
    expect(words($(".fk-care-head"))).toBe("NL-BSH-EMB-M");
    expect($(".fk-care-head")?.getAttribute("aria-hidden")).toBe("true");
  });
});

/**
 * Every selector `fieldkit.css` writes, as the page would match it in any state: pseudo-elements and hover/press taken
 * off, and a focus state read as "anything that can take the focus" (the words inside a button never can).
 */
function sheetSelectors(): string[] {
  const css = readFileSync(join(process.cwd(), "src/shop/looks/fieldkit/fieldkit.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const out: string[] = [];
  for (const m of css.matchAll(/(:root\[data-skin="fieldkit"\][^{}]*)\{/g)) {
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
  const focusable = ":is(a, button, input, select, textarea, summary, [tabindex])";
  return out.map((s) => s.replace(/::(before|after)/g, "").replace(/:(hover|active)(?![\w-])/g, "").replace(/:(focus-visible|focus)(?![\w-])/g, focusable)).filter((s) => s !== "");
}

async function toPay(): Promise<void> {
  await act(async () => {
    addToBasket(port.world.products.find((p) => p.slug === "basalt-shell")!, port.world.variants.find((v) => v.sku === "NL-BSH-EMB-M")!, 1, "shirt");
  });
  await settle();
  await act(async () => go({ view: "checkout" }));
  await settle();
  await type("#co-email", "priya.r@example.com");
  await click($(".nl-co-next"));
  await type("#co-ship-name", "Priya Raman");
  await type("#co-line1", "3410 Fir Ave");
  await type("#co-city", "Portland");
  await type("#co-zip", "97214");
  await type("#co-region", String(port.world.regions.find((r) => r.code === "OR")!.id));
  await settle();
  await click($(".nl-co-next"));
}

describe("the contract button, with Field Kit worn (N7, CD32)", () => {
  for (const locale of ["en-US", "de-DE", "ar-EG"]) {
    it(`stays the kit's own in ${locale}: outside every slot, no skin class, and no rule of Field Kit's sheet reaches it`, async () => {
      if (locale === "de-DE") Object.assign(port.world.base.settings, { euOn: true });
      await mount("/", locale);
      await toPay();
      const button = $(".nl-co-pay");
      expect(button?.matches(".kit-contract[data-kit-contract]")).toBe(true);
      expect(contractButtonProblems(document)).toEqual([]);
      expect([...button!.classList].filter((c) => c.startsWith("fk-"))).toEqual([]);
      const selectors = sheetSelectors();
      expect(selectors.length).toBeGreaterThan(100);
      const reached = selectors.filter((s) => [...document.querySelectorAll(s)].some((el) => el.closest(".kit-contract") !== null));
      expect(reached).toEqual([]);
    });
  }

  it("and the sheet never names the contract button but to leave it out", () => {
    const css = readFileSync(join(process.cwd(), "src/shop/looks/fieldkit/fieldkit.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    for (const m of css.matchAll(/kit-contract/g)) expect(css.slice(Math.max(0, m.index - 6), m.index)).toBe(":not(.");
    // No rule names every element: nothing can fall on the button by accident.
    expect(sheetSelectors().filter((s) => /(^|[\s,>(])\*/.test(s))).toEqual([]);
  });
});

describe("Field Kit's screens under axe", () => {
  const ROWS: { name: string; path: string; proof: string }[] = [
    { name: "home", path: "/", proof: "[data-slot='home.hero'] .fk-hero" },
    { name: "a category", path: "/shop/clothing", proof: "[data-slot='product.card'] .fk-card" },
    { name: "a product", path: "/p/basalt-shell", proof: ".fk-buy" },
    { name: "about", path: "/about", proof: "[data-slot='page.text'] .fk-text" },
  ];
  for (const locale of ["en-US", "ar-EG"]) {
    for (const row of ROWS) {
      it(`${row.name} (${locale})`, async () => {
        await mount(row.path, locale);
        expect($(row.proof), `never reached ${row.proof}`).not.toBeNull();
        vi.useRealTimers();
        const result = await axe.run(document, AXE);
        vi.useFakeTimers({ shouldAdvanceTime: true });
        expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
      });
    }
  }
});
