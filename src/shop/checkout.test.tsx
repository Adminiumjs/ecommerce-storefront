// @vitest-environment jsdom
/**
 * THE CHECKOUT, ITS PAYING STATES AND THE CONFIRMATION, FROM THE SAMPLE WORLD.
 *
 * The whole shop side is mounted against the stand-in for Adminium
 * (`testing.ts`) with Priya's basket (the Basalt shell in Ember M and the
 * moss beanie) and walked as she walks it: contact, delivery to a state, the
 * services priced by their own dry runs, Pay. Then the refusals a save can
 * meet, the retry key, payments off, and the way back from the pay page
 * (`PayReturn`, which the order's page shows), every state of it.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "../i18n/index.tsx";
import { heldCheckout, placeOrder, resetCheckout, useCheckout } from "./checkout.ts";
import { dayRange } from "./format.ts";
import { keepHeld, keptHeld, setLeave, setOrderReader, type Held } from "./pay.ts";
import { ShopError, type Placed, type Refused } from "./port.ts";
import ShopApp from "./ShopApp.tsx";
import { PayReturn } from "./screens/Checkout.tsx";
import { addToBasket, go, loadShop, resetShop, useCard, useCode, useReward, useShop } from "./store.ts";
import { fakePort, type FakePort } from "./testing.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let port: FakePort;
let root: Root | null = null;
let host: HTMLDivElement | null = null;
let left: string[] = [];

async function settle(times = 6): Promise<void> {
  for (let i = 0; i < times; i += 1) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(350);
    });
  }
}

async function mount(locale = "en-US"): Promise<void> {
  localStorage.setItem("northline-locale", locale);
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

function unmount(): void {
  act(() => root?.unmount());
  root = null;
  host?.remove();
  host = null;
}

const text = () => document.body.textContent ?? "";
const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector);
const byText = (tag: string, words: string | RegExp) => [...document.querySelectorAll<HTMLElement>(tag)].find((el) => (typeof words === "string" ? el.textContent?.trim() === words : words.test(el.textContent ?? ""))) ?? null;
const click = async (el: Element | null, times = 6) => {
  expect(el).not.toBeNull();
  await act(async () => {
    (el as HTMLElement).click();
  });
  await settle(times);
};
const visit = async (place: Parameters<typeof go>[0]) => {
  await act(async () => go(place));
  await settle();
};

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

const regionId = (code: string) => String(port.world.regions.find((r) => r.code === code)!.id);
const variant = (sku: string) => port.world.variants.find((v) => v.sku === sku)!;
const product = (slug: string) => port.world.products.find((p) => p.slug === slug)!;

/** Priya's basket: the Basalt shell in Ember M and the moss beanie, $217.00 of goods. */
async function priyasBasket(shellQty = 1): Promise<void> {
  await act(async () => {
    addToBasket(product("basalt-shell"), variant("NL-BSH-EMB-M"), shellQty, "shirt");
    addToBasket(product("wool-beanie"), variant("NL-BEA-MOS"), 1, "shirt");
  });
  await settle();
}

const next = () => click(byText("button", "Continue"));
const pay = () => click($(".nl-co-pay"));

async function toDelivery(email = "priya.r@example.com"): Promise<void> {
  await visit({ view: "checkout" });
  await type("#co-email", email);
  await next();
}

async function address(state = "OR"): Promise<void> {
  await type("#co-ship-name", "Priya Raman");
  await type("#co-line1", "3410 Fir Ave");
  await type("#co-city", "Portland");
  await type("#co-zip", "97214");
  await type("#co-region", regionId(state));
  await settle();
}

async function toPay(state = "OR"): Promise<void> {
  await toDelivery();
  await address(state);
  await next();
}

const places = () => port.calls.filter((c) => c.call === "place");

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  window.history.replaceState(null, "", "/");
  sessionStorage.clear();
  port = fakePort();
  resetShop(port);
  resetCheckout();
  left = [];
  setLeave((url) => left.push(url));
  setOrderReader(null);
});

afterEach(() => {
  unmount();
  vi.useRealTimers();
  localStorage.clear();
  sessionStorage.clear();
  setLeave(null);
  setOrderReader(null);
});

