// @vitest-environment jsdom
/**
 * THE SHOP'S SLOTS AND HOSTS, AS A SKIN WILL MEET THEM.
 *
 * Plan 83 (OS-A1) cuts the shop's chrome into slots drawn from typed props,
 * with the shop's own controls (hosts) placed in them. What this holds:
 *
 *   - every slot draws where it did, inside its `[data-slot]` wrapper; the
 *     checkout draws the header, announcement and footer, as a rules screen
 *     (contract 1.3: it drew none before);
 *   - no host's pop-up (the menu sheet, the basket drawer, the sign-in sheet)
 *     is ever inside a slot: a skin's CSS reaches only its own slot;
 *   - the hosts' registry is the contract's list, and Northline places in
 *     each slot only the hosts that slot may hold;
 *   - route ids and the targets an owner types are resolved and checked by
 *     the shop, never passed through.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "../../i18n/index.tsx";
import ShopApp from "../ShopApp.tsx";
import { baseFrom } from "../door.ts";
import { addToBasket, go, openSignIn, resetShop } from "../store.ts";
import { fakePort, type FakePort } from "../testing.ts";
import { HOSTS } from "./hosts.tsx";
import { HOST_IDS, SLOT_HOSTS, SLOT_IDS } from "./props.ts";
import { checkTarget, placeOfRoute } from "./routes.ts";
import { richOf } from "./points.tsx";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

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

async function mount(narrow = false): Promise<void> {
  localStorage.setItem("northline-locale", "en-US");
  window.matchMedia = ((query: string) => ({ matches: narrow && /max-width/.test(query), media: query, addEventListener: () => {}, removeEventListener: () => {} })) as unknown as typeof window.matchMedia;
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

const run = async (fn: () => void) => {
  await act(async () => fn());
  await settle();
};
const slots = () => [...document.querySelectorAll<HTMLElement>("[data-slot]")].map((el) => el.dataset["slot"]);
/** The slot an element is drawn in, or null outside every slot. */
const slotOf = (el: Element | null) => el?.closest("[data-slot]")?.getAttribute("data-slot") ?? null;

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  window.history.replaceState(null, "", "/");
  port = fakePort();
  resetShop(port);
});

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  host?.remove();
  vi.useRealTimers();
  localStorage.clear();
});

describe("the slots", () => {
  it("draws home's header, sections, cards and footer each in its slot", async () => {
    await mount();
    const drawn = slots();
    for (const id of ["header", "home.hero", "home.new", "home.featured", "home.categories", "home.story", "home.benefits", "product.card", "footer"]) expect(drawn, id).toContain(id);
    expect(drawn).not.toContain("announcement");
    // The nl- hooks a test or a reader finds the page by stay where they were.
    expect(slotOf(document.querySelector(".nl-header"))).toBe("header");
    expect(slotOf(document.querySelector(".nl-hero"))).toBe("home.hero");
    expect(slotOf(document.querySelector("#h-new"))).toBe("home.new");
    expect(slotOf(document.querySelector(".nl-cats"))).toBe("home.categories");
    expect(slotOf(document.querySelector(".nl-promises"))).toBe("home.benefits");
    expect(slotOf(document.querySelector(".nl-footer"))).toBe("footer");
    expect(slotOf(document.querySelector(".nl-grid .nl-card"))).toBe("product.card");
    // Northline draws nothing for the story: the slot is there, empty.
    expect(document.querySelector('[data-slot="home.story"]')!.children).toHaveLength(0);
    // The skip link and the one live region are the shop's own, outside every slot.
    expect(slotOf(document.querySelector(".nl-skip"))).toBeNull();
    expect(slotOf(document.querySelector('[role="status"]'))).toBeNull();
  });

  it("draws the listing's cards through the card slot, and a product's small cards through product.related", async () => {
    await mount();
    await run(() => go({ view: "shop" }));
    const cards = [...document.querySelectorAll(".nl-grid .nl-card")];
    expect(cards.length).toBeGreaterThan(0);
    expect(cards.every((c) => slotOf(c) === "product.card")).toBe(true);
    await run(() => go({ view: "product", slug: "basalt-shell" }));
    const small = [...document.querySelectorAll(".nl-card--compact")];
    expect(small.length).toBeGreaterThan(0);
    // Contract 1.1: "Goes well with" is a slot of its own; Northline draws its small cards there.
    expect(small.every((c) => slotOf(c) === "product.related")).toBe(true);
  });

  it("draws About through page.text, and Privacy and Terms as the shop's own", async () => {
    await mount();
    await run(() => go({ view: "about" }));
    expect(slotOf(document.querySelector(".nl-help-body h1"))).toBe("page.text");
    expect(slotOf(document.querySelector(".nl-prose--text"))).toBe("page.text");
    expect(slotOf(document.querySelector(".nl-help-nav"))).toBeNull();
    await run(() => go({ view: "privacy" }));
    expect(slots()).not.toContain("page.text");
  });

  it("draws the shop's own header and footer on the checkout, and no other slot (contract 1.3)", async () => {
    await mount();
    await run(() => {
      const p = port.world.products.find((x) => x.slug === "wool-beanie")!;
      addToBasket(p, port.world.variants.find((v) => v.sku === "NL-BEA-MOS")!, 1, "shirt");
      go({ view: "checkout" });
    });
    expect(slots().sort()).toEqual(["footer", "header"]);
    expect(document.querySelector(".nl-header .nl-secure")).toBeNull();
    expect(slotOf(document.querySelector(".nl-footer"))).toBe("footer");
  });
});

