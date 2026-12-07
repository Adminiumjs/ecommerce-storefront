// @vitest-environment jsdom
/**
 * THE OWNER'S PAGES INSIDE THE SHOP (plan 84 §1c, A5): a Landing page the
 * owner made on the dashboard, at `/pages/<address>` inside the shop's own
 * header and footer.
 *
 *   - the address: `pages/<address>` both ways, held to the kit's rule (its
 *     reserved words too), the route id `page:<address>` a slot links with,
 *     the surface's path parameter and the skin contract all saying `/pages/`;
 *   - the read: only the two same-host paths the config names, with the
 *     page's own cookies and never cached, the kit's served document only;
 *     a draft, a page switched off and one never made are one answer;
 *   - the store: the list, each page read once, all read again when asked;
 *   - the screen: a live page drawn by the kit inside the header and footer,
 *     its title in the tab, named in the nav, the phone's menu and the
 *     footer's About column after the shop's own places; a draft, an unmade
 *     address and a shop with no Landing pages add-on are the 404; with no
 *     Landing page there, a skin package's own page of that address; none of
 *     it behind a surface's gate. Swept by axe.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { PAGE_ADDRESS_RE, validateSkin, type SkinPackage } from "@adminiumjs/skin-kit";
import axe from "axe-core";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "../i18n/index.tsx";
import { SURFACE_NAV, SURFACE_PARAMS } from "../surface-nav.ts";
import { AdminiumShop } from "./door.ts";
import { PAGE_ADDRESS, PAGES_PREFIX } from "./nav.ts";
import { forgetPages, pageRead, readPage, readPageList, resetPages, usePages } from "./pages.ts";
import { ownerPages, pageEntry, pagesOf, readPages, servedPage, type ServedPage } from "./pages-read.ts";
import { pathOf, placeOf } from "./route.ts";
import { readShop } from "./served.ts";
import ShopApp from "./ShopApp.tsx";
import { CONTRACT, FREE, SKIN } from "./skin/kit.tsx";
import { useHosts } from "./skin/hosts.tsx";
import { pageRoute, placeOfRoute } from "./skin/routes.ts";
import { go, resetShop, useShop } from "./store.ts";
import { fakePort, type FakePort } from "./testing.ts";

/** The kit's loader, held: a test wears a checked package as the kit's start-up would after loading it. */
const loader = vi.hoisted(() => ({ outcome: null as unknown }));
vi.mock("@adminiumjs/skin-kit/loader", async (original) => ({
  ...(await original<typeof import("@adminiumjs/skin-kit/loader")>()),
  loadSkin: () => Promise.resolve(loader.outcome),
  applySkin: () => () => undefined,
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const STORY: ServedPage = {
  v: 1,
  title: "Our story",
  description: "How a gear shop in Portland began.",
  language: "en-US",
  blocks: [
    { id: "hero", kind: "hero", heading: "Our story", text: "A small gear shop in Portland." },
    { id: "h", kind: "heading", text: "Gear we use ourselves" },
    { id: "t", kind: "text", text: "We test every shell.\n\nWe answer every e-mail." },
    { id: "f", kind: "features", title: "How we work", items: [{ icon: "truck", heading: "Sent from Portland", text: "Within one business day." }] },
    { id: "b", kind: "button", label: "Come and see us", link: { kind: "page", key: "visiting" } },
  ],
};
const VISITING: ServedPage = { v: 1, title: "Visiting", description: "Where we are.", language: "en-US", blocks: [{ id: "h", kind: "heading", text: "Come and try a shell on" }] };

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

// ── the address ─────────────────────────────────────────────────────────────

describe("an owner's page's address", () => {
  it("is pages/<address> both ways, an address the kit would not give a page the 404", () => {
    expect(placeOf("pages/our-story")).toEqual({ view: "page", address: "our-story" });
    expect(pathOf({ view: "page", address: "our-story" })).toBe("pages/our-story");
    expect(placeOf(pathOf({ view: "page", address: "summer-2026" }))).toEqual({ view: "page", address: "summer-2026" });
    for (const bad of ["pages/Our-Story", "pages/-x", "pages/a_b", "pages/sign-in", "pages/login", "pages", "pages/a/b", "pages/%2e%2e"]) expect(placeOf(bad).view, bad).toBe("missing");
  });

  it("is the route id page:<address> a slot links with, followed by the shop's router", () => {
    expect(pageRoute("our-story")).toBe("page:our-story");
    expect(placeOfRoute("page:our-story")).toEqual({ view: "page", address: "our-story" });
    for (const bad of ["page:", "page:Our", "page:../terms", "page:sign-in", "page:a b"]) expect(placeOfRoute(bad), bad).toBeNull();
  });

  it("is the kit's rule, the surface's path parameter and the skin contract's prefix, all one", () => {
    expect(PAGE_ADDRESS.source).toBe(PAGE_ADDRESS_RE.source);
    const param = SURFACE_PARAMS.find((p) => p.id === "page")!;
    expect(param).toMatchObject({ path: PAGES_PREFIX, view: "page", side: "customer" });
    expect(param.rest.source).toBe(PAGE_ADDRESS_RE.source);
    expect(placeOf(`${param.path}/our-story`).view).toBe(param.view);
    // The sidebar offers no page: the parameter has no row in surface.json.
    expect(SURFACE_NAV.some((e) => e.path.startsWith(PAGES_PREFIX))).toBe(false);
    expect((CONTRACT as unknown as { kit: string; pages?: { prefix: string } }).kit).toBe("1.2");
    expect((CONTRACT as unknown as { pages?: { prefix: string } }).pages).toEqual({ prefix: `/${PAGES_PREFIX}/` });
  });

  it("is a free screen a skin may dress", () => {
    expect(FREE).toContain("page");
    expect(SKIN.screenOf("page")).toBe("free");
    expect(CONTRACT.screens.rules).not.toContain("page");
  });
});

// ── the read ────────────────────────────────────────────────────────────────

describe("reading the owner's pages", () => {
  const AT = { base: "/apps/ecommerce-shop/customer/_pages/", list: "/apps/ecommerce-shop/customer/_pages/index.json" };

  it("takes the config's pages only as two paths on the shop's own host", () => {
    expect(pagesOf(AT)).toEqual(AT);
    for (const bad of [null, "x", [], { base: "//evil.test/_pages/", list: "/i.json" }, { base: "https://evil.test/_pages/", list: "/i.json" }, { base: "/_pages", list: "/i.json" }, { base: "/_pages/", list: "//evil.test/i.json" }, { base: "/_pages/", list: "/i.json?x=1" }, { base: "/a b/", list: "/i.json" }, { base: "/_pages\\/", list: "/i.json" }, { base: "/_pages/" }]) {
      expect(pagesOf(bad), JSON.stringify(bad)).toBeNull();
    }
  });

  it("names an entry only with an address a page may have and a title, and takes the kit's served document only", () => {
    expect(pageEntry({ address: "our-story", title: " Our story ", language: "en-US" })).toEqual([{ address: "our-story", title: "Our story", language: "en-US" }]);
    expect(pageEntry({ address: "Our Story", title: "x" })).toEqual([]);
    // A word the kit keeps for a shop's own pages (its returns, its terms, its sign-in) is never one of the owner's.
    expect(pageEntry({ address: "returns", title: "Returns" })).toEqual([]);
    expect(pageEntry({ address: "our-story", title: " " })).toEqual([]);
    expect(servedPage(STORY)).toEqual(STORY);
    for (const bad of [null, [], { ...STORY, v: 2 }, { ...STORY, blocks: "x" }, { ...STORY, title: 1 }, { ...STORY, language: 4 }]) expect(servedPage(bad)).toBeNull();
  });

  it("reads with the page's own cookies, never cached, and a failure, a refusal or a draft is none", async () => {
    const asked: [string, RequestInit | undefined][] = [];
    let answer: () => Response | Promise<Response> = () => json({ pages: [{ address: "our-story", title: "Our story", language: "en-US" }, { address: "BAD", title: "x" }] });
    const fetchImpl = (async (url: string, init?: RequestInit) => {
      asked.push([url, init]);
      return answer();
    }) as unknown as typeof fetch;
    const read = readPages(AT, fetchImpl);
    expect(await read.list()).toEqual([{ address: "our-story", title: "Our story", language: "en-US" }]);
    expect(asked[0]).toEqual([AT.list, { credentials: "same-origin", cache: "no-store" }]);
    answer = () => json(STORY);
    expect(await read.page("our-story")).toEqual(STORY);
    expect(asked[1]![0]).toBe(`${AT.base}our-story`);
    // A draft, a page switched off and one never made: one same 404.
    answer = () => json({ error: { code: "NOT_FOUND" } }, 404);
    expect(await read.page("winter-guide")).toBeNull();
    expect(await read.list()).toEqual([]);
    answer = () => Promise.reject(new Error("offline"));
    expect(await read.list()).toEqual([]);
    expect(await read.page("our-story")).toBeNull();
    answer = () => new Response("<!doctype html>", { status: 200 });
    expect(await read.page("our-story")).toBeNull();
    // An address no page may have is never asked for.
    const before = asked.length;
    expect(await read.page("../terms")).toBeNull();
    expect(asked.length).toBe(before);
  });

  it("names the Landing pages in Adminium's order, then a skin's own at any other address", () => {
    const landing = [
      { address: "our-story", title: "Our story", language: "en-US" },
      { address: "visiting", title: "Visiting", language: "en-US" },
    ];
    const skin = [
      { address: "lookbook", title: "Lookbook" },
      { address: "our-story", title: "The skin's story" },
    ];
    expect(ownerPages(landing, skin)).toEqual([
      { address: "our-story", title: "Our story" },
      { address: "visiting", title: "Visiting" },
      { address: "lookbook", title: "Lookbook" },
    ]);
  });

  it("carries the config's pages to the door, and the door reads none where the config named none", async () => {
    const config = (pages: unknown) =>
      readShop({ hosted: true, base: "/apps/ecommerce-shop/customer/", baked: {}, fetchImpl: async () => json({ baseUrl: "https://shop.example.test", publishableKey: "pk_shop", pages }) });
    expect(await config(AT)).toMatchObject({ pages: AT });
    expect(await config({ base: "https://evil.test/", list: "/x.json" })).not.toHaveProperty("pages");
    expect(await config(undefined)).not.toHaveProperty("pages");

    const asked: string[] = [];
    const fetchImpl = (async (url: string) => {
      asked.push(String(url));
      return String(url) === AT.list ? json({ pages: [{ address: "our-story", title: "Our story", language: "en-US" }] }) : json(STORY);
    }) as unknown as typeof fetch;
    const none = new AdminiumShop({ baseUrl: "https://shop.example", publishableKey: "pk_shop" }, { fetch: fetchImpl, humanCheck: false });
    expect(await none.landingPages()).toEqual([]);
    expect(await none.landingPage("our-story")).toBeNull();
    expect(asked).toEqual([]);
    const some = new AdminiumShop({ baseUrl: "https://shop.example", publishableKey: "pk_shop", pages: AT }, { fetch: fetchImpl, humanCheck: false });
    expect(await some.landingPages()).toEqual([{ address: "our-story", title: "Our story", language: "en-US" }]);
    expect(await some.landingPage("our-story")).toEqual(STORY);
    expect(asked).toEqual([AT.list, `${AT.base}our-story`]);
  });
});

// ── the store and the screen ────────────────────────────────────────────────

/** The fake shop with Landing pages served: `served` the live ones (null: no add-on); every read counted. */
function withPages(port: FakePort, served: ServedPage[] | null): FakePort & { reads: string[]; served: ServedPage[] | null } {
  const p = port as FakePort & { reads: string[]; served: ServedPage[] | null };
  p.reads = [];
  p.served = served;
  if (served === null) return p;
  const address = (page: ServedPage) => (page === STORY ? "our-story" : page === VISITING ? "visiting" : page.title.toLowerCase().replace(/\s+/g, "-"));
  Object.assign(p, {
    landingPages: async () => {
      p.reads.push("list");
      return (p.served ?? []).map((page) => ({ address: address(page), title: page.title, language: page.language ?? "" }));
    },
    landingPage: async (at: string) => {
      p.reads.push(at);
      const page = (p.served ?? []).find((pg) => address(pg) === at);
      return page === undefined ? null : structuredClone(page);
    },
  });
  return p;
}

let port: FakePort & { reads: string[]; served: ServedPage[] | null };
let root: Root | null = null;
let host: HTMLDivElement | null = null;

async function settle(times = 6): Promise<void> {
  for (let i = 0; i < times; i += 1) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(350);
    });
  }
}