describe("the checkout's steps", () => {
  it("asks for an e-mail it can use, with the message tied to the field", async () => {
    await mount();
    await priyasBasket();
    await visit({ view: "checkout" });
    expect($("h1")?.textContent).toBe("Checkout");
    expect([...document.querySelectorAll(".nl-co-step")].map((b) => b.textContent)).toEqual(["1Contact", "2Delivery", "3Pay"]);
    // A guest is never asked for news: an order typed in somebody's address must not sign them up.
    expect($('.nl-co-news input[type="checkbox"]')).toBeNull();
    await type("#co-email", "priya");
    await next();
    expect(text()).toContain("Enter an e-mail address, like name@example.com.");
    expect($("#co-email")?.getAttribute("aria-describedby")).toBe("co-email-err");
    expect(document.activeElement?.id).toBe("co-email");
    await type("#co-email", "priya.r@example.com");
    await next();
    expect($(".nl-co-step[aria-current='step']")?.textContent).toBe("2Delivery");
    expect($(".nl-co-step")?.textContent).toContain("✓");
    expect(text()).toContain("We ship to the 50 states and DC.");
  });

  it("opens the sign-in sheet from 'Sign in for a faster checkout'", async () => {
    await mount();
    await priyasBasket();
    await visit({ view: "checkout" });
    await click(byText("button", "Sign in for a faster checkout"));
    expect(useShop.getState().signInSheet).toBe(true);
  });

  it("prices each service Oregon is offered by its own dry run: tax $0.00, total $217.00", async () => {
    await mount();
    await priyasBasket();
    await toDelivery();
    await address("OR");
    const speeds = [...document.querySelectorAll(".nl-co-speed")].map((s) => [s.querySelector(".nl-co-speed-name")?.textContent, s.querySelector(".nl-co-speed-price")?.textContent]);
    expect(speeds).toEqual([
      ["Standard", "Free"],
      ["Express", "$18.00"],
      ["Overnight", "$35.00"],
    ]);
    expect(text()).toContain(`Arrives ${dayRange("2026-08-21", "2026-08-25", "en-US")} if you pay now`);
    const quotes = port.calls.filter((c) => c.call === "quote" && c.body.values["region_id"] === Number(regionId("OR")));
    expect(new Set(quotes.map((q) => q.body.values["offer_id"])).size).toBe(3);
    const summary = $(".nl-co-summary")!.textContent ?? "";
    expect(summary).toContain("Tax$0.00");
    expect(summary).toContain("Total$217.00");
  });

  it("taxes Washington: $14.11, total $231.11", async () => {
    await mount();
    await priyasBasket();
    await toDelivery();
    await address("WA");
    const summary = $(".nl-co-summary")!.textContent ?? "";
    expect(summary).toContain("Tax$14.11");
    expect(summary).toContain("Total$231.11");
  });

  it("offers Alaska Standard $16.00 and Express $34.00, no Overnight; an Overnight chosen falls back to Standard", async () => {
    await mount();
    await priyasBasket();
    await toDelivery();
    await address("OR");
    await click(byText(".nl-co-speed", /Overnight/)!.querySelector("input"));
    await type("#co-region", regionId("AK"));
    const speeds = [...document.querySelectorAll(".nl-co-speed")].map((s) => [s.querySelector(".nl-co-speed-name")?.textContent, s.querySelector(".nl-co-speed-price")?.textContent]);
    expect(speeds).toEqual([
      ["Standard", "$16.00"],
      ["Express", "$34.00"],
    ]);
    expect($<HTMLInputElement>(".nl-co-speed--on input")?.closest("label")?.textContent).toContain("Standard");
    expect($(".nl-co-summary")?.textContent).toContain("Total$233.00");
  });

  it("checks the address before the next step, each message tied to its field", async () => {
    await mount();
    await priyasBasket();
    await toDelivery();
    await type("#co-zip", "972");
    await next();
    expect(text()).toContain("Enter your full name.");
    expect(text()).toContain("Enter the street and number.");
    expect(text()).toContain("Choose a state.");
    expect(text()).toContain("Enter a 5-digit ZIP code.");
    expect($("#co-zip")?.getAttribute("aria-invalid")).toBe("true");
    expect(document.activeElement?.id).toBe("co-ship-name");
  });

  it("reviews the order and pays at the dry run's total: the values sent, the basket emptied, off to the pay page", async () => {
    await mount();
    await priyasBasket();
    await toPay("OR");
    const review = $(".nl-co-review")!.textContent ?? "";
    expect(review).toContain("priya.r@example.com");
    expect(review).toContain("Priya Raman, 3410 Fir Ave, Portland, OR 97214");
    expect(review).toContain("Standard · Arrives");
    // OS-L: the button says only "Order and pay"; the total stands above it.
    expect($(".nl-co-pay")?.textContent).toBe("Order and pay");
    expect($(".nl-co-points-total")?.textContent).toBe("Total$217.00");
    expect(text()).toContain("You’ll pay on the Stripe or PayPal page.");
    await pay();
    const sent = places()[0]!;
    expect(sent.kind).toBe("goods");
    expect(sent.pay).toBe("online");
    expect(sent.expect).toBe("217.00");
    expect(sent.body.values).toEqual({ language: "en-US", name: "Priya Raman", email: "priya.r@example.com", ship_name: "Priya Raman", address_line1: "3410 Fir Ave", city: "Portland", zip: "97214", region_id: Number(regionId("OR")), offer_id: sent.body.values["offer_id"] });
    expect(sent.body.children.order_lines).toHaveLength(2);
    expect(useShop.getState().basket).toEqual([]);
    expect(left).toEqual(["https://pay.example/1067"]);
    expect(text()).toContain("Taking you to the secure payment page…");
    expect(text()).toContain("NL-1067");
    expect(text()).toContain("We’re holding your items until 12:10");
    expect(keptHeld()?.order["number"]).toBe("NL-1067");
    expect(heldCheckout()).toBe(true);
  });

  it("shows 'Checking…' inside the Pay button while the save runs, held against a second press", async () => {
    await mount();
    await priyasBasket();
    await toPay("OR");
    const release = port.hold();
    await act(async () => $(".nl-co-pay")!.click());
    expect($(".nl-co-pay")?.getAttribute("aria-busy")).toBe("true");
    expect($(".nl-co-pay")?.textContent).toBe("Checking…");
    // The kit's contract button: held (busy), never natively disabled, so it keeps focus; its spinner is its icon.
    expect($(".nl-co-pay")?.matches('.kit-contract[aria-disabled="true"]:not(:disabled)')).toBe(true);
    expect($(".nl-co-pay .kit-contract-icon .nl-spin")).not.toBeNull();
    await act(async () => release());
    await settle();
    expect(places()).toHaveLength(1);
  });
});

/** A free pickup in Portland next to the parcels, offered to the contiguous states. */
function addPickup(): void {
  const id = port.world.base.services.length + 1;
  port.world.base.services.push({ id, code: "pickup", label: "Pickup in Portland", transitMin: 0, transitMax: 0, position: id });
  port.world.offers.push({ id: 100, serviceId: id, zoneId: 1, price: "0.00", freeFrom: null, serviceLabel: "Pickup in Portland · Contiguous", transitMin: 0, transitMax: 0, pickup: true, ownVan: false, pickupNote: "We'll call you to arrange a time.", emailOptional: false });
}