describe("the announcement (N6)", () => {
  const announce = (on: boolean, text: string | null, link: string | null) => {
    port.world.base.settings.announcement = { on, text, link: checkTarget(link) };
  };

  it("draws nothing while it is off, which is the default", async () => {
    await mount();
    expect(document.querySelector(".nl-announce")).toBeNull();
    expect(slots()).not.toContain("announcement");
  });

  it("draws the owner's words above the header while it is on, with its link", async () => {
    announce(true, "Free shipping this weekend", "category:packs");
    await mount();
    const line = document.querySelector(".nl-announce");
    expect(slotOf(line)).toBe("announcement");
    expect(line!.textContent).toContain("Free shipping this weekend");
    expect(document.querySelector<HTMLAnchorElement>(".nl-announce-link")!.getAttribute("href")).toBe("/shop/packs");
    // Above the header, outside it.
    const order = [...document.querySelectorAll("[data-slot]")].map((el) => el.getAttribute("data-slot"));
    expect(order.indexOf("announcement")).toBeLessThan(order.indexOf("header"));
  });

  it("draws an outside address as itself, and no link at all for one the shop refused", async () => {
    announce(true, "Our winter catalogue", "https://example.com/catalogue");
    await mount();
    const link = document.querySelector<HTMLAnchorElement>(".nl-announce-link")!;
    expect(link.getAttribute("href")).toBe("https://example.com/catalogue");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    act(() => root?.unmount());
    host?.remove();
    announce(true, "Our winter catalogue", "javascript:alert(1)");
    await mount();
    expect(document.querySelector(".nl-announce")).not.toBeNull();
    expect(document.querySelector(".nl-announce-link")).toBeNull();
  });

  it("is on with no words: nothing is drawn", async () => {
    announce(true, "   ", null);
    await mount();
    expect(document.querySelector(".nl-announce")).toBeNull();
  });

  it("is drawn on the checkout too, above its header", async () => {
    announce(true, "Free shipping this weekend", null);
    await mount();
    await run(() => {
      const p = port.world.products.find((x) => x.slug === "wool-beanie")!;
      addToBasket(p, port.world.variants.find((v) => v.sku === "NL-BEA-MOS")!, 1, "shirt");
      go({ view: "checkout" });
    });
    expect(slotOf(document.querySelector(".nl-announce"))).toBe("announcement");
  });

  it("is read from the settings row, its words capped and its link checked", () => {
    const rows = { settings: [{ id: 1, shop_name: "Northline", announcement_on: 1, announcement_text: "x".repeat(250), announcement_link: "http://example.com" }], categories: [], regions: [], zones: [], services: [], offers: [], closures: [], giftAmounts: [], sizeGuides: [], options: [] };
    const read = baseFrom(rows).settings.announcement;
    expect(read.on).toBe(true);
    expect(read.text).toHaveLength(200);
    expect(read.link).toBeNull();
    expect(baseFrom({ ...rows, settings: [{ id: 1, announcement_link: "mailto:hello@example.com" }] }).settings.announcement).toEqual({ on: false, text: null, link: "mailto:hello@example.com" });
  });
});

