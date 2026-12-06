// @vitest-environment jsdom
/**
 * THE OWNER'S THEME, AS THE SHOP DRAWS IT (plan 84 §1c, A4).
 *
 * The shop is mounted against the stand-in for Adminium (`testing.ts`) with
 * the owner's columns on its settings row (`look`), and drawn as a shopper
 * sees it:
 *
 *   - with nothing set, the shop is drawn exactly as before: no line under
 *     the name, the shop's own order of sections, no footer lines or links,
 *     no sheet on the page;
 *   - the line under the name, the home page's sections in the owner's order
 *     (a hidden hero leaving the page its one heading, read), the hero
 *     picture with its words, the footer's contact lines in the address
 *     line's place and the owner's links above the bottom row, in Outfitter
 *     and handed to a skin as its props;
 *   - the announcement in a named landmark of its own, its link in the
 *     owner's words;
 *   - the theme held and set as one sheet, taken away with the shop; the
 *     contract button keeps the shop's own look whatever the owner's accent
 *     (CD32, `contractButtonProblems`);
 *   - a skin preview's values over the live row, with the band's "Make it
 *     live" and "Close preview";
 *
 * each swept by axe as the shop's own a11y suites sweep theirs.
 */
import { contractButtonProblems } from "@adminiumjs/skin-kit/testing";
import axe from "axe-core";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "../i18n/index.tsx";
import { resetCheckout } from "./checkout.ts";
import { setLeave, setOrderReader } from "./pay.ts";
import { showPreview, stopPreview } from "./preview.ts";
import ShopApp from "./ShopApp.tsx";
import { addToBasket, go, resetShop } from "./store.ts";
import { fakePort, type FakePort } from "./testing.ts";
import { resetHosts } from "./skin/hosts.tsx";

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

async function mount(path = "/"): Promise<void> {
  localStorage.setItem("northline-locale", "en-US");
  window.matchMedia = ((query: string) => ({ matches: false, media: query, addEventListener: () => {}, removeEventListener: () => {} })) as unknown as typeof window.matchMedia;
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

async function unmount(): Promise<void> {
  await act(async () => root?.unmount());
  root = null;
  host?.remove();
  host = null;
}

const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector);
const $$ = <T extends HTMLElement = HTMLElement>(selector: string) => [...document.querySelectorAll<T>(selector)];
const words = (el: Element | null) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();
const slots = () => $$("[data-slot]").map((el) => el.dataset["slot"]);
const settings = () => port.world.base.settings;
const click = async (el: HTMLElement | null) => {
  await act(async () => el!.click());
  await settle();
};

async function sweep(): Promise<string[]> {
  const result = await axe.run(document.body, AXE);
  return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
}

/** The owner's theme sheet on the page now, as text; empty without one. */
function brandSheet(): string {
  const adopted = (document as Document & { adoptedStyleSheets?: CSSStyleSheet[] }).adoptedStyleSheets ?? [];
  const fromAdopted = adopted.map((s) => [...s.cssRules].map((r) => r.cssText).join("\n")).join("\n");
  return [fromAdopted, ...$$('style[data-brand="shop"]').map((s) => s.textContent ?? "")].join("\n").trim();
}

const THEME = {
  tagline: "Rain-ready gear from Portland",
  accent: "#2f6f4f",
  page_bg: "#f3efe6",
  shape: "round",
  home_sections: "featured,hero,new,categories,story,-benefits",
  footer_contact: "1400 NW Kearney St, Portland\nhello@northline.example",
  footer_links: "Instagram https://instagram.com/northline\nMySpace https://myspace.com/northline",
  hero_picture_alt: "A shell drying on a line",
  announcement_link_label: "See the shells",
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
  stopPreview();
});

afterEach(async () => {
  await unmount();
  stopPreview();
  vi.useRealTimers();
  localStorage.clear();
  delete document.documentElement.dataset["skin"];
});

describe("a shop that sets nothing", () => {
  it("is drawn as it always was", async () => {
    await mount();
    expect($(".nl-brand-tagline")).toBeNull();
    expect(slots().filter((s) => s?.startsWith("home."))).toEqual(["home.hero", "home.new", "home.featured", "home.categories", "home.story", "home.benefits"]);
    expect($(".nl-footer-own")).toBeNull();
    expect($(".nl-footer-contact")).toBeNull();
    expect(words($(".nl-footer-base-row"))).toContain("1400 NW Kearney St");
    expect(brandSheet()).toBe("");
    expect($(".nl-preview")).toBeNull();
  });
});