describe("pickup, and the phone number", () => {
  it("a pickup asks no street but a phone, and goes through the pickup door with the number", async () => {
    addPickup();
    await mount();
    await priyasBasket();
    await toDelivery();
    await type("#co-ship-name", "Priya Raman");
    await type("#co-region", regionId("OR"));
    await settle();
    expect(text()).toContain("We'll call you to arrange a time.");
    await click(byText("label", /Pickup in Portland/)?.querySelector("input") ?? null);
    expect($("#co-line1")).toBeNull();
    expect($("#co-zip")).toBeNull();
    expect($("label[for=co-phone]")?.textContent).toBe("Phone");
    await next();
    expect(text()).toContain("Enter a phone number with at least 6 digits.");
    expect(document.activeElement?.id).toBe("co-phone");
    await type("#co-phone", "0503/123 456");
    await next();
    const review = $(".nl-co-review")!.textContent ?? "";
    expect(review).toContain("Collected by");
    expect(review).toContain("Priya Raman, 0503/123 456");
    expect(review).toContain("Pickup in Portland · We'll call you to arrange a time.");
    await pay();
    const sent = places()[0]!;
    expect(sent.body.values).toEqual({ language: "en-US", name: "Priya Raman", email: "priya.r@example.com", ship_name: "Priya Raman", region_id: Number(regionId("OR")), offer_id: 100, phone: "0503 123 456", pickup: true });
  });

  it("a parcel takes a phone number only if one is given, and checks it when it is", async () => {
    await mount();
    await priyasBasket();
    await toDelivery();
    await address("OR");
    expect($("label[for=co-phone]")?.textContent).toBe("Phone (optional)");
    await type("#co-phone", "12");
    await next();
    expect(text()).toContain("Enter a phone number with at least 6 digits.");
    await type("#co-phone", "+1 503 555 0100");
    await next();
    expect($(".nl-co-review")!.textContent).toContain("Portland, OR 97214, +1 503 555 0100");
    await pay();
    const sent = places()[0]!;
    expect(sent.body.values["phone"]).toBe("+1 503 555 0100");
    expect(sent.body.values["pickup"]).toBeUndefined();
  });
});

describe("an order without an e-mail address", () => {
  it("left out where the shop allows it for every order: asked as optional, sent through the door that takes none", async () => {
    port.world.base.settings.emailOptional = true;
    await mount();
    await priyasBasket();
    await visit({ view: "checkout" });
    expect($("label[for=co-email]")?.textContent).toBe("E-mail (optional)");
    expect(text()).toContain("Without it we can't send you a confirmation or a link to your order.");
    await next();
    await address("OR");
    await next();
    expect($(".nl-co-review")!.textContent).toContain("No e-mail address");
    await pay();
    const sent = places()[0]!;
    expect(sent.body.values["no_email"]).toBe(true);
    expect(sent.body.values["email"]).toBeUndefined();
    expect(useCheckout.getState().held?.noEmail).toBe(true);
  });

  it("left out where only one service allows it: optional with that service, asked again when another is chosen", async () => {
    addPickup();
    port.world.offers.find((o) => o.id === 100)!.emailOptional = true;
    await mount();
    await priyasBasket();
    await visit({ view: "checkout" });
    expect($("label[for=co-email]")?.textContent).toBe("E-mail (optional)");
    expect(text()).toContain("Optional with Pickup in Portland.");
    await next();
    await address("OR");
    // Standard is chosen: it needs the address, so the contact step comes back with it marked.
    await next();
    expect($("#co-email")?.getAttribute("aria-invalid")).toBe("true");
    expect(text()).toContain("Enter your e-mail address: we need it for Standard.");
    await next();
    await click(byText("label", /Pickup in Portland/)?.querySelector("input") ?? null);
    await type("#co-phone", "+1 503 555 0100");
    await next();
    expect($(".nl-co-review")!.textContent).toContain("No e-mail address");
    await pay();
    expect(places()[0]!.body.values).toMatchObject({ no_email: true, pickup: true, phone: "+1 503 555 0100" });
  });

  it("is never offered where the shop allows it nowhere: the e-mail stays required", async () => {
    await mount();
    await priyasBasket();
    await visit({ view: "checkout" });
    expect($("label[for=co-email]")?.textContent).toBe("E-mail");
    await next();
    expect(text()).toContain("Enter an e-mail address, like name@example.com.");
  });
});