describe("the hosts' pop-ups", () => {
  it("opens the menu sheet outside the header slot", async () => {
    await mount(true);
    const button = document.querySelector<HTMLElement>('.nl-narrow[aria-haspopup="dialog"]');
    expect(slotOf(button)).toBe("header");
    await run(() => button!.click());
    const sheet = document.querySelector(".nl-menu");
    expect(sheet).not.toBeNull();
    expect(slotOf(sheet)).toBeNull();
  });

  it("shuts the menu sheet when one of its links changes the screen", async () => {
    await mount(true);
    await run(() => document.querySelector<HTMLElement>('.nl-narrow[aria-haspopup="dialog"]')!.click());
    const gift = [...document.querySelectorAll<HTMLAnchorElement>(".nl-menu a")].find((a) => a.getAttribute("href") === "/gift-cards");
    expect(gift).toBeDefined();
    await run(() => gift!.click());
    expect(document.querySelector(".nl-menu")).toBeNull();
    expect(location.pathname).toBe("/gift-cards");
  });

  it("offers gift cards and help after the categories on a wide screen too, as the phone's menu does", async () => {
    await mount();
    const nav = document.querySelector(".nl-nav");
    expect(slotOf(nav)).toBe("header");
    const hrefs = [...nav!.querySelectorAll("a")].map((a) => a.getAttribute("href"));
    expect(hrefs.slice(-2)).toEqual(["/gift-cards", "/help/shipping"]);
  });

  it("shows the search as an icon on a wide screen, whose field opens outside the header slot and closes on Escape", async () => {
    await mount();
    const button = document.querySelector<HTMLButtonElement>(".nl-search-host > button");
    expect(slotOf(button)).toBe("header");
    expect(button?.getAttribute("aria-label")).toBe("Search");
    expect(document.querySelector(".nl-search-layer")).toBeNull();
    await run(() => button!.click());
    const layer = document.querySelector(".nl-search-layer");
    // Outside every slot, as the menu sheet and the basket drawer: a skin's header neither clips it nor stacks over it.
    expect(slotOf(layer)).toBeNull();
    const field = layer?.querySelector<HTMLInputElement>('form[role="search"] input') ?? null;
    expect(field).not.toBeNull();
    expect(document.activeElement).toBe(field);
    expect(button?.getAttribute("aria-expanded")).toBe("true");
    await run(() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })));
    expect(document.querySelector(".nl-search-layer")).toBeNull();
    expect(document.activeElement).toBe(button);
  });

  it("shows sign-in as the user icon alone, its words for a reader", async () => {
    await mount();
    const link = document.querySelector<HTMLAnchorElement>('a.nl-icon-btn[href="/sign-in"]');
    expect(slotOf(link)).toBe("header");
    expect(link?.getAttribute("aria-label")).toBe("Sign in");
    expect(link?.textContent).toBe("");
  });

  it("opens the basket drawer outside the header slot", async () => {
    await mount();
    const button = document.querySelector<HTMLElement>(".nl-basket-btn");
    expect(slotOf(button)).toBe("header");
    await run(() => button!.click());
    const drawer = document.querySelector(".nl-drawer");
    expect(drawer).not.toBeNull();
    expect(slotOf(drawer)).toBeNull();
  });

  it("opens the sign-in sheet outside every slot", async () => {
    await mount();
    await run(() => openSignIn(true));
    const sheet = document.querySelector('[role="dialog"]');
    expect(sheet).not.toBeNull();
    expect(slotOf(sheet)).toBeNull();
  });

  it("places the footer's hosts in the footer: the newsletter box and the two menus", async () => {
    await mount();
    expect(slotOf(document.querySelector("#nl-news-email"))).toBe("footer");
    expect([...document.querySelectorAll(".nl-pref-select, .nl-seg")].map(slotOf)).toEqual(["footer", "footer"]);
  });
});