describe("the owner's theme in Outfitter", () => {
  beforeEach(() => {
    Object.assign(settings(), { look: THEME, heroPictureUrl: "data:image/png;base64,hero" });
  });

  it("draws the line under the name, the sections in the owner's order, the hero picture and the footer's own", async () => {
    await mount();
    expect(words($(".nl-header .nl-brand-tagline"))).toBe("Rain-ready gear from Portland");
    expect(slots().filter((s) => s?.startsWith("home."))).toEqual(["home.featured", "home.hero", "home.new", "home.categories", "home.story"]);
    const pic = $<HTMLImageElement>(".nl-hero-pic img")!;
    expect([pic.getAttribute("src"), pic.getAttribute("alt")]).toEqual(["data:image/png;base64,hero", "A shell drying on a line"]);
    // Contact in the address line's place, an address of its own linked; the owner's links above the bottom row.
    const contact = $(".nl-footer-base-row .nl-footer-contact")!;
    expect(words(contact)).toBe("1400 NW Kearney St, Portland · hello@northline.example");
    expect(contact.querySelector("a")?.getAttribute("href")).toBe("mailto:hello@northline.example");
    expect(words($(".nl-footer-base-row"))).not.toContain("Suite 210");
    expect($$(".nl-footer-own a").map((a) => [words(a), a.getAttribute("href")])).toEqual([["Instagram", "https://instagram.com/northline"]]);
    expect($(".nl-footer-own")!.compareDocumentPosition($(".nl-footer-base")!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(words($(".nl-footer-tagline"))).toBe("Rain-ready gear from Portland");
    expect(await sweep()).toEqual([]);
  });

  it("sets the theme held, as one sheet, and takes it away with the shop", async () => {
    await mount();
    const sheet = brandSheet();
    expect(sheet).toContain("--accent: #2f6f4f");
    expect(sheet).toContain("--radius-card: 24px");
    for (const name of ["--accent-light", "--accent-dark", "--app-contract-bg", "--app-font-text"]) expect(sheet).not.toContain(`${name}:`);
    await unmount();
    expect(brandSheet()).toBe("");
  });

  it("keeps the shop's own heading when the owner hides the hero: the shop's name, read", async () => {
    settings().look = { ...THEME, home_sections: "-hero" };
    await mount();
    expect(slots()).not.toContain("home.hero");
    expect($$("main h1").map((h) => [h.className, words(h)])).toEqual([["nl-sr", settings().name]]);
    expect(await sweep()).toEqual([]);
  });

  it("keeps the contract button in the shop's own look, whatever the owner's accent (CD32)", async () => {
    await mount();
    await act(async () => {
      addToBasket(port.world.products.find((p) => p.slug === "wool-beanie")!, port.world.variants.find((v) => v.sku === "NL-BEA-MOS")!, 1, "shirt");
      go({ view: "checkout" });
    });
    await settle();
    expect(contractButtonProblems(document)).toEqual([]);
    expect(brandSheet()).not.toMatch(/--app-contract-|--accent-light|--accent-dark/);
  });
});

describe("the owner's theme in a built-in skin", () => {
  it("hands the skin the line under the name, the footer's contact lines and links, and the pictures as props", async () => {
    Object.assign(settings(), { skin: "fieldkit", look: { ...THEME, skin: "fieldkit" }, heroPictureUrl: "data:image/png;base64,hero", storyPictureUrl: "data:image/png;base64,story" });
    await mount();
    expect(document.documentElement.dataset["skin"]).toBe("fieldkit");
    expect(words($('[data-slot="header"] .fk-brand-tagline'))).toBe("Rain-ready gear from Portland");
    const footer = $('[data-slot="footer"]')!;
    expect(words(footer)).toContain("hello@northline.example");
    expect([...footer.querySelectorAll("a")].map((a) => a.getAttribute("href"))).toContain("https://instagram.com/northline");
    expect($('[data-slot="home.hero"] img')?.getAttribute("src")).toBe("data:image/png;base64,hero");
    expect($('[data-slot="home.story"] img')?.getAttribute("src")).toBe("data:image/png;base64,story");
    expect(await sweep()).toEqual([]);
  });
});

describe("the announcement", () => {
  it("is a named landmark of its own, its link in the owner's words, else the shop's own", async () => {
    Object.assign(settings(), { announcement: { on: true, text: "Autumn shells are in", link: "category:clothing" }, look: { announcement_link_label: "See the shells" } });
    await mount();
    const region = $('aside[aria-label="Announcement"]')!;
    expect(region.querySelector('[data-slot="announcement"]')).not.toBeNull();
    expect(words(region.querySelector(".nl-announce-link"))).toBe("See the shells");
    expect(await sweep()).toEqual([]);
    await unmount();
    settings().look = {};
    await mount();
    expect(words($(".nl-announce-link"))).toBe("Find out more");
  });
});

describe("a skin preview", () => {
  it("draws the unsaved values over the live shop, marked, with Make it live and Close preview", async () => {
    const live = vi.fn(async () => true);
    const close = vi.fn();
    await mount();
    await act(async () => showPreview({ skin: "fieldkit", tagline: "Not live yet", accent: "nonsense", css: "body{}" }, { makeLive: live, close }));
    await settle();
    const band = $('[role="region"][aria-label="Preview: not live"]')!;
    expect(words(band)).toContain("Customers still see the live shop.");
    expect(document.documentElement.dataset["skin"]).toBe("fieldkit");
    expect(words($('[data-slot="header"] .fk-brand-tagline'))).toBe("Not live yet");
    // Read through the same checks as a saved row: a value that fails is left as saved.
    expect(brandSheet()).toBe("");
    expect(await sweep()).toEqual([]);
    await click([...band.querySelectorAll("button")].find((b) => words(b) === "Make it live")!);
    expect(live).toHaveBeenCalledTimes(1);
    expect(words(band.querySelector('[role="status"]'))).toBe("It is live. Customers see it now.");
    await click([...band.querySelectorAll("button")].find((b) => words(b) === "Close preview")!);
    expect(close).toHaveBeenCalledTimes(1);
  });
});