async function mount(path = "/", narrow = false): Promise<void> {
  window.history.replaceState(null, "", path);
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

const AXE: axe.RunOptions = {
  runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] },
  rules: { "color-contrast": { enabled: false }, "target-size": { enabled: false } },
};
async function axeClean(): Promise<void> {
  const result = await axe.run(document.body, AXE);
  expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
}

const texts = (selector: string) => [...document.querySelectorAll(selector)].map((el) => el.textContent?.trim());
const footerColumn = (heading: string) => [...document.querySelectorAll(".nl-footer-col")].find((c) => c.querySelector("h2")?.textContent === heading) ?? null;

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  window.history.replaceState(null, "", "/");
  resetPages();
  port = withPages(fakePort(), [STORY, VISITING]);
  resetShop(port);
  document.title = "Northline";
});

afterEach(async () => {
  act(() => root?.unmount());
  root = null;
  host?.remove();
  vi.useRealTimers();
  localStorage.clear();
  useHosts.setState({ menu: false, search: false, query: "" });
  loader.outcome = null;
  SKIN.drop();
});

describe("the store", () => {
  it("holds the list, reads each page once while held, and reads it again once forgotten", async () => {
    await readPageList();
    expect(usePages.getState().list.map((p) => p.address)).toEqual(["our-story", "visiting"]);
    await readPage("our-story");
    await readPage("our-story");
    expect(pageRead(usePages.getState(), "our-story")).toEqual(STORY);
    await readPage("winter-guide");
    expect(pageRead(usePages.getState(), "winter-guide")).toBeNull();
    // An address no page may have is none at once, never asked for.
    await readPage("sign-in");
    expect(pageRead(usePages.getState(), "sign-in")).toBeNull();
    expect(port.reads).toEqual(["list", "our-story", "winter-guide"]);
    forgetPages();
    expect(pageRead(usePages.getState(), "our-story")).toBeUndefined();
    await readPage("our-story");
    expect(port.reads.at(-1)).toBe("our-story");
  });

  it("has no pages on a door that serves none", async () => {
    resetShop(withPages(fakePort(), null));
    await readPageList();
    await readPage("our-story");
    expect(usePages.getState().list).toEqual([]);
    expect(pageRead(usePages.getState(), "our-story")).toBeNull();
  });
});

