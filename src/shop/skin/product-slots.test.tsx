// @vitest-environment jsdom
/**
 * A PRODUCT'S PAGE AS SLOTS (skin contract 1.1).
 *
 * From 1.1 a product's page is a free screen in three slots: `product.info`
 * (its top), `product.details` and `product.related` ("Goes well with").
 * What this holds:
 *
 *   - the slots are new in 1.1: a skin that draws them is refused by 1.0;
 *   - a skin draws the words and the chosen variant's price, but the
 *     pictures, the choices and Add to basket are the shop's own hosts, so a
 *     choice made inside a skin's slot changes the skin's price and still
 *     fills the basket;
 *   - "Goes well with" draws its cards through the skin's `product.card`;
 *   - a skin without them (Fernlight, written for 1.0), and the shop's own
 *     look, draw Northline's page in the same slots.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { validateSkin, type SkinContract, type SkinPackage } from "@adminiumjs/skin-kit";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "../../i18n/index.tsx";
import ShopApp from "../ShopApp.tsx";
import { basketPieces, go, resetShop, useShop } from "../store.ts";
import { fakePort, type FakePort } from "../testing.ts";
import { CONTRACT, isRulesScreen, SKIN } from "./kit.tsx";

/** The kit's loader, held: a test wears a checked package as the kit's start-up would after loading it (jsdom adopts no sheet). */
const loader = vi.hoisted(() => ({ outcome: null as unknown }));
vi.mock("@adminiumjs/skin-kit/loader", async (original) => ({
  ...(await original<typeof import("@adminiumjs/skin-kit/loader")>()),
  loadSkin: () => Promise.resolve(loader.outcome),
  applySkin: () => () => undefined,
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Json = Record<string, unknown>;
const root = join(__dirname, "..", "..", "..");
const read = (path: string): Json => JSON.parse(readFileSync(join(root, path), "utf8")) as Json;
const files = (read("skins/fernlight/manifest.json") as { addOn: { skin: { assets: string[] } } }).addOn.skin.assets;

/** Fernlight, asking for 1.1 and drawing a product's page of its own. */
function productSkin(): Json {
  const skin = read("skins/fernlight/skin.json");
  skin["of"] = { app: "ecommerce-shop", contract: "1.1" };
  const slots = skin["slots"] as Json;
  slots["product.info"] = {
    t: "grid", cls: "top", c: [
      { t: "host", name: "gallery" },
      { t: "stack", cls: "buy", c: [
        { t: "link", when: "category", to: "{category.to}", cls: "cat", text: "{category.label}" },
        { t: "heading", level: 1, cls: "name", text: "{name}" },
        { t: "row", cls: "price", c: [{ t: "text", inline: true, cls: "amount", parts: [{ text: "{price}" }] }, { t: "host", name: "stock" }] },
        { t: "host", name: "rating" },
        { t: "text", when: "blurb", cls: "blurb", text: "{blurb}" },
        { t: "host", name: "buy" },
      ] },
    ],
  };
  slots["product.details"] = {
    t: "stack", tag: "section", cls: "more", c: [
      { t: "heading", level: 2, cls: "h", text: "{t.details}" },
      { t: "stack", cls: "specs", each: "specs", item: { t: "row", cls: "spec", c: [{ t: "text", inline: true, cls: "k", text: "{item.label}" }, { t: "text", inline: true, cls: "v", text: "{item.value}" }] } },
    ],
  };
  slots["product.related"] = {
    t: "stack", tag: "section", cls: "goes", c: [
      { t: "heading", level: 2, cls: "h", text: "{t.title}" },
      { t: "grid", cls: "list", each: "items", item: "@product.card" },
    ],
  };
  return skin;
}

let port: FakePort;
let rootEl: Root | null = null;
let host: HTMLDivElement | null = null;

async function settle(times = 6): Promise<void> {
  for (let i = 0; i < times; i += 1) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(350);
    });
  }
}