describe("the legal band (N8)", () => {
  const band = () => document.querySelector<HTMLElement>("[data-kit-band]");

  it("draws Privacy and Terms after the footer, outside every slot", async () => {
    await mount();
    expect(band()).not.toBeNull();
    expect(slotOf(band())).toBeNull();
    expect(band()!.getAttribute("aria-label")).toBe("Legal");
    // OS-L: the legal notice, terms, privacy and shipping; the EU parts are off in Northline's US sample.
    expect([...band()!.querySelectorAll("a")].map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      ["Legal notice", "/legal-notice"],
      ["Terms", "/terms"],
      ["Privacy", "/privacy"],
      ["Shipping & returns", "/help/shipping"],
    ]);
    const footer = document.querySelector('[data-slot="footer"]')!;
    expect(footer.compareDocumentPosition(band()!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("draws on the checkout too, after its footer", async () => {
    await mount();
    await run(() => {
      const p = port.world.products.find((x) => x.slug === "wool-beanie")!;
      addToBasket(p, port.world.variants.find((v) => v.sku === "NL-BEA-MOS")!, 1, "shirt");
      go({ view: "checkout" });
    });
    expect(band()).not.toBeNull();
    const footer = document.querySelector('[data-slot="footer"]')!;
    expect(footer.compareDocumentPosition(band()!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe("the hosts' registry", () => {
  it("holds exactly the contract's hosts", () => {
    expect(Object.keys(HOSTS).sort()).toEqual([...HOST_IDS].sort());
  });

  it("lets a slot place only its own hosts", () => {
    for (const [slot, hosts] of Object.entries(SLOT_HOSTS)) {
      expect(SLOT_IDS as readonly string[]).toContain(slot);
      for (const h of hosts!) expect(HOST_IDS as readonly string[]).toContain(h);
    }
    expect(SLOT_HOSTS.header).toEqual(["search", "basket", "account", "menu", "nav"]);
    expect(SLOT_HOSTS.footer).toEqual(["news", "language", "theme", "legal"]);
  });
});

describe("routes and targets", () => {
  it("resolves every fixed route, a category and a product", () => {
    expect(placeOfRoute("home")).toEqual({ view: "home" });
    expect(placeOfRoute("new")).toEqual({ view: "shop", slug: "new" });
    expect(placeOfRoute("sign-in")).toEqual({ view: "signIn" });
    expect(placeOfRoute("category:packs")).toEqual({ view: "shop", slug: "packs" });
    expect(placeOfRoute("product:basalt-shell")).toEqual({ view: "product", slug: "basalt-shell" });
    expect(placeOfRoute("checkout")).toBeNull();
    expect(placeOfRoute("product:../x")).toBeNull();
    expect(placeOfRoute("category:")).toBeNull();
  });

  it("takes a route id, an https: address or a mailto: address, and nothing else", () => {
    expect(checkTarget("gift-cards")).toBe("gift-cards");
    expect(checkTarget(" product:basalt-shell ")).toBe("product:basalt-shell");
    expect(checkTarget("https://example.com/sale")).toBe("https://example.com/sale");
    expect(checkTarget("mailto:hello@example.com")).toBe("mailto:hello@example.com");
    for (const bad of ["http://example.com", "javascript:alert(1)", "/shop", "//evil.example", "https://", "https://user:pw@example.com", "mailto:nobody", "data:text/html,x", "tel:+15551234", "shop now", "", null]) expect(checkTarget(bad), String(bad)).toBeNull();
    expect(checkTarget("tel:+15551234", { tel: true })).toBe("tel:+15551234");
  });

  it("turns the shop's texts into rich text, a paragraph per blank line", () => {
    expect(richOf("One.\n\nTwo\nlines.\n\n\n")).toEqual([{ p: [{ text: "One." }] }, { p: [{ text: "Two\nlines." }] }]);
    expect(richOf(null)).toEqual([]);
  });
});
