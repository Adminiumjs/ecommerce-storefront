// @vitest-environment jsdom
/**
 * THE CHECKOUT'S ADDRESS AND TAX, IN A US SHOP AND A GERMAN ONE (OS-EU).
 *
 * The same sample world twice: as Northline is (the US, its states, a 5-digit
 * ZIP, sales tax added on top) and as a German shop (`germanShop`: Germany and
 * Austria as whole-country regions, prices including 19 % VAT). The US
 * walk must read exactly as before; the German one asks a country, no state,
 * a postcode by the country's own rule, and shows the VAT inside the total.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "../i18n/index.tsx";
import { resetCheckout } from "./checkout.ts";
import { setLeave, setOrderReader } from "./pay.ts";
import ShopApp from "./ShopApp.tsx";
import { addToBasket, go, resetShop, useCard } from "./store.ts";
import { fakePort, germanShop, type FakePort } from "./testing.ts";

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

async function mount(): Promise<void> {
  localStorage.setItem("northline-locale", "en-US");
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

const text = () => document.body.textContent ?? "";
const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector);
const byText = (tag: string, words: string) => [...document.querySelectorAll<HTMLElement>(tag)].find((el) => el.textContent?.trim() === words) ?? null;
const labelOf = (id: string) => $(`label[for="${id}"]`)?.textContent?.trim() ?? null;

async function click(el: Element | null): Promise<void> {
  expect(el).not.toBeNull();
  await act(async () => {
    (el as HTMLElement).click();
  });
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

const next = () => click(byText("button", "Continue"));
const places = () => port.calls.filter((c) => c.call === "place");

/** Priya's basket, $217.00 of goods, to the delivery step as a guest. */
async function toDelivery(): Promise<void> {
  await act(async () => {
    const p = (slug: string) => port.world.products.find((x) => x.slug === slug)!;
    const v = (sku: string) => port.world.variants.find((x) => x.sku === sku)!;
    addToBasket(p("basalt-shell"), v("NL-BSH-EMB-M"), 1, "shirt");
    addToBasket(p("wool-beanie"), v("NL-BEA-MOS"), 1, "shirt");
  });
  await settle();
  await act(async () => go({ view: "checkout" }));
  await settle();
  await type("#co-email", "priya.r@example.com");
  await next();
}

async function street(city: string): Promise<void> {
  await type("#co-ship-name", "Priya Raman");
  await type("#co-line1", "Fir Ave 3410");
  await type("#co-city", city);
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  window.history.replaceState(null, "", "/");
  sessionStorage.clear();
  port = fakePort();
  resetShop(port);
  resetCheckout();
  setLeave(() => {});
  setOrderReader(null);
});

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  host?.remove();
  host = null;
  vi.useRealTimers();
  localStorage.clear();
  sessionStorage.clear();
  setLeave(null);
});

describe("a US shop's checkout, as it always was", () => {
  it("asks a state and a 5-digit ZIP, no country, and adds the state's tax", async () => {
    await mount();
    await toDelivery();
    expect($("#co-country")).toBeNull();
    expect(labelOf("co-region")).toBe("State");
    expect(labelOf("co-zip")).toBe("ZIP code");
    expect(text()).toContain("We ship to the 50 states and DC.");
    await street("Seattle");
    await type("#co-region", String(port.world.regions.find((r) => r.code === "WA")!.id));
    await type("#co-zip", "9810");
    await next();
    expect(text()).toContain("Enter a 5-digit ZIP code.");
    await type("#co-zip", "98101-1234");
    await next();
    const summary = $(".nl-co-summary")!.textContent ?? "";
    expect(summary).toContain("Tax$14.11");
    expect(summary).not.toContain("VAT");
    expect(text()).toContain("Seattle, WA 98101-1234");
    await click($(".nl-co-pay"));
    expect(places()[0]!.body.values).toMatchObject({ zip: "98101-1234", city: "Seattle" });
  });
});

describe("a German shop's checkout", () => {
  beforeEach(() => germanShop(port));

  it("asks the country and a postcode by its rule, never a state", async () => {
    await mount();
    await toDelivery();
    expect($("#co-region")).toBeNull();
    expect(labelOf("co-country")).toBe("Country");
    expect([...document.querySelectorAll<HTMLOptionElement>("#co-country option")].map((o) => o.textContent)).toEqual(["Germany", "Austria"]);
    expect($<HTMLSelectElement>("#co-country")!.value).toBe("DE");
    expect(labelOf("co-zip")).toBe("Postcode");
    expect(text()).toContain("We ship to Germany and Austria.");
    await street("Berlin");
    await type("#co-zip", "1011");
    await next();
    expect(text()).toContain("Enter a postcode like 10115.");
    expect($("#co-zip")?.getAttribute("aria-invalid")).toBe("true");
    await type("#co-zip", "10115");
    await next();
    expect(text()).toContain("Fir Ave 3410, 10115 Berlin, Germany");
  });

  it("prices to the country's zone and shows the VAT inside the total, adding none", async () => {
    await mount();
    await toDelivery();
    await street("Berlin");
    await type("#co-zip", "10115");
    // Germany is the first zone: Standard is free from the sample's threshold.
    const speeds = [...document.querySelectorAll(".nl-co-speed-name")].map((n) => n.textContent);
    expect(speeds).toEqual(["Standard", "Express", "Overnight"]);
    const summary = $(".nl-co-summary")!.textContent ?? "";
    expect(summary).not.toContain("Tax$");
    expect(summary).toContain("Total$217.00");
    // 217.00 × 19 ÷ 119 = 34.647… → 34.65
    expect(summary).toContain("Incl. VAT 19%$34.65");
    await next();
    await click($(".nl-co-pay"));
    expect(places()[0]!.body.values).toMatchObject({ region_id: 101, zip: "10115", city: "Berlin" });
    expect(places()[0]!.expect).toBe("217.00");
  });

  it("asks Austria's own postcode, and sends Austria's region", async () => {
    await mount();
    await toDelivery();
    await street("Wien");
    await type("#co-country", "AT");
    await type("#co-zip", "10115");
    await next();
    expect(text()).toContain("Enter a postcode like 1010.");
    await type("#co-zip", "1010");
    await next();
    expect(text()).toContain("1010 Wien, Austria");
    await click($(".nl-co-pay"));
    expect(places()[0]!.body.values).toMatchObject({ region_id: 102, zip: "1010" });
  });

  it("shows the VAT on the confirmation, under the total, with no tax row", async () => {
    await mount();
    // The beanie alone, paid in full by a gift card: straight to the confirmation.
    await act(async () => {
      addToBasket(port.world.products.find((x) => x.slug === "wool-beanie")!, port.world.variants.find((x) => x.sku === "NL-BEA-MOS")!, 1, "shirt");
      void useCard("H8WD3RTM7Q2K");
    });
    await settle();
    await act(async () => go({ view: "checkout" }));
    await settle();
    await type("#co-email", "priya.r@example.com");
    await next();
    await street("Berlin");
    await type("#co-zip", "10115");
    await next();
    await click($(".nl-co-pay"));
    expect($("h1")?.textContent).toMatch(/^Thank you, Priya/);
    const placed = places()[0]!;
    expect(placed.body.values["region_id"]).toBe(101);
    const totals = $(".nl-co-thanks .nl-totals")!.textContent ?? "";
    expect(totals).not.toContain("Tax$");
    expect(totals).toMatch(/Total\$\d+\.\d\dIncl\. VAT 19%\$\d+\.\d\d/);
  });
});