async function mount(): Promise<void> {
  localStorage.setItem("northline-locale", "en-US");
  window.matchMedia = ((query: string) => ({ matches: false, media: query, addEventListener: () => {}, removeEventListener: () => {} })) as unknown as typeof window.matchMedia;
  host = document.createElement("div");
  document.body.append(host);
  rootEl = createRoot(host);
  await act(async () => {
    rootEl!.render(
      <I18nProvider>
        <ShopApp />
      </I18nProvider>,
    );
  });
  await settle();
}

const run = async (fn: () => void) => {
  await act(async () => fn());
  await settle();
};

const click = async (el: Element | null) => {
  expect(el).not.toBeNull();
  await run(() => (el as HTMLElement).click());
};

/** Wear a checked skin package, as the kit's start-up does after loading it. */
async function wear(skin: SkinPackage): Promise<void> {
  const loaded = { config: { key: "local-product-skin", version: "1.0.0", contract: skin.of.contract, kit: "1.0", base: "/skin/", files: {}, data: { path: "skin.json", integrity: "" } }, skin, tokens: {}, sheet: null, report: { css: [], problems: [] } };
  loader.outcome = { loaded };
  await SKIN.boot({ held: true });
}

const slot = (id: string) => document.querySelector(`[data-slot="${id}"]`);
const sizeButton = (label: string) => [...document.querySelectorAll(".nl-size")].find((b) => b.querySelector(".nl-size-label")?.textContent === label) ?? null;

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  window.history.replaceState(null, "", "/");
  port = fakePort();
  resetShop(port);
});

afterEach(() => {
  act(() => rootEl?.unmount());
  rootEl = null;
  host?.remove();
  SKIN.drop();
  vi.useRealTimers();
  localStorage.clear();
});

describe("a product's page in the skin contract", () => {
  it("is a free screen of three slots, new in 1.1, with the shop's own controls as hosts", () => {
    expect(isRulesScreen("product")).toBe(false);
    expect(CONTRACT.slots["product.info"]?.hosts).toEqual(["gallery", "buy", "stock", "rating"]);
    expect(CONTRACT.slots["product.info"]?.requiredHosts).toEqual([["gallery"], ["buy"]]);
    expect(CONTRACT.slots["product.related"]?.words).toEqual(["title"]);
    const old = read("skin-contracts/1.0.json") as unknown as SkinContract;
    for (const id of ["product.info", "product.details", "product.related"]) expect(old.slots[id], id).toBeUndefined();
    expect(old.screens.rules).toContain("product");
  });

  it("takes a skin that draws them, and a 1.0 shop refuses it", () => {
    expect(validateSkin(productSkin(), CONTRACT, { files }).problems).toEqual([]);
    const old = read("skin-contracts/1.0.json") as unknown as SkinContract;
    expect(validateSkin(productSkin(), old, { files }).problems.length).toBeGreaterThan(0);
  });

  it("refuses a product.info that places no Add to basket", () => {
    const skin = productSkin();
    const info = (skin["slots"] as Json)["product.info"] as { c: Json[] };
    info.c[1] = { t: "stack", cls: "buy", c: [{ t: "heading", level: 1, cls: "name", text: "{name}" }] };
    expect(JSON.stringify(validateSkin(skin, CONTRACT, { files }).problems)).toMatch(/buy/);
  });
});