describe("the refusals", () => {
  it("prices changed: each moved line Was / Now, the totals of a new dry run, and Order and pay at the new total", async () => {
    await mount();
    await priyasBasket();
    await toPay("OR");
    port.raise("NL-BSH-EMB-M", "10.00");
    await pay();
    const dialog = $('[role="alertdialog"]')!;
    expect(dialog.textContent).toContain("Prices changed since you added these. Here’s the total now.");
    expect(dialog.textContent).toContain("Basalt Rain Shell");
    expect(dialog.querySelector(".nl-co-was")?.textContent).toBe("$189.00");
    expect(dialog.querySelector(".nl-co-ref-now")?.textContent).toBe("Now $199.00");
    expect(dialog.textContent).toContain("Total$227.00");
    expect(dialog.textContent).toContain("Nothing is ordered until you press again.");
    expect(places()).toHaveLength(1);
    await click($('[role="alertdialog"] .nl-co-ref-order'));
    expect(places()).toHaveLength(2);
    expect(places()[1]!.expect).toBe("227.00");
    expect(left).toHaveLength(1);
  });

  it("sold out while checking out: the line marked, Order held until it is removed, then Adminium's total for what is left", async () => {
    await mount();
    await priyasBasket();
    await toPay("OR");
    port.setLeft("NL-BSH-EMB-M", 0);
    await pay();
    const dialog = () => $('[role="alertdialog"]')!;
    expect(dialog().textContent).toContain("Some things sold while you were checking out.");
    expect(dialog().textContent).toContain("Sold out now");
    expect(byText("button", /Change it/)).toBeNull();
    const order = () => dialog().querySelector<HTMLButtonElement>(".nl-co-ref-order")!;
    expect(order().getAttribute("aria-disabled")).toBe("true");
    expect(order().textContent).toBe("Order and pay");
    await click(dialog().querySelector('[aria-label="Remove it · Basalt Rain Shell"]'));
    expect(order().getAttribute("aria-disabled")).toBeNull();
    expect(order().textContent).toBe("Order and pay");
    await click(order());
    expect(places()).toHaveLength(2);
    expect(places()[1]!.body.children.order_lines).toHaveLength(1);
  });

  it("fewer left than asked: 'Only 1 left now', Change it, then the order goes", async () => {
    await mount();
    await priyasBasket(2);
    await toPay("OR");
    port.setLeft("NL-BSH-EMB-M", 1);
    await pay();
    const dialog = $('[role="alertdialog"]')!;
    expect(dialog.textContent).toContain("Only 1 left now");
    expect(dialog.querySelector<HTMLButtonElement>(".nl-co-ref-order")?.getAttribute("aria-disabled")).toBe("true");
    await click(dialog.querySelector('[aria-label="Change it · Basalt Rain Shell"]'));
    expect(useShop.getState().basket.find((l) => l.sku === "NL-BSH-EMB-M")?.qty).toBe(1);
    const order = $<HTMLButtonElement>(".nl-co-ref-order")!;
    expect(order.disabled).toBe(false);
    expect(order.textContent).toBe("Order and pay");
  });

  it("not enough left where the shop shows no number: 'Not enough left — try fewer'", async () => {
    await mount();
    await priyasBasket(2);
    await toPay("OR");
    port.setLeft("NL-BSH-EMB-M", 1);
    const quote = port.quote;
    port.quote = async (...args) => {
      const q = await quote(...args);
      return { ...q, postings: q.postings.map(({ left: _left, ...p }) => p) };
    };
    const stock = port.stock;
    port.stock = async (ids) => Object.fromEntries(Object.entries(await stock(ids)).map(([k, w]) => [k, w.state === "low" ? { state: "in" as const, left: null } : w]));
    await pay();
    expect($('[role="alertdialog"]')?.textContent).toContain("Not enough left — try fewer");
  });

  it("a code that no longer applies: the total without it, then the order goes without it", async () => {
    await mount();
    await act(async () => addToBasket(product("cascade-45"), variant("NL-CAS45-SLA-SM"), 1, "backpack"));
    await settle();
    await act(async () => useCode("TRAIL15"));
    await settle();
    await toPay("OR");
    expect($(".nl-co-pay")?.textContent).toBe("Order and pay");
    port.refuseNext({ code: "PUBLIC_WRITE_REFUSED", child: "order_codes", index: 0, column: "typed", reason: "ended" });
    await pay();
    const dialog = $('[role="alertdialog"]')!;
    expect(dialog.querySelector("h2")?.textContent).toBe("TRAIL15 no longer applies — the total is now $219.00");
    expect(dialog.textContent).toContain("This code can't be used");
    await click($('[role="alertdialog"] .nl-co-ref-order'));
    expect(places().at(-1)!.body.children.order_codes).toBeUndefined();
    expect(places().at(-1)!.expect).toBe("219.00");
  });

  it("as many orders as this address may place online: said with the shop's address, never 'try again'", async () => {
    await mount();
    await priyasBasket();
    await toPay("OR");
    port.refuseNext({ code: "PUBLIC_LIMIT_REACHED", status: 409 });
    await pay();
    const said = $('[role="alertdialog"]')?.textContent ?? "";
    expect(said).toContain("We can't take another order from this e-mail address online right now.");
    expect(said).toContain(`Write to us at ${port.world.base.settings.email}`);
    expect(text()).not.toContain("That didn't go through");
    expect(places()).toHaveLength(1);
  });

  it("the legal texts got a new version while ordering: read again and said, nothing ordered, and the shopper presses again (0.3.86)", async () => {
    await mount();
    await priyasBasket();
    await toPay("OR");
    let reread = 0;
    port.rereadLegal = async (base) => {
      reread += 1;
      return { ...base, settings: { ...base.settings, terms: "Terms, version 3." }, legal: { version: 3, identity: null } };
    };
    port.refuseNext({ code: "LEGAL_VERSION_MOVED", status: 409 });
    await pay();
    expect(reread).toBe(1);
    expect($('[role="alertdialog"]')?.textContent).toContain("The shop's legal texts changed while you were ordering.");
    // No order button in the dialog: back on the pay step, the texts' links above the button, the shopper presses again.
    expect($('[role="alertdialog"] .kit-contract')).toBeNull();
    await click(byText("button", "Go back"));
    expect(useShop.getState().base?.settings.terms).toBe("Terms, version 3.");
    await pay();
    expect(places()).toHaveLength(2);
  });

  it("too many tries: said in the dialog; Escape closes it and focus returns to the Pay button", async () => {
    await mount();
    await priyasBasket();
    await toPay("OR");
    port.refuseNext({ code: "PUBLIC_RATE_LIMITED", status: 429 });
    $(".nl-co-pay")!.focus();
    await pay();
    expect($('[role="alertdialog"]')?.textContent).toContain("Too many tries just now. Try again in a minute.");
    expect(document.activeElement?.textContent).toBe("Go back");
    await act(async () => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    await settle(1);
    expect($('[role="alertdialog"]')).toBeNull();
    expect(document.activeElement).toBe($(".nl-co-pay"));
  });
});

describe("the retry key", () => {
  it("is kept for a retry of the same order, and new once the service or the basket changes", async () => {
    await mount();
    await priyasBasket();
    await toPay("OR");
    port.refuseNext({ code: "PUBLIC_RATE_LIMITED", status: 429 });
    await pay();
    await click(byText("button", "Go back"));
    port.refuseNext({ code: "PUBLIC_RATE_LIMITED", status: 429 });
    await pay();
    await click(byText("button", "Go back"));
    const [a, b] = places().map((c) => c.clientKey);
    expect(a).toBe(b);
    await click($('[aria-label="Change: Speed"]'));
    await click(byText(".nl-co-speed", /Express/)!.querySelector("input"));
    await next();
    port.refuseNext({ code: "PUBLIC_RATE_LIMITED", status: 429 });
    await pay();
    await click(byText("button", "Go back"));
    const c = places()[2]!.clientKey;
    expect(c).not.toBe(b);
    await act(async () => useCode("TRAIL15"));
    await settle();
    port.refuseNext({ code: "PUBLIC_RATE_LIMITED", status: 429 });
    await pay();
    expect(places()[3]!.clientKey).not.toBe(c);
  });

  it("asks again twice when Adminium says the slot is busy, with the same key", async () => {
    await mount();
    await priyasBasket();
    await toPay("OR");
    const place = port.place;
    let tries = 0;
    const busy: Refused = { code: "PUBLIC_SLOT_BUSY", status: 409, column: null, child: null, index: null, reason: null, changed: null, retryAfter: null, params: {} };
    port.place = (...args): Promise<Placed> => {
      tries += 1;
      return tries <= 2 ? Promise.reject(new ShopError(busy, "busy")) : place(...args);
    };
    await pay();
    expect(tries).toBe(3);
    expect(left).toEqual(["https://pay.example/1067"]);
  });
});

describe("payments off, and the shop closed", () => {
  it("a guest is asked to sign in to pay by bank transfer", async () => {
    port.offer = { online: false, test: false };
    await mount();
    await priyasBasket();
    await visit({ view: "checkout" });
    expect(text()).toContain("Sign in to pay by bank transfer");
    expect($("#co-email")).toBeNull();
    expect(byText("button", "Continue")).toBeNull();
  });

  it("signed in: her address filled in, no news tick, 'Order and pay' by bank transfer, then the transfer details", async () => {
    port.offer = { online: false, test: false };
    port.signedIn = true;
    await mount();
    await act(async () => useShop.setState({ customer: { name: "Priya Raman", email: "priya.r@example.com", news: true, address: { shipName: "Priya Raman", line1: "3410 Fir Ave", line2: "", city: "Portland", zip: "97214", regionId: Number(regionId("OR")) } } }));
    await priyasBasket();
    await visit({ view: "checkout" });
    expect(text()).toContain("Priya Raman · priya.r@example.com");
    expect($(".nl-co-news")).toBeNull();
    await next();
    expect($<HTMLInputElement>("#co-line1")?.value).toBe("3410 Fir Ave");
    expect($<HTMLSelectElement>("#co-region")?.value).toBe(regionId("OR"));
    await next();
    expect($(".nl-co-pay")?.textContent).toBe("Order and pay");
    expect(text()).toContain("The next page shows the shop’s bank details.");
    await pay();
    expect(places()[0]!.pay).toBe("transfer");
    expect(places()[0]!.body.values["news"]).toBeUndefined();
    expect($("h1")?.textContent).toBe("Thank you, Priya — NL-1067");
    expect(text()).toContain("To pay: $217.00 by bank transfer");
    expect(text()).toContain("Pay by bank transfer");
    expect($(".nl-co-note .nl-mono")?.textContent).toBe("1067");
    expect(text()).toContain("Pay by Tue 25 Aug or the order is cancelled. We’ll hold your items until then.");
    expect(text()).not.toContain("Ships");
    expect(left).toEqual([]);
  });

  /** Signed in with news off, her news ticked at checkout, ordered by bank transfer: the confirmation. */
  const tickedAndOrdered = async () => {
    port.offer = { online: false, test: false };
    port.signedIn = true;
    await mount();
    await act(async () => useShop.setState({ customer: { name: "Priya Raman", email: "priya.r@example.com", news: false, address: { shipName: "Priya Raman", line1: "3410 Fir Ave", line2: "", city: "Portland", zip: "97214", regionId: Number(regionId("OR")) } } }));
    await priyasBasket();
    await visit({ view: "checkout" });
    await click($('.nl-co-news input[type="checkbox"]'));
    await next();
    await next();
    await pay();
    expect(port.signups).toEqual(["priya.r@example.com"]);
    expect($("h1")?.textContent).toBe("Thank you, Priya — NL-1067");
  };

  it("says to confirm the newsletter from the inbox when Adminium holds her yes for the mail's click", async () => {
    port.newsWaits = true;
    await tickedAndOrdered();
    expect($(".nl-co-news-confirm")?.textContent).toBe("Check your inbox to confirm your newsletter sign-up.");
  });

  it("keeps the held yes with the order while she is at the pay page, for the confirmation when she is back", async () => {
    port.newsWaits = true;
    port.signedIn = true;
    await mount();
    await act(async () => useShop.setState({ customer: { name: "Priya Raman", email: "priya.r@example.com", news: false, address: { shipName: "Priya Raman", line1: "3410 Fir Ave", line2: "", city: "Portland", zip: "97214", regionId: Number(regionId("OR")) } } }));
    await priyasBasket();
    await visit({ view: "checkout" });
    await click($('.nl-co-news input[type="checkbox"]'));
    await next();
    await next();
    await pay();
    expect(left).toHaveLength(1);
    expect(keptHeld()?.newsWaits).toBe(true);
  });

  it("says nothing of the newsletter when her yes counted at once", async () => {
    await tickedAndOrdered();
    expect($(".nl-co-news-confirm")).toBeNull();
    expect(text()).not.toContain("confirm your newsletter");
  });

  it("no way to pay: 'We can't take orders right now'", async () => {
    port.offer = { online: false, test: false };
    port.world.base.settings.transferOn = false;
    await mount();
    await priyasBasket();
    await visit({ view: "checkout" });
    expect(text()).toContain("We can't take orders right now");
    expect($(".nl-co-pay")).toBeNull();
  });

  it("a ledger Adminium cannot reach: 'We can't take orders right now'", async () => {
    const quote = port.quote;
    port.quote = async (...args) => ({ ...(await quote(...args)), postings: [{ ledger: "stock", state: "unavailable" }] });
    await mount();
    await priyasBasket();
    await visit({ view: "checkout" });
    expect(text()).toContain("We can't take orders right now");
  });
});

describe("gift cards", () => {
  it("a gift card paying all of it: straight to the confirmation, paid", async () => {
    await mount();
    await act(async () => addToBasket(product("wool-beanie"), variant("NL-BEA-MOS"), 1, "shirt"));
    await settle();
    await act(async () => void useCard("H8WD3RTM7Q2K"));
    await settle();
    await toPay("OR");
    expect($(".nl-co-pay")?.textContent).toBe("Order and pay");
    expect(text()).toContain("Your gift card pays all of it.");
    await pay();
    expect(left).toEqual([]);
    expect($("h1")?.textContent).toBe("Thank you, Priya — NL-1067");
    expect(text()).toMatch(/Paid \$\d+\.\d\d/);
    expect(text()).toContain("Ships today, Tue 18 Aug");
    expect(text()).toContain("Gift card · 7Q2K");
    // Nothing is left to pay: Adminium is told so by the order's own link, no pay page is asked for, no sum is named.
    expect(port.covered).toEqual([{ via: "link", orderId: 1067 }]);
    expect(port.starts).toEqual([]);
    expect(text()).not.toContain("To pay");
  });

  it("the same where the shop takes bank transfers: paid at once, no bank details, no day to pay by", async () => {
    port.offer = { online: false, test: false };
    port.world.base.settings.transferOn = true;
    port.signedIn = true;
    await mount();
    await act(async () => useShop.setState({ customer: { name: "Priya Raman", email: "priya.r@example.com", news: true, address: { shipName: "Priya Raman", line1: "3410 Fir Ave", line2: "", city: "Portland", zip: "97214", regionId: Number(regionId("OR")) } } }));
    await act(async () => addToBasket(product("wool-beanie"), variant("NL-BEA-MOS"), 1, "shirt"));
    await settle();
    await act(async () => void useCard("H8WD3RTM7Q2K"));
    await settle();
    await visit({ view: "checkout" });
    await next();
    await next();
    expect(text()).toContain("Your gift card pays all of it.");
    expect(text()).not.toContain("The next page shows the shop’s bank details.");
    await pay();
    expect(places()[0]!.pay).toBe("transfer");
    expect(port.covered).toEqual([{ via: "link", orderId: 1067 }]);
    expect(text()).toMatch(/Paid \$\d+\.\d\d/);
    for (const asked of ["To pay", "Pay by", "by bank transfer"]) expect(text()).not.toContain(asked);
  });

  it("a page Adminium does not answer still asks for nothing", async () => {
    const payments = port.payments;
    port.payments = () => ({ ...payments(), covered: async () => Promise.reject(new Error("no")) });
    await mount();
    await act(async () => addToBasket(product("wool-beanie"), variant("NL-BEA-MOS"), 1, "shirt"));
    await settle();
    await act(async () => void useCard("H8WD3RTM7Q2K"));
    await settle();
    await toPay("OR");
    await pay();
    expect($("h1")?.textContent).toBe("Thank you, Priya — NL-1067");
    expect(text()).toMatch(/Paid \$\d+\.\d\d/);
    expect(text()).not.toContain("We can't take the payment right now.");
  });

  it("gift cards alone: no delivery step, the shopper's name and e-mail only", async () => {
    await mount();
    await act(async () => (await import("./store.ts")).addGift({ amountId: 1, amount: "25.00", toName: "Sam", toEmail: "sam@example.com", message: "" }));
    await settle();
    await visit({ view: "checkout" });
    expect([...document.querySelectorAll(".nl-co-step")].map((b) => b.textContent)).toEqual(["1Contact", "2Pay"]);
    await type("#co-name", "Priya Raman");
    await type("#co-email", "priya.r@example.com");
    await next();
    await pay();
    expect(places()[0]!.kind).toBe("gift");
    expect(places()[0]!.body.values).toEqual({ language: "en-US", name: "Priya Raman", email: "priya.r@example.com" });
  });
});

/** What was sent of a code and of a gift card, order by order. */
const taken = () => places().map((c) => ({ codes: (c.body.children.order_codes ?? []).map((r) => r.values.typed), card: c.body.children.payments?.[0]?.values.card_code ?? null, expect: c.call === "place" ? c.expect : null }));

describe("a code or a gift card still being looked at when the button is pressed", () => {
  it("goods: nothing goes at the price without it; pressed again, the order goes with it at the new total", async () => {
    await mount();
    await priyasBasket();
    await toPay("OR");
    const release = port.hold();
    await act(async () => {
      useCard("H8WD3RTM7Q2K");
      // The very press that follows, before the page has drawn anything.
      await Promise.race([placeOrder(), Promise.resolve()]);
    });
    await act(async () => $(".nl-co-pay")!.click());
    expect(places()).toHaveLength(0);
    expect($(".nl-co-pay")?.getAttribute("aria-disabled")).toBe("true");
    await act(async () => release());
    await settle();
    expect(places()).toHaveLength(0);
    await pay();
    expect(taken()).toEqual([{ codes: [], card: "H8WD3RTM7Q2K", expect: "217.00" }]);
  });

  it("gift cards alone: the button waits for the price with it", async () => {
    await mount();
    await act(async () => (await import("./store.ts")).addGift({ amountId: 1, amount: "25.00", toName: "Sam", toEmail: "sam@example.com", message: "" }));
    await settle();
    await visit({ view: "checkout" });
    await type("#co-name", "Priya Raman");
    await type("#co-email", "priya.r@example.com");
    await next();
    const release = port.hold();
    await act(async () => useCode("TRAIL15"));
    expect($(".nl-co-pay")?.getAttribute("aria-disabled")).toBe("true");
    await act(async () => void placeOrder());
    await act(async () => release());
    await settle();
    expect(places()).toHaveLength(0);
    // Gift cards qualify for no code: said beside the box, and the order goes once the shopper presses again.
    expect(text()).toContain("Nothing in your basket qualifies for this code.");
    await pay();
    expect(taken()).toEqual([{ codes: [], card: null, expect: "25.00" }]);
  });

  it("typed but never used: the press puts it on the order and sends nothing; the next one sends the order with it", async () => {
    await mount();
    await priyasBasket();
    await act(async () => addToBasket(product("cascade-45"), variant("NL-CAS45-SLA-SM"), 1, "backpack"));
    await toPay("OR");
    await type("#code-in2", "trail15");
    await pay();
    expect(places()).toHaveLength(0);
    expect($(".nl-co-summary")?.textContent).toContain("TRAIL15");
    expect(text()).toContain("It is on your order now. Check the total, then press again.");
    await type("#gift-in2", "H8WD-3RTM-7Q2K");
    await pay();
    expect(places()).toHaveLength(0);
    await pay();
    expect(taken()).toEqual([{ codes: ["TRAIL15"], card: "H8WD3RTM7Q2K", expect: expect.any(String) }]);
    expect(text()).not.toContain("It is on your order now.");
  });

  it("typed, never used and no good: the box says why, nothing is sent, and the next press sends the order without it", async () => {
    await mount();
    await priyasBasket();
    await toPay("OR");
    await type("#code-in2", "NOSUCH");
    await pay();
    expect(places()).toHaveLength(0);
    expect(text()).toContain("We don’t know that code.");
    expect(text()).not.toContain("It is on your order now.");
    await type("#gift-in2", "H8WD");
    await pay();
    expect(places()).toHaveLength(0);
    expect(text()).toContain("Enter the 12-character code from the e-mail.");
    await type("#gift-in2", "");
    await pay();
    expect(taken()).toEqual([{ codes: [], card: null, expect: "217.00" }]);
  });
});

describe("a reward the customer swapped points for", () => {
  const useIt = async () => {
    port.rewards["held:7"] = { name: "$5.00 off", off: 500 };
    await act(async () => useReward({ id: "7", name: "$5.00 off" }));
    await settle();
  };

  it("goes on the order after every code, and is said by its name, never by its number", async () => {
    await mount();
    await priyasBasket();
    await act(async () => addToBasket(product("cascade-45"), variant("NL-CAS45-SLA-SM"), 1, "backpack"));
    await useIt();
    await act(async () => useCode("TRAIL15"));
    await toPay("OR");
    expect(text()).not.toContain("held:");
    await pay();
    expect(taken()[0]?.codes).toEqual(["TRAIL15", "held:7"]);
  });

  it("gone by the time of the save: the dialog says it, the order stays without it, and the next press sends it", async () => {
    await mount();
    await priyasBasket();
    await useIt();
    await toPay("OR");
    delete port.rewards["held:7"];
    await pay();
    expect($('[role="alertdialog"]')?.textContent).toContain("$5.00 off");
    expect(useShop.getState().rewardNote).toBeNull();
    await click($(".nl-co-ref-order"));
    expect(taken().at(-1)).toEqual({ codes: [], card: null, expect: "217.00" });
  });

  it("refused by the dry run: off the order, with why, and a code beside it stays", async () => {
    await mount();
    await priyasBasket();
    await act(async () => addToBasket(product("cascade-45"), variant("NL-CAS45-SLA-SM"), 1, "backpack"));
    await act(async () => useCode("TRAIL15"));
    await settle();
    port.rewards["held:7"] = { name: "$5.00 off", off: 500, least: 100_000 };
    await act(async () => useReward({ id: "7", name: "$5.00 off" }));
    await settle();
    expect(useShop.getState()).toMatchObject({ codes: ["TRAIL15"], codeNote: null, reward: null, rewardNote: { kind: "minimum", amount: "1000.00" } });
    expect(useShop.getState().basketQuote?.state).toBe("ok");
  });
});

describe("a gift card Offers won't make", () => {
  it("says so before the button, which waits, and never blames a gift card nobody typed in", async () => {
    port.cardMin = 30;
    await mount();
    await act(async () => (await import("./store.ts")).addGift({ amountId: 1, amount: "25.00", toName: "Sam", toEmail: "sam@example.com", message: "" }));
    await settle();
    await visit({ view: "checkout" });
    await type("#co-name", "Priya Raman");
    await type("#co-email", "priya.r@example.com");
    await next();
    expect(text()).toContain("A gift card in your basket can’t be sold at this amount right now.");
    expect(document.querySelector<HTMLButtonElement>(".nl-co-pay")?.getAttribute("aria-disabled")).toBe("true");
    expect(text()).not.toContain("We don’t know that gift card.");
  });

  it("is told as the card the basket sells when the save refuses it, not as a gift card typed in", async () => {
    await mount();
    await act(async () => (await import("./store.ts")).addGift({ amountId: 1, amount: "25.00", toName: "Sam", toEmail: "sam@example.com", message: "" }));
    await settle();
    await visit({ view: "checkout" });
    await type("#co-name", "Priya Raman");
    await type("#co-email", "priya.r@example.com");
    await next();
    // Offers' least goes up between the quote and the save.
    port.cardMin = 30;
    await pay();
    expect(text()).toContain("A gift card in your basket can’t be sold at this amount right now.");
    expect(useShop.getState().cardNote).toBeNull();
  });
});

describe("Offers switched off by the owner", () => {
  const giftToSam = async () => act(async () => (await import("./store.ts")).addGift({ amountId: 1, amount: "25.00", toName: "Sam", toEmail: "sam@example.com", message: "" }));

  it("sells an order with nothing of Offers on it", async () => {
    port.offersOff = true;
    await mount();
    await priyasBasket();
    await toPay("OR");
    await pay();
    expect(places()).toHaveLength(1);
    expect(left).toHaveLength(1);
  });

  it("takes a typed code and a typed card off, says neither can be used now, and never that it doesn't know them", async () => {
    port.offersOff = true;
    await mount();
    await priyasBasket();
    await act(async () => void useCard("H8WD3RTM7Q2K"));
    await settle();
    await act(async () => void useCode("TRAIL15"));
    await settle();
    const s = useShop.getState();
    expect([s.codes, s.codeNote, s.card, s.cardNote, s.basketQuote?.state]).toEqual([[], { code: "TRAIL15", note: "off" }, null, "off", "ok"]);
    await toPay("OR");
    expect(text()).toContain("Codes can’t be used right now.");
    expect(text()).toContain("Gift cards can’t be used right now.");
    expect(text()).not.toContain("We don’t know");
    await pay();
    expect(places()).toHaveLength(1);
  });

  it("says a gift card in the basket can't be bought now, before the button, which waits", async () => {
    port.offersOff = true;
    await mount();
    await giftToSam();
    await settle();
    await visit({ view: "checkout" });
    await type("#co-name", "Priya Raman");
    await type("#co-email", "priya.r@example.com");
    await next();
    expect(text()).toContain("Gift cards can’t be bought right now.");
    expect(text()).not.toContain("at this amount");
    expect(document.querySelector<HTMLButtonElement>(".nl-co-pay")?.getAttribute("aria-disabled")).toBe("true");
  });

  it("is told at the save when it was switched off after the last look: the card for sale, and the card typed in", async () => {
    await mount();
    await giftToSam();
    await settle();
    await visit({ view: "checkout" });
    await type("#co-name", "Priya Raman");
    await type("#co-email", "priya.r@example.com");
    await next();
    port.offersOff = true;
    await pay();
    expect(text()).toContain("Gift cards can’t be bought right now.");
    expect(text()).not.toContain("That didn’t work");
  });

  it("lets go of a typed card at the save, and says why", async () => {
    await mount();
    await priyasBasket();
    await act(async () => void useCard("H8WD3RTM7Q2K"));
    await settle();
    await toPay("OR");
    port.offersOff = true;
    await pay();
    expect([useShop.getState().card, useShop.getState().cardNote]).toEqual([null, "off"]);
    await pay();
    expect(left).toHaveLength(1);
  });
});

describe("back from the pay page", () => {
  /** Priya pays online, leaves for the pay page, and comes back to a fresh page. */
  async function paidAndBack(state: FakePort["payState"]): Promise<void> {
    await mount();
    await priyasBasket();
    await toPay("OR");
    await pay();
    unmount();
    resetCheckout();
    resetShop(port);
    port.payState = state;
    window.history.replaceState(null, "", "/o");
    await act(async () => loadShop());
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    await act(async () => {
      root!.render(
        <I18nProvider>
          <PayReturn />
        </I18nProvider>,
      );
    });
    await settle(2);
  }

  it("checks the payment, then thanks her: paid, ships today, arrives", async () => {
    await paidAndBack("open");
    expect(heldCheckout()).toBe(true);
    expect($("h1")?.textContent).toBe("Checking your payment…");
    port.payState = "paid";
    await settle(8);
    expect($("h1")?.textContent).toBe("Thank you, Priya — NL-1067");
    expect(text()).toContain("We’ve e-mailed you a link to follow your order.");
    expect(text()).toContain("Paid $217.00");
    expect(text()).toContain("Ships today, Tue 18 Aug");
    expect(text()).toContain(`Arrives ${dayRange("2026-08-21", "2026-08-25", "en-US")}`);
    expect(text()).toContain("Basalt Rain Shell");
    expect(text()).toContain("Total$217.00");
    expect(byText("a", "See your order")?.getAttribute("href")).toBe("/o#LINK1067CODE00000000");
    expect(keptHeld()).toBeNull();
  });

  it("says 'Ships Wed 19 Aug' when the ships-by is not today", async () => {
    setOrderReader(async () => ({ status: "paid", ships_by: "2026-08-19", paid: "217.00" }));
    await paidAndBack("paid");
    expect(text()).toContain("Ships Wed 19 Aug");
  });

  it("the bank confirming it: don't pay again", async () => {
    await paidAndBack("confirming");
    await settle(4);
    expect($("h1")?.textContent).toBe("Your bank is confirming the payment");
    expect(text()).toContain("Please don’t pay again. We’ll e-mail you when it’s done.");
    expect(byText("a", "See your order")).not.toBeNull();
  });

  it("did not finish: nothing taken, the items held until the order's pay-by, Pay now again on the same order", async () => {
    await paidAndBack("failed");
    await settle(4);
    expect($("h1")?.textContent).toBe("The payment didn’t finish. Nothing was taken.");
    expect(text()).toContain("We’re holding your items until 12:10");
    left = [];
    await click(byText("button", "Pay $217.00 now"));
    expect(port.starts).toEqual([{ via: "link", orderId: 1067 }]);
    expect(left).toEqual(["https://pay.example/1067"]);
  });

  it("a pay link Adminium will not give: 'We can't take the payment right now.'", async () => {
    await paidAndBack("failed");
    await settle(4);
    port.payments = () => ({ available: async () => ({ online: true, test: false }), state: async () => "failed", start: async () => Promise.reject(new Error("no")), covered: async () => ({}) });
    await click(byText("button", "Pay $217.00 now"));
    expect($("h1")?.textContent).toBe("We can't take the payment right now.");
  });

  it("not paid in time: cancelled, nothing taken", async () => {
    await paidAndBack("expired");
    await settle(4);
    expect($("h1")?.textContent).toBe("This order was cancelled because it wasn’t paid within 30 minutes. Nothing was taken.");
    expect(byText("a", "Back to the shop")).not.toBeNull();
  });

  it("paid after it was cancelled: a refund on its way", async () => {
    setOrderReader(async () => ({ status: "cancelled", cancel_reason: "unpaid" }));
    await paidAndBack("paid");
    await settle(4);
    expect($("h1")?.textContent).toBe("We took your payment after this order was cancelled. We'll refund it.");
  });

  it("says the gift card is held while a card pays part of it", async () => {
    const held: Held = {
      order: { id: 1067, number: "NL-1067", status: "paying", total: "217.00", due: "167.00", pay_by: "2026-08-18T19:10:00.000Z" },
      lines: [],
      gifts: [],
      applied: [],
      payment: { amount: "50.00", due: "167.00" },
      name: "Priya Raman",
      service: "Standard",
      online: true,
      token: "LINK",
      card: "7Q2K",
    };
    keepHeld(held);
    port.payState = "failed";
    await act(async () => loadShop());
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    await act(async () => {
      root!.render(
        <I18nProvider>
          <PayReturn />
        </I18nProvider>,
      );
    });
    await settle(4);
    expect(text()).toContain("Your gift card is held for this order.");
    expect(byText("button", "Pay $167.00 now")).not.toBeNull();
    expect(useCheckout.getState().back).toBe("failed");
  });

  it("is not the order page's when its address carries a link code", async () => {
    keepHeld({ order: { id: 1 }, lines: [], gifts: [], applied: [], payment: null, name: "", service: null, online: true, token: null, card: null });
    window.history.replaceState(null, "", "/o#ABC");
    expect(heldCheckout()).toBe(false);
    window.history.replaceState(null, "", "/o");
    expect(heldCheckout()).toBe(true);
  });
});
