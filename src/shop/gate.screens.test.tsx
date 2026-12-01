// @vitest-environment jsdom
/**
 * THE CUSTOMER SURFACE'S GATE, DRAWN (plan 84, after Maker's plan 83 F4),
 * EACH STATE UNDER AXE.
 *
 * The whole shop is mounted on a surface Adminium keeps from the visitor:
 * switched off ("closed", with the legal pages and "Cancel a contract" still
 * open), for invited customers only (the shop's own sign-in, by an e-mailed
 * code; the shop opens once Adminium lets them in), and signed in with an
 * address the shop has not invited ("ask the shop", or sign in with
 * another). A sign-in link opened on another surface's domain goes to that
 * surface's address. In English and in Arabic.
 */
import axe from "axe-core";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "../i18n/index.tsx";
import { resetAfter } from "./after.ts";
import { leaving } from "./gate.ts";
import type { ShopBase, ShopPort, ShopSurface, SurfaceGate } from "./port.ts";
import ShopApp from "./ShopApp.tsx";
import { resetShop, useShop } from "./store.ts";
import { fakePort, sampleWorld, type FakePort } from "./testing.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** Two rules are off because jsdom lays nothing out: colours over a layout, and the size of a box. */
const AXE: axe.RunOptions = {
  runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] },
  rules: { "color-contrast": { enabled: false }, "target-size": { enabled: false } },
};

const MEMBERS: ShopSurface = { id: "members", name: "Members", audience: "group", open: true, primary: "members.example.test" };
const TERMS = "These are the shop's own terms.";
const TOKEN = `SIGNIN${"0".repeat(40)}`;

let root: Root | null = null;
let host: HTMLDivElement | null = null;
let went: string[] = [];
const wasLeaving = leaving.to;

/** What every surface keeps open, as the fake answers it: the shop's settings, its address and its legal texts. */
function essentials(): ShopBase {
  const own = sampleWorld().base;
  return {
    ...own,
    settings: { ...own.settings, euOn: true, email: "desk@northline.example", terms: TERMS, withdrawalInfo: "Fourteen days.", legalNotice: "Northline LLC, Portland" },
    categories: [],
    regions: [],
    zones: [],
    services: [],
    offers: [],
    closures: [],
    giftAmounts: [],
    sizeGuides: [],
    facets: [],
  };
}

/**
 * The fake shop on a surface: Adminium refuses its first reads with `refuse()`'s gate (or not at all), and the
 * invited addresses get in once signed in. Every read is counted.
 */
function surfacePort(surface: ShopSurface, refuse: (port: FakePort) => SurfaceGate | null): FakePort & { asked: string[] } {
  const port = fakePort() as FakePort & { asked: string[] };
  const own = port.base.bind(port);
  let tell: ((gate: SurfaceGate) => void) | null = null;
  port.asked = [];
  Object.assign(port, {
    surface: () => surface,
    onSurfaceRefused: (listener: typeof tell) => {
      tell = listener;
    },
    base: async () => {
      port.asked.push("base");
      const gate = refuse(port);
      if (gate === null) return own();
      tell?.(gate);
      throw new Error(`refused: ${gate}`);
    },
    essentials: async () => {
      port.asked.push("essentials");
      return essentials();
    },
  } satisfies Partial<ShopPort>);
  return port;
}

async function settle(times = 6): Promise<void> {
  for (let i = 0; i < times; i += 1) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(100);
    });
  }
}

