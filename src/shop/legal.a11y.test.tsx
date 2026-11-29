// @vitest-environment jsdom
/**
 * THE SHOP'S LEGAL SCREENS (plan 83, OS-L), UNDER AXE.
 *
 * The shop side is mounted whole against the stand-in for Adminium, driven
 * into one state of a legal screen, and swept by axe: WCAG 2.0, 2.1 and 2.2
 * A/AA and axe's best practices, at every impact, in English and in Arabic
 * (`dir="rtl"`). The EU parts are on except where a state says off. Each
 * state proves it reached its state before axe looks.
 */
import axe from "axe-core";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "../i18n/index.tsx";
import { resetCheckout } from "./checkout.ts";
import ShopApp from "./ShopApp.tsx";
import { addToBasket, go, resetShop } from "./store.ts";
import { fakePort, type FakePort } from "./testing.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** Two rules are off because jsdom lays nothing out: colours over a layout, and the size of a box. */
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

async function mount(path: string): Promise<void> {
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

const $ = (selector: string) => document.querySelector<HTMLElement>(selector);

async function type(selector: string, value: string): Promise<void> {
  const el = document.querySelector<HTMLInputElement | HTMLSelectElement>(selector);
  if (el === null) throw new Error(`nothing to type into: ${selector}`);
  const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value")!.set!;
  await act(async () => {
    setter.call(el, value);
    el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
  });
  await settle(2);
}

async function click(selector: string): Promise<void> {
  const el = $(selector);
  if (el === null) throw new Error(`nothing to click: ${selector}`);
  await act(async () => el.click());
  await settle();
}

async function stepOne(some = false): Promise<void> {
  await type("#wd-name", "Priya Raman");
  await type("#wd-order", "NL-1043");
  if (some) {
    await click("input[name='wd-scope'][value='some']");
    await type("#wd-which", "the rain shell");
  }
  await type("#wd-email", "priya.r@example.com");
  await click(".nl-legal-card button[type='submit']");
}

async function toPay(): Promise<void> {
  await act(async () => {
    addToBasket(port.world.products.find((p) => p.slug === "wool-beanie")!, port.world.variants.find((v) => v.sku === "NL-BEA-MOS")!, 1, "shirt");
    go({ view: "checkout" });
  });
  await settle();
  await type("#co-email", "priya.r@example.com");
  await click(".nl-co-next");
  await type("#co-ship-name", "Priya Raman");
  await type("#co-line1", "3410 Fir Ave");
  await type("#co-city", "Portland");
  await type("#co-zip", "97214");
  await type("#co-region", String(port.world.regions.find((r) => r.code === "OR")!.id));
  await settle();
  await click(".nl-co-next");
}

interface State {
  page: string;
  state: string;
  path: string;
  eu?: false;
  before?: () => void;
  go?: () => Promise<void>;
  shows: string;
}

const STATES: State[] = [
  { page: "legal notice", state: "empty, EU off", path: "/legal-notice", eu: false, shows: ".nl-legal-print" },
  { page: "legal notice", state: "written", path: "/legal-notice", before: () => Object.assign(port.world.base.settings, { legalNotice: "Northline Outfitters LLC\n\nPortland, Oregon" }), shows: ".nl-prose--text" },
  { page: "withdrawal information", state: "the text and the model form", path: "/withdrawal", before: () => Object.assign(port.world.base.settings, { withdrawalInfo: "How to withdraw, in the shop's words." }), shows: "[data-model-form]" },
  { page: "cancel a contract", state: "step 1", path: "/withdraw", shows: "#wd-name" },
  { page: "cancel a contract", state: "step 1, its errors", path: "/withdraw", go: async () => (await click("input[name='wd-scope'][value='some']"), await click(".nl-legal-card button[type='submit']")), shows: "#wd-which-err" },
  { page: "cancel a contract", state: "step 2", path: "/withdraw", go: () => stepOne(true), shows: ".nl-legal-facts" },
  {
    page: "cancel a contract",
    state: "step 2, too many tries",
    path: "/withdraw",
    go: async () => {
      await stepOne();
      port.refuseWithdrawal = { code: "RATE_LIMITED", status: 429, column: null, child: null, index: null, reason: null, changed: null, retryAfter: 60, params: {} };
      await click(".nl-legal-go");
    },
    shows: ".nl-legal-card [role='alert']",
  },
  { page: "cancel a contract", state: "received", path: "/withdraw", go: async () => (await stepOne(), await click(".nl-legal-go")), shows: ".nl-legal-done" },
  { page: "checkout", state: "pay step, EU on", path: "/", go: toPay, shows: "[data-legal='guarantee']" },
  { page: "checkout", state: "pay step, EU off", path: "/", eu: false, go: toPay, shows: "[data-legal='before-order']" },
];

const LOCALES: [string, "ltr" | "rtl"][] = [
  ["en-US", "ltr"],
  ["ar-EG", "rtl"],
];

beforeEach(() => {
  vi.useFakeTimers();
  document.title = "Northline";
  localStorage.clear();
  sessionStorage.clear();
  window.scrollTo = () => {};
  port = fakePort();
  resetShop(port);
  resetCheckout();
});

afterEach(async () => {
  await act(async () => root?.unmount());
  root = null;
  host?.remove();
  host = null;
  vi.useRealTimers();
});

describe.each(LOCALES)("the legal screens in %s", (locale, dir) => {
  it.each(STATES.map((row) => [`${row.page} · ${row.state}`, row] as const))("%s", async (label, row) => {
    localStorage.setItem("northline-locale", locale);
    if (row.eu !== false) Object.assign(port.world.base.settings, { euOn: true });
    row.before?.();
    await mount(row.path);
    await row.go?.();
    expect(document.documentElement.getAttribute("dir"), label).toBe(dir);
    expect($(row.shows), `${label}: never reached (${row.shows})`).not.toBeNull();
    expect(document.querySelectorAll("main").length, `${label}: one main`).toBe(1);
    expect(document.querySelectorAll("h1").length, `${label}: one h1`).toBe(1);

    vi.useRealTimers();
    const result = await axe.run(document, AXE);
    vi.useFakeTimers();
    expect(result.passes.length, `${label}: axe examined nothing`).toBeGreaterThan(0);
    expect(
      result.violations.filter((v) => v.nodes.length > 0).map((v) => `${v.id} (${v.impact ?? "?"}): ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`),
      `${locale} · ${label}`,
    ).toEqual([]);
  });
});