describe("a product's page drawn by a shop's own skin", () => {
  it("draws its words and price around the shop's own pictures, choices and Add to basket", async () => {
    port.setLeft("NL-BSH-SLA-XL", 0);
    await wear(validateSkin(productSkin(), CONTRACT, { files }).skin!);
    await mount();
    await run(() => go({ view: "product", slug: "basalt-shell" }));
    const info = slot("product.info")!;
    expect(info.querySelector("[data-kit-slot]")).not.toBeNull();
    expect(info.querySelector(".sk-product-info-name")?.textContent).toBe("Basalt Rain Shell");
    expect(info.querySelector(".sk-product-info-amount .kit-figure")?.textContent).toBe("$189.00");
    // The shop's own controls, inside their hosts.
    expect(info.querySelector('[data-kit-host="gallery"] .nl-gallery .nl-pic--main')).not.toBeNull();
    expect(info.querySelector('[data-kit-host="buy"] .nl-btn--add')).not.toBeNull();
    expect(info.querySelector('[data-kit-host="stock"] [role="status"]')).not.toBeNull();
    // A choice made in the shop's host changes the skin's price.
    await click(document.querySelector('[aria-label="Slate"]'));
    await click(sizeButton("XL"));
    expect(info.querySelector(".sk-product-info-amount .kit-figure")?.textContent).toBe("$199.00");
    expect(info.querySelector('[data-kit-host="buy"] [aria-live="polite"]')?.textContent).toBe("$199.00");
    expect(info.textContent).toContain("Tell me when it’s back");
    await click(document.querySelector('[aria-label="Ember"]'));
    await click(sizeButton("M"));
    await click(info.querySelector(".nl-btn--add"));
    expect(basketPieces(useShop.getState())).toBe(1);
  });

  it("draws the details and Goes well with through the skin, its cards through product.card", async () => {
    await wear(validateSkin(productSkin(), CONTRACT, { files }).skin!);
    await mount();
    await run(() => go({ view: "product", slug: "basalt-shell" }));
    expect(slot("product.details")?.querySelector(".sk-product-details-h")?.textContent).toBe("Details");
    expect(slot("product.details")?.querySelectorAll(".sk-product-details-spec").length).toBeGreaterThan(0);
    const related = slot("product.related");
    expect(related?.querySelector(".sk-product-related-h")?.textContent).toBe("Goes well with");
    const cards = related?.querySelectorAll('[data-kit-slot="product.card"]') ?? [];
    expect(cards.length).toBeGreaterThan(0);
    // The reviews stay the shop's, outside every slot.
    expect(document.querySelector("#reviews")?.closest("[data-slot]") ?? null).toBeNull();
  });
});

describe("a product's page without the skin's slots", () => {
  it("draws Northline's page in the same slots, for a 1.0 skin and for the shop's own look", async () => {
    for (const worn of [true, false]) {
      if (worn) await wear(validateSkin(read("skins/fernlight/skin.json"), CONTRACT, { files }).skin!);
      await mount();
      await run(() => go({ view: "product", slug: "basalt-shell" }));
      expect(slot("product.info")?.querySelector("[data-kit-slot]") ?? null).toBeNull();
      expect(slot("product.info")?.querySelector(".nl-product .nl-product-title")?.textContent).toBe("Basalt Rain Shell");
      expect(slot("product.details")?.querySelector("#details")).not.toBeNull();
      expect(slot("product.related")?.querySelector(".nl-card--compact")).not.toBeNull();
      act(() => rootEl?.unmount());
      host?.remove();
      SKIN.drop();
      port = fakePort();
      resetShop(port);
    }
  });
});

describe("a skin's footer in a shop with one language", () => {
  it("draws the language host as off, so the skin's footer still draws", async () => {
    port.world.base.settings.shopLanguage = "de-DE";
    await wear(validateSkin(read("skins/fernlight/skin.json"), CONTRACT, { files }).skin!);
    await mount();
    const footer = slot("footer")!;
    expect(footer.querySelector("[data-kit-slot]")).not.toBeNull();
    expect(footer.querySelector('[data-kit-host="language"]')?.hasAttribute("data-kit-host-off")).toBe(true);
    expect(footer.querySelector('[data-kit-host="theme"] .nl-seg')).not.toBeNull();
    expect(CONTRACT.hosts["language"]).toEqual({ mayBeOff: true });
  });
});