async function mount(locale: "en-US" | "ar-EG", path = "/"): Promise<void> {
  localStorage.setItem("northline-locale", locale);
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

const text = () => (document.body.textContent ?? "").replace(/\s+/g, " ");
const gateTitle = () => document.querySelector("#nl-gate-title")?.textContent ?? null;
const click = async (el: Element | null | undefined) => {
  expect(el).toBeTruthy();
  await act(async () => (el as HTMLElement).click());
  await settle();
};
const button = (label: string) => [...document.querySelectorAll<HTMLButtonElement>("button")].find((b) => b.textContent?.replace(/\s+/g, " ").trim() === label);
const type = async (selector: string, value: string) => {
  const el = document.querySelector<HTMLInputElement>(selector);
  expect(el, selector).not.toBeNull();
  const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value")!.set!;
  await act(async () => {
    setter.call(el, value);
    el!.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await settle(1);
};
const paste = async (selector: string, value: string) => {
  const el = document.querySelector<HTMLInputElement>(selector)!;
  const event = new Event("paste", { bubbles: true, cancelable: true });
  Object.defineProperty(event, "clipboardData", { value: { getData: () => value } });
  await act(async () => {
    el.dispatchEvent(event);
  });
  await settle(1);
};
const submit = async (selector: string) => {
  const form = document.querySelector<HTMLFormElement>(selector);
  expect(form, selector).not.toBeNull();
  await act(async () => {
    form!.requestSubmit();
  });
  await settle();
};

async function sweep(label: string): Promise<void> {
  vi.useRealTimers();
  const result = await axe.run(document, AXE);
  vi.useFakeTimers({ shouldAdvanceTime: true });
  expect(result.passes.length, `${label}: axe examined nothing`).toBeGreaterThan(0);
  expect(
    result.violations.filter((v) => v.nodes.length > 0).map((v) => `${v.id} (${v.impact ?? "?"}): ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`),
    label,
  ).toEqual([]);
  expect(document.querySelectorAll("main").length, `${label}: one main`).toBe(1);
  expect(document.querySelectorAll("h1").length, `${label}: one h1`).toBe(1);
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  sessionStorage.clear();
  localStorage.clear();
  window.scrollTo = () => {};
  resetAfter(null);
  went = [];
  leaving.to = (url) => void went.push(url);
});
afterEach(async () => {
  await act(async () => root?.unmount());
  root = null;
  host?.remove();
  leaving.to = wasLeaving;
  vi.useRealTimers();
  localStorage.clear();
  window.history.replaceState(null, "", "/");
});

describe.each(["en-US", "ar-EG"] as const)("a customer surface's gate in %s", (locale) => {
  const english = locale === "en-US";

  it("closed: says so, asks for nothing else, and keeps the legal pages and 'Cancel a contract' open", async () => {
    const port = surfacePort({ ...MEMBERS, open: false }, () => "closed");
    resetShop(port);
    await mount(locale, "/basket");
    expect(port.asked).toEqual(["essentials"]);
    expect(document.querySelector("[data-gate]")).not.toBeNull();
    if (english) {
      expect(gateTitle()).toBe("This shop is closed");
      expect(text()).toContain("The legal pages and “Cancel a contract” are at the foot of every page");
    }
    // The owner's name for the surface, above the heading; the shop's own places draw nothing.
    expect(text()).toContain("Members");
    expect(document.querySelector(".nl-nav, .nl-search, .nl-basket-btn")).toBeNull();
    // The band is there, unchanged, with "Cancel a contract".
    expect(document.querySelector("[data-kit-band]")).not.toBeNull();
    expect(document.querySelector("[data-band-cancel]")).not.toBeNull();
    await sweep(`${locale} · closed`);

    // The terms open.
    await click(document.querySelectorAll(".nl-band-link")[1]);
    expect(document.querySelector("[data-gate]")).toBeNull();
    expect(useShop.getState().view).toBe("terms");
    expect(text()).toContain(TERMS);
    // "Cancel a contract" opens its form.
    await click(document.querySelector("[data-band-cancel]"));
    expect(document.querySelector("[data-gate]")).toBeNull();
    expect(useShop.getState().view).toBe("withdraw");
    expect(document.querySelector("#wd-order")).not.toBeNull();
    await sweep(`${locale} · closed, cancel a contract`);
    // Any other page of the shop's: the gate.
    await act(async () => window.history.pushState(null, "", "/about"));
    await act(async () => window.dispatchEvent(new PopStateEvent("popstate")));
    await settle();
    expect(document.querySelector("[data-gate]")).not.toBeNull();
  });

  it("sign in: a stranger is asked to sign in with the e-mailed code, and the shop opens to an invited address", async () => {
    const port = surfacePort(MEMBERS, (p) => (p.afterFake.session === null ? "sign-in" : null));
    resetShop(port);
    await mount(locale, "/");
    expect(port.asked).toEqual(["base", "essentials"]);
    if (english) {
      expect(gateTitle()).toBe("Sign in to open this shop");
      expect(text()).toContain("This shop is open to customers it has invited.");
    }
    expect(document.querySelector(".nl-nav, .nl-search, .nl-basket-btn")).toBeNull();
    await sweep(`${locale} · sign in`);

    await type("#nl-code-gate-email", "priya.r@example.com");
    await submit(".nl-code-form");
    expect(port.afterFake.calls.at(-1)).toEqual({ call: "requestCode", args: ["priya.r@example.com", locale] });
    expect(document.querySelector("#nl-code-gate-box-0")).not.toBeNull();
    await sweep(`${locale} · sign in, the code`);

    // A wrong code says so; the right one signs in, and the shop is read again, open.
    await paste("#nl-code-gate-box-0", "111111");
    await submit(".nl-code-form");
    expect(document.querySelector("#nl-code-gate-code-err")).not.toBeNull();
    if (english) expect(text()).toContain("Wrong code");
    await paste("#nl-code-gate-box-0", port.afterFake.code);
    await submit(".nl-code-form");
    expect(useShop.getState().gate).toBeNull();
    expect(document.querySelector("[data-gate]")).toBeNull();
    expect(port.asked.filter((a) => a === "base")).toHaveLength(2);
    expect(document.querySelector(".nl-basket-btn")).not.toBeNull();
    expect(went).toEqual([]);
  });

  it("not invited: says to ask the shop, with its address, and signs out to try another", async () => {
    const port = surfacePort(MEMBERS, (p) => (p.afterFake.session === null ? "sign-in" : "not-member"));
    port.afterFake.session = 1;
    resetShop(port);
    await mount(locale, "/");
    if (english) {
      expect(gateTitle()).toBe("This shop is for invited customers");
      expect(text()).toContain("Ask the shop to invite you.");
    }
    const write = document.querySelector<HTMLAnchorElement>("[data-gate] a");
    expect(write?.getAttribute("href")).toBe("mailto:desk@northline.example");
    await sweep(`${locale} · not invited`);

    await click(button(english ? "Sign in with another address" : "سجّل الدخول بعنوان آخر"));
    expect(port.afterFake.calls.map((c) => c.call)).toContain("signOut");
    expect(useShop.getState().gate).toBe("sign-in");
    expect(document.querySelector("#nl-code-gate-email")).not.toBeNull();
  });
});

describe("a sign-in link on a gated surface", () => {
  it("goes to the same link on its own surface's address when Adminium says it opens there, having spent nothing", async () => {
    const port = surfacePort(MEMBERS, (p) => (p.afterFake.session === null ? "sign-in" : null));
    let elsewhere: string | null = null;
    Object.assign(port.afterFake, {
      openSignInLink: async (token: string) => {
        port.afterFake.calls.push({ call: "openSignInLink", args: [token] });
        elsewhere = "https://members.example.test";
        throw new Error("SURFACE_ELSEWHERE");
      },
      linkElsewhere: () => {
        const home = elsewhere;
        elsewhere = null;
        return home;
      },
    });
    resetShop(port);
    await mount("en-US", `/c#${TOKEN}`);
    // The link's own page stays open past the gate.
    expect(useShop.getState().gate).toBe("sign-in");
    expect(document.querySelector("[data-gate]")).toBeNull();
    await click(button("Continue"));
    expect(went).toEqual([`https://members.example.test/c#${TOKEN}`]);
    expect(port.afterFake.session).toBeNull();
    expect(port.afterFake.calls.map((c) => c.call)).toEqual(["peekSignInLink", "openSignInLink"]);
  });

  it("reads the shop again here, open, when the link is this surface's", async () => {
    const port = surfacePort(MEMBERS, (p) => (p.afterFake.session === null ? "sign-in" : null));
    resetShop(port);
    await mount("en-US", `/c#${TOKEN}`);
    await click(button("Continue"));
    expect(went).toEqual([]);
    expect(useShop.getState().gate).toBeNull();
    expect(useShop.getState().view).toBe("account");
    expect(port.asked.filter((a) => a === "base")).toHaveLength(2);
  });

  it("stays at the gate when the address is not invited", async () => {
    const port = surfacePort(MEMBERS, (p) => (p.afterFake.session === null ? "sign-in" : "not-member"));
    resetShop(port);
    await mount("en-US", `/c#${TOKEN}`);
    await click(button("Continue"));
    expect(useShop.getState().gate).toBe("not-member");
    expect(gateTitle()).toBe("This shop is for invited customers");
    expect(port.afterFake.calls.map((c) => c.call)).not.toContain("myOrders");
  });
});

describe("a typed code for another surface", () => {
  it("sends the customer to that surface's address, where the code still works", async () => {
    const port = surfacePort(MEMBERS, (p) => (p.afterFake.session === null ? "sign-in" : null));
    let elsewhere: string | null = null;
    Object.assign(port.afterFake, {
      verifyCode: async () => {
        elsewhere = "https://members.example.test";
        throw new Error("SURFACE_ELSEWHERE");
      },
      linkElsewhere: () => elsewhere,
    });
    resetShop(port);
    await mount("en-US", "/");
    await type("#nl-code-gate-email", "priya.r@example.com");
    await submit(".nl-code-form");
    await paste("#nl-code-gate-box-0", "123456");
    await submit(".nl-code-form");
    expect(went).toEqual(["https://members.example.test/"]);
  });
});

describe("a shop Adminium closed with no key to read anything by", () => {
  it("draws only that it is closed, with no legal band pointing to empty pages", async () => {
    resetShop(null);
    useShop.setState({ gate: "closed", loading: "ok" });
    await mount("en-US", "/terms");
    expect(gateTitle()).toBe("This shop is closed");
    expect(document.querySelector("[data-kit-band]")).toBeNull();
    expect(text()).not.toContain("The legal pages");
    await sweep("closed, no key");
  });
});
