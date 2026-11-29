// @vitest-environment jsdom
/**
 * THE SHOP'S SLOTS AND HOSTS, AS A SKIN WILL MEET THEM.
 *
 * Plan 83 (OS-A1) cuts the shop's chrome into slots drawn from typed props,
 * with the shop's own controls (hosts) placed in them. What this holds:
 *
 *   - every slot draws where it did, inside its `[data-slot]` wrapper, and
 *     the checkout draws none (N3);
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

  it("draws the listing's cards through the card slot, and a product's own small cards outside it", async () => {
    await mount();
    await run(() => go({ view: "shop" }));
    const cards = [...document.querySelectorAll(".nl-grid .nl-card")];
    expect(cards.length).toBeGreaterThan(0);
    expect(cards.every((c) => slotOf(c) === "product.card")).toBe(true);
    await run(() => go({ view: "product", slug: "basalt-shell" }));
    const small = [...document.querySelectorAll(".nl-card--compact")];
    expect(small.length).toBeGreaterThan(0);
    // A product's page is a rules screen: only header and footer draw as slots (N4).
    expect(small.every((c) => slotOf(c) === null)).toBe(true);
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

  it("draws no slot on the checkout: its own reduced header, no footer (N3)", async () => {
    await mount();
    await run(() => {
      const p = port.world.products.find((x) => x.slug === "wool-beanie")!;
      addToBasket(p, port.world.variants.find((v) => v.sku === "NL-BEA-MOS")!, 1, "shirt");
      go({ view: "checkout" });
    });
    expect(slots()).toEqual([]);
    expect(document.querySelector(".nl-header .nl-secure")).not.toBeNull();
    expect(document.querySelector(".nl-footer")).toBeNull();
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
    expect([...document.querySelectorAll(".nl-pref-select")].map(slotOf)).toEqual(["footer", "footer"]);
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
    expect(SLOT_HOSTS.footer).toEqual(["news", "language", "theme"]);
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