describe("the legal links in a skin's footer (contract 1.2)", () => {
  /** Fernlight, asking for 1.2 and placing the shop's legal links in its footer. */
  function legalSkin(): Json {
    const skin = read("skins/fernlight/skin.json");
    skin["of"] = { app: "ecommerce-shop", contract: "1.2" };
    const footer = (skin["slots"] as Json)["footer"] as { c: unknown[] };
    footer.c.push({ t: "host", name: "legal" });
    return skin;
  }

  it("is a footer host new in 1.2, refused by 1.1", () => {
    expect(CONTRACT.slots["footer"]?.hosts).toContain("legal");
    const old = read("skin-contracts/1.1.json") as unknown as SkinContract;
    expect(old.hosts["legal"]).toBeUndefined();
    expect(validateSkin(legalSkin(), CONTRACT, { files }).problems).toEqual([]);
    expect(validateSkin(legalSkin(), old, { files }).problems.length).toBeGreaterThan(0);
  });

  it("puts the band aside while the footer's links are seen, and keeps it where they are not", async () => {
    await wear(validateSkin(legalSkin(), CONTRACT, { files }).skin!);
    // jsdom draws nothing: the footer's links count as unseen, and the band stays.
    await mount();
    expect(document.querySelector('[data-slot="footer"] [data-kit-host="legal"] [data-legal-host]')).not.toBeNull();
    expect(document.querySelector("[data-kit-band]")).not.toBeNull();
    act(() => rootEl?.unmount());
    host?.remove();

    // Drawn and big enough to read (below the fold, as a footer is): the links are shown once, in the footer.
    const seen = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ x: 0, y: 5000, top: 5000, left: 0, right: 200, bottom: 5120, width: 200, height: 120, toJSON: () => ({}) } as DOMRect);
    (HTMLElement.prototype as unknown as { checkVisibility: () => boolean }).checkVisibility = () => true;
    try {
      port = fakePort();
      resetShop(port);
      await mount();
      const links = [...document.querySelectorAll('[data-legal-host] a')].map((a) => a.textContent);
      expect(links.length).toBeGreaterThan(0);
      expect(document.querySelector("[data-kit-band]")).toBeNull();
    } finally {
      seen.mockRestore();
      delete (HTMLElement.prototype as unknown as { checkVisibility?: unknown }).checkVisibility;
    }
  });

  it("never steps aside for footer links drawn too faint to read (the kit's reading, V18)", async () => {
    await wear(validateSkin(legalSkin(), CONTRACT, { files }).skin!);
    // Drawn, big enough and on top, but the skin's words sit at 1.2:1 on their ground: the band stays.
    const seen = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ x: 0, y: 5000, top: 5000, left: 0, right: 200, bottom: 5120, width: 200, height: 120, toJSON: () => ({}) } as DOMRect);
    (HTMLElement.prototype as unknown as { checkVisibility: () => boolean }).checkVisibility = () => true;
    const real = window.getComputedStyle.bind(window);
    const faint = vi.spyOn(window, "getComputedStyle").mockImplementation((el: Element, pseudo?: string | null) => {
      const style = real(el, pseudo);
      if (el.closest("[data-legal-host]") === null) return style;
      return new Proxy(style, { get: (target, prop) => (prop === "color" ? "rgb(230, 230, 230)" : prop === "backgroundColor" ? "rgb(255, 255, 255)" : Reflect.get(target, prop) as unknown) });
    });
    try {
      await mount();
      expect(document.querySelector('[data-slot="footer"] [data-legal-host]')).not.toBeNull();
      expect(document.querySelector("[data-kit-band]")).not.toBeNull();
    } finally {
      faint.mockRestore();
      seen.mockRestore();
      delete (HTMLElement.prototype as unknown as { checkVisibility?: unknown }).checkVisibility;
    }
  });
});

describe("the page's look in the header (contract 1.2)", () => {
  it("tells a skin's header whether the page is light or dark, as the shopper switches", async () => {
    const skin = read("skins/fernlight/skin.json");
    skin["of"] = { app: "ecommerce-shop", contract: "1.2" };
    const header = (skin["slots"] as Json)["header"] as { c: unknown[] };
    header.c.push({ t: "text", inline: true, cls: "look-dark", when: "theme=dark", text: "dark" }, { t: "text", inline: true, cls: "look-light", when: "theme=light", text: "light" });
    await wear(validateSkin(skin, CONTRACT, { files }).skin!);
    await mount();
    const look = () => (document.querySelector('[data-slot="header"] .sk-header-look-dark') !== null ? "dark" : document.querySelector('[data-slot="header"] .sk-header-look-light') !== null ? "light" : null);
    expect(look()).toBe("light");
    await act(async () => document.documentElement.setAttribute("data-theme", "dark"));
    await settle(1);
    expect(look()).toBe("dark");
    document.documentElement.removeAttribute("data-theme");
  });
});