describe("an owner's page in the shop", () => {
  it("draws a live page inside the shop's header and footer, its title in the tab, named in the nav and the footer", async () => {
    await mount("/pages/our-story");
    expect(useShop.getState().view).toBe("page");
    const page = document.querySelector("main#main .kit-page");
    expect(page).not.toBeNull();
    expect(page!.getAttribute("data-kit-page")).toBe("served");
    expect(page!.getAttribute("lang")).toBe("en-US");
    expect(document.querySelector("main#main h1")?.textContent).toBe("Our story");
    expect(document.querySelector("[data-slot='header'] .nl-header")).not.toBeNull();
    expect(document.querySelector("[data-slot='footer'] .nl-footer")).not.toBeNull();
    // A free screen: no rules mark on the main content.
    expect(document.querySelector("[data-kit-rules-main]")).toBeNull();
    expect(document.title).toBe("Our story — Northline");
    // The header's nav: the shop's own places, then the pages, in Adminium's order; this one marked.
    const nav = texts(".nl-header .nl-nav-item");
    expect(nav.slice(-4)).toEqual(["Gift cards", "Help", "Our story", "Visiting"]);
    const here = document.querySelector('.nl-header .nl-nav-item[aria-current="page"]');
    expect(here?.textContent).toBe("Our story");
    expect(here?.getAttribute("href")).toBe("/pages/our-story");
    // The footer's About column: the shop's own pages, then the owner's.
    const about = footerColumn("Northline");
    expect([...(about?.querySelectorAll("a") ?? [])].map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      ["About", "/about"],
      ["Privacy", "/privacy"],
      ["Terms", "/terms"],
      ["Our story", "/pages/our-story"],
      ["Visiting", "/pages/visiting"],
    ]);
    await axeClean();
  });

  it("follows the page's own button to another page, and the nav back to the shop, the tab's title following", async () => {
    await mount("/pages/our-story");
    const button = document.querySelector<HTMLAnchorElement>("a.kit-page-button");
    expect(button?.getAttribute("href")).toBe("/pages/visiting");
    await run(() => button!.click());
    expect(window.location.pathname).toBe("/pages/visiting");
    expect(document.querySelector("main#main .kit-page")?.textContent).toContain("Come and try a shell on");
    expect(document.title).toBe("Visiting — Northline");
    await run(() => go({ view: "home" }));
    expect(document.title).toBe("Northline");
  });

  it("names the pages in the phone's menu, after the shop's own places", async () => {
    await mount("/", true);
    await run(() => useHosts.setState({ menu: true }));
    const items = texts(".nl-menu .nl-menu-item");
    expect(items.slice(-3)).toEqual(["Sign in", "Our story", "Visiting"]);
    const story = [...document.querySelectorAll<HTMLAnchorElement>(".nl-menu .nl-menu-item")].find((a) => a.textContent === "Our story")!;
    await run(() => story.click());
    expect(useHosts.getState().menu).toBe(false);
    expect(useShop.getState().place).toEqual({ view: "page", address: "our-story" });
  });

  it("is the shop's own 404 for a draft and for an address nobody made, and names nothing it does not serve", async () => {
    await mount("/pages/winter-guide");
    expect(document.querySelector(".nl-missing-code")).not.toBeNull();
    expect(document.querySelector(".kit-page")).toBeNull();
    expect(document.title).toBe("Northline");
    expect(texts(".nl-header .nl-nav-item")).not.toContain("Winter guide");
    await axeClean();
  });

  it("is the 404 with no Landing pages add-on, and Outfitter's chrome names no page", async () => {
    resetShop(withPages(fakePort(), null));
    await mount("/pages/our-story");
    expect(document.querySelector(".nl-missing-code")).not.toBeNull();
    expect(texts(".nl-header .nl-nav-item").at(-1)).toBe("Help");
    expect([...(footerColumn("Northline")?.querySelectorAll("a") ?? [])].map((a) => a.textContent)).toEqual(["About", "Privacy", "Terms"]);
  });

  it("drops a page switched off once the tab is shown again", async () => {
    await mount("/");
    expect(texts(".nl-header .nl-nav-item")).toContain("Visiting");
    port.served = [STORY];
    await run(() => {
      Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(texts(".nl-header .nl-nav-item")).not.toContain("Visiting");
  });

  it("names no page and draws none behind a customer surface's gate", async () => {
    await mount("/");
    await run(() => useShop.setState({ gate: "sign-in" }));
    expect(texts(".nl-footer-link")).not.toContain("Our story");
    await run(() => go({ view: "page", address: "our-story" }));
    expect(document.querySelector(".kit-page")).toBeNull();
  });
});

describe("a skin package's own page", () => {
  const read = (path: string) => JSON.parse(readFileSync(join(__dirname, "..", "..", path), "utf8")) as Record<string, unknown>;

  /** Fernlight, for kit 1.1 and contract 1.4, with a page of its own at `lookbook` and one at `our-story`. */
  function pagedSkin(): SkinPackage {
    const skin = read("skins/fernlight/skin.json");
    skin["kit"] = "1.1";
    skin["of"] = { app: "ecommerce-shop", contract: "1.4" };
    skin["pages"] = {
      lookbook: { v: 1, title: "Lookbook", description: "This season's colours.", language: "en-US", blocks: [{ id: "h", kind: "heading", text: "The lookbook" }] },
      "our-story": { v: 1, title: "The skin's story", description: "Not the owner's.", language: "en-US", blocks: [{ id: "h", kind: "heading", text: "The skin's own story" }] },
    };
    const files = (read("skins/fernlight/manifest.json") as { addOn: { skin: { assets: string[] } } }).addOn.skin.assets;
    expect(validateSkin(skin, CONTRACT, { files }).problems).toEqual([]);
    return skin as unknown as SkinPackage;
  }

  async function wear(skin: SkinPackage): Promise<void> {
    const loaded = { config: { key: "local-paged-skin", version: "1.0.0", contract: skin.of.contract, kit: "1.1", base: "/skin/", files: {}, data: { path: "skin.json", integrity: "" } }, skin, tokens: {}, sheet: null, report: { css: [], problems: [] } };
    loader.outcome = { loaded };
    await SKIN.boot({ held: true });
  }

  it("draws the skin's page where no Landing page has the address, and the owner's Landing page where both have it", async () => {
    await wear(pagedSkin());
    await mount("/pages/lookbook");
    expect(document.querySelector("main#main .kit-page")?.getAttribute("data-kit-page")).toBe("skin");
    expect(document.querySelector("main#main .kit-page")?.textContent).toContain("The lookbook");
    await run(() => go({ view: "page", address: "our-story" }));
    expect(document.querySelector("main#main .kit-page")?.getAttribute("data-kit-page")).toBe("served");
    expect(document.querySelector("main#main .kit-page")?.textContent).not.toContain("The skin's own story");
  });
});
