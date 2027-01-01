// @vitest-environment jsdom
/**
 * THE SHOP'S LEGAL DUTIES (plan 83, OS-L), FROM THE SAMPLE WORLD, EU ON AND OFF.
 *
 * Northline is a US shop: its EU parts are off and it has no legal notice
 * yet. Each test that needs the EU parts turns them on the way Adminium
 * would answer (`eu_on`), and writes the shop's own texts where it needs
 * them. The whole shop side is mounted against the stand-in for Adminium
 * (`testing.ts`). Product research, not legal advice.
 */
import { CONTRACT_STEP_WORDS } from "@adminiumjs/legal-kit";
import { contractButtonProblems } from "@adminiumjs/skin-kit/testing";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "../i18n/index.tsx";
import { resetCheckout } from "./checkout.ts";
import { setLeave, setOrderReader } from "./pay.ts";
import ShopApp from "./ShopApp.tsx";
import { addToBasket, go, resetShop } from "./store.ts";
import { fakePort, type FakePort } from "./testing.ts";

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

async function mount(path = "/", locale = "en-US"): Promise<void> {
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

const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector);
const $$ = <T extends HTMLElement = HTMLElement>(selector: string) => [...document.querySelectorAll<T>(selector)];
const words = (el: Element | null) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();
const main = () => words($("main"));
const byText = (selector: string, text: string) => $$(selector).find((el) => words(el) === text) ?? null;

async function click(el: Element | null): Promise<void> {
  if (el === null) throw new Error("nothing to click");
  await act(async () => (el as HTMLElement).click());
  await settle();
}

async function type(selector: string, value: string): Promise<void> {
  const el = $<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(selector);
  if (el === null) throw new Error(`nothing to type into: ${selector}`);
  const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value")!.set!;
  await act(async () => {
    setter.call(el, value);
    el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
  });
  await settle(2);
}

const settings = () => port.world.base.settings;
const euOn = () => Object.assign(settings(), { euOn: true });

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
});

// ── the band (P4 A) ───────────────────────────────────────────────────────

describe("the legal band", () => {
  it("EU off: the legal notice, terms, privacy and shipping; no withdrawal page and no 'Cancel a contract'", async () => {
    await mount("/");
    const band = $("[data-kit-band]")!;
    expect([...band.querySelectorAll("a")].map(words)).toEqual(["Legal notice", "Terms", "Privacy", "Shipping & returns"]);
    expect(band.querySelector("[data-band-cancel]")).toBeNull();
  });

  it("EU on: the withdrawal page too, and 'Cancel a contract' apart, with no sign-in", async () => {
    euOn();
    await mount("/");
    const band = $("[data-kit-band]")!;
    expect([...band.querySelectorAll(".nl-band-link")].map(words)).toEqual(["Legal notice", "Terms", "Privacy", "Withdrawal", "Shipping & returns", "Your legal guarantee rights"]);
    const cancel = band.querySelector<HTMLAnchorElement>("[data-band-cancel]")!;
    expect(words(cancel)).toBe("Cancel a contract");
    expect(cancel.getAttribute("href")).toBe("/withdraw");
    await click(cancel);
    expect(words($("h1"))).toBe("Cancel a contract");
  });

  it("EU on in German: 'Vertrag widerrufen' and 'Impressum'", async () => {
    euOn();
    await mount("/", "de-DE");
    const band = $("[data-kit-band]")!;
    expect(words(band.querySelector("[data-band-cancel]"))).toBe("Vertrag widerrufen");
    expect(words(band.querySelector(".nl-band-link"))).toBe("Impressum");
  });

  it("draws on the withdrawal steps and the checkout too", async () => {
    euOn();
    await mount("/withdraw");
    expect($("[data-kit-band] [data-band-cancel]")?.getAttribute("aria-current")).toBe("page");
    await act(async () => {
      addToBasket(port.world.products.find((p) => p.slug === "wool-beanie")!, port.world.variants.find((v) => v.sku === "NL-BEA-MOS")!, 1, "shirt");
      go({ view: "checkout" });
    });
    await settle();
    expect($("[data-kit-band] [data-band-cancel]")).not.toBeNull();
  });
});

// ── the legal text pages (P4 B) ───────────────────────────────────────────

describe("the legal text pages", () => {
  it("the legal notice: a placeholder while it is empty, whatever the EU switch says", async () => {
    await mount("/legal-notice");
    expect(words($("h1"))).toBe("Legal notice");
    expect(main()).toContain("The shop hasn’t written this page yet.");
    expect(byText("button", "Print this page")).not.toBeNull();
  });

  it("the legal notice: the shop's own words, a paragraph each", async () => {
    Object.assign(settings(), { legalNotice: "Northline Outfitters LLC\n\nRun by A. Example, Portland, Oregon." });
    await mount("/legal-notice");
    expect($$(".nl-prose--text").map(words)).toEqual(["Northline Outfitters LLC", "Run by A. Example, Portland, Oregon."]);
  });

  it("a text in legal-kit's small Markdown: its headings, lists and safe links drawn as such, never as HTML", async () => {
    Object.assign(settings(), { terms: "## Delivery\n\nWe ship in 2 days.\n\n- One\n- Two\n\nSee [our page](https://example.com/terms) or [this](ftp://example.com/x).\n\n<b>not bold</b>" });
    await mount("/terms");
    expect(words($(".nl-legal-h"))).toBe("Delivery");
    expect($$(".nl-help-body > .nl-legal-list li").map(words)).toEqual(["One", "Two"]);
    const links = $$(".nl-help-body a[href^='https']");
    expect(links.map((a) => a.getAttribute("href"))).toEqual(["https://example.com/terms"]);
    expect(main()).toContain("this (ftp://example.com/x)");
    expect(document.querySelector(".nl-help-body b")).toBeNull();
    expect(main()).toContain("<b>not bold</b>");
  });

  it("the model form names the business Adminium keeps for this install, where it names one (0.3.86)", async () => {
    euOn();
    port.world.base.legal = { version: 2, identity: { name: "Brindle Yarns GmbH", address: "Lindenstr. 4\n10969 Berlin", email: "hello@brindle.example", phone: null } };
    await mount("/withdrawal");
    expect(words($("[data-model-form]"))).toContain("To Brindle Yarns GmbH, Lindenstr. 4, 10969 Berlin, hello@brindle.example:");
  });

  it("the withdrawal information: the shop's text, then the EU model form with the shop's own name, address and e-mail", async () => {
    euOn();
    Object.assign(settings(), { withdrawalInfo: "You may withdraw within the period our terms give." });
    await mount("/withdrawal");
    expect(words($("h1"))).toBe("Withdrawal");
    expect(words($(".nl-prose--text"))).toBe("You may withdraw within the period our terms give.");
    const form = $("[data-model-form]")!;
    expect(words(form.querySelector("h2"))).toBe("Model withdrawal form");
    expect(words(form)).toContain("To Northline, 1400 NW Kearney St, Suite 210, Portland, OR 97209, hello@northline.example:");
    expect(words(form)).toContain("Name of consumer(s),");
    expect(words(form)).toContain("(*) Delete as appropriate.");
    expect(form.querySelector(".nl-legal-tag")).toBeNull();
    expect(byText("button", "Print the form")).not.toBeNull();
  });

  it("the withdrawal information in German is the statutory 'Muster-Widerrufsformular'; in Chinese a labelled translation", async () => {
    euOn();
    await mount("/withdrawal", "de-DE");
    expect(main()).toContain("Der Shop hat diese Seite noch nicht geschrieben.");
    expect(words($("[data-model-form] h2"))).toBe("Muster-Widerrufsformular");
    expect(words($("[data-model-form]"))).toContain("Hiermit widerrufe(n) ich/wir (*)");
    await act(async () => root?.unmount());
    host?.remove();
    await mount("/withdrawal", "zh-CN");
    expect(words($("[data-model-form] .nl-legal-tag"))).toBe("欧盟示范表格的译文，仅供参考。");
  });

  it("the help pages' side nav lists the withdrawal page only while the EU parts are on", async () => {
    await mount("/legal-notice");
    expect($$(".nl-help-nav a").map(words)).not.toContain("Withdrawal");
    await act(async () => root?.unmount());
    host?.remove();
    euOn();
    await mount("/legal-notice");
    expect($$(".nl-help-nav a").map(words)).toContain("Withdrawal");
  });
});

describe("the right to cancel beside the shop's own returns", () => {
  const line = () => $("[data-legal='right-to-cancel']");

  it("EU off: nothing but the shop's own returns", async () => {
    await mount("/help/shipping");
    expect(line()).toBeNull();
  });

  it("EU on: 14 days from the arrival, the standard shipping of a whole order back too, and the way to both pages", async () => {
    euOn();
    await mount("/help/shipping");
    expect(words(line())).toBe("Your legal right to cancel stands apart from this. Within 14 days of the day your order arrives, you can cancel without giving a reason: choose “Cancel a contract”. If you cancel the whole order, we refund the standard shipping too. Read more under “Withdrawal”.");
    expect([...line()!.querySelectorAll("a")].map((a) => a.getAttribute("href"))).toEqual(["/withdraw", "/withdrawal"]);
  });

  it("stands beside the shop's own returns text too, and in German names the button as the law does", async () => {
    euOn();
    Object.assign(settings(), { returnsText: "Send it back within 30 days." });
    await mount("/help/shipping", "de-DE");
    expect(document.body.textContent).toContain("Send it back within 30 days.");
    expect(words(line())).toContain("wählen Sie „Vertrag widerrufen“".replace("wählen", "Wählen"));
  });
});

// ── "Cancel a contract" (P4 C) ────────────────────────────────────────────

async function stepOne(v: { name?: string; order?: string; email?: string; some?: string } = {}): Promise<void> {
  await type("#wd-name", v.name ?? "Priya Raman");
  await type("#wd-order", v.order ?? "nl-1043 ");
  if (v.some !== undefined) {
    await click($("input[name='wd-scope'][value='some']"));
    await type("#wd-which", v.some);
  }
  await type("#wd-email", v.email ?? "priya.r@example.com");
  await click(byText("button", "Cancel the contract"));
}

describe("cancel a contract", () => {
  it("step 1 asks only for the name, the order number, the whole order or some items, and an e-mail: never the order's pieces", async () => {
    euOn();
    await mount("/withdraw");
    expect(words($(".nl-legal-step"))).toBe("Step 1 of 2");
    expect($$("main form label, main form legend").map(words)).toEqual(["Your name", "Order number", "What you’re cancelling", "The whole order", "Some items", "E-mail for the receipt"]);
    expect($<HTMLInputElement>("input[value='all']")!.checked).toBe(true);
    expect(port.calls).toEqual([]);
  });

  it("ties each missing field's message to it, and focuses the first", async () => {
    await mount("/withdraw");
    await click($("input[name='wd-scope'][value='some']"));
    await click(byText("button", "Cancel the contract"));
    expect(words($("#wd-name-err"))).toBe("Put in the name the order was placed in.");
    expect(words($("#wd-order-err"))).toBe("Put in the order number. It’s on your confirmation e-mail.");
    expect(words($("#wd-which-err"))).toBe("Say which items you’re cancelling.");
    expect(words($("#wd-email-err"))).toContain("Put in an e-mail address for the receipt");
    expect(document.activeElement?.id).toBe("wd-name");
    expect($("#wd-which")!.getAttribute("aria-describedby")).toBe("wd-which-hint wd-which-err");
    expect(port.withdrawals).toEqual([]);
  });

  it("step 2 repeats it as typed; 'Confirm the cancellation' sends it; the done page has the reference, the time, Print", async () => {
    euOn();
    await mount("/withdraw");
    await stepOne({ some: "the rain shell in M" });
    expect(words($(".nl-legal-step"))).toBe("Step 2 of 2");
    expect(words($("h1"))).toBe("Check it and send it");
    expect($$(".nl-legal-fact").map(words)).toEqual(["NamePriya Raman", "Order numbernl-1043", "CancellingSome items: the rain shell in M", "Receipt topriya.r@example.com"]);
    expect(port.withdrawals).toEqual([]);
    await click(byText("button", "Confirm the cancellation"));
    expect(port.withdrawals).toHaveLength(1);
    const [sent] = port.withdrawals;
    expect(sent).toMatchObject({ name: "Priya Raman", order_ref: "nl-1043", scope: "some", which: "the rain shell in M", email: "priya.r@example.com", language: "en-US" });
    expect(sent!.clientKey).toMatch(/\S+/);
    expect(words($("h1"))).toBe("Received");
    expect($("[role='status'].nl-legal-done")).not.toBeNull();
    expect(main()).toContain("A receipt is on its way to priya.r@example.com.");
    expect(main()).toContain("The shop checks it against the order and replies.");
    const facts = $$(".nl-legal-fact").map(words);
    expect(facts[0]).toBe("ReferenceWD-1001");
    expect(facts[1]).toBe("ReceivedTuesday 18 August 2026 · 7:05");
    expect(byText("button", "Print")).not.toBeNull();
    // Nothing was looked up: no order read, no dry run, no other write.
    expect(port.calls).toEqual([]);
  });

  it("the whole order: no 'which' is sent", async () => {
    await mount("/withdraw");
    await stepOne({ order: "anything at all" });
    await click(byText("button", "Confirm the cancellation"));
    expect(port.withdrawals[0]).toMatchObject({ order_ref: "anything at all", scope: "all" });
    expect(port.withdrawals[0]!.which).toBeUndefined();
    expect(words($("h1"))).toBe("Received");
  });

  it("the same done page whatever was typed: an order that does not exist reads exactly like one that does", async () => {
    await mount("/withdraw");
    await stepOne({ order: "NL-9999" });
    await click(byText("button", "Confirm the cancellation"));
    const first = main().replace(/WD-\d+/, "WD-x").replace("NL-9999", "#");
    await act(async () => root?.unmount());
    host?.remove();
    await mount("/withdraw");
    await stepOne({ order: "NL-1043" });
    await click(byText("button", "Confirm the cancellation"));
    expect(main().replace(/WD-\d+/, "WD-x").replace("NL-1043", "#")).toBe(first);
  });

  it("'Go back and change it' keeps what was typed", async () => {
    await mount("/withdraw");
    await stepOne();
    await click(byText("button", "Go back and change it"));
    expect($<HTMLInputElement>("#wd-name")!.value).toBe("Priya Raman");
    expect($<HTMLInputElement>("#wd-order")!.value).toBe("nl-1043 ");
  });

  it("too many tries: one line inside step 2's card, and it stays on step 2 (CD11)", async () => {
    await mount("/withdraw");
    await stepOne();
    port.refuseWithdrawal = { code: "RATE_LIMITED", status: 429, column: null, child: null, index: null, reason: null, changed: null, retryAfter: 60, params: {} };
    await click(byText("button", "Confirm the cancellation"));
    expect(words($(".nl-legal-card [role='alert']"))).toBe("Too many tries from here. Wait a few minutes, then send it again.");
    expect(words($("h1"))).toBe("Check it and send it");
    expect(port.withdrawals).toEqual([]);
    await click(byText("button", "Confirm the cancellation"));
    expect(words($("h1"))).toBe("Received");
  });

  it("the caps per address and per IP read as too many tries too", async () => {
    await mount("/withdraw");
    await stepOne();
    port.refuseWithdrawal = { code: "PUBLIC_LIMIT_REACHED", status: 409, column: null, child: null, index: null, reason: null, changed: null, retryAfter: null, params: {} };
    await click(byText("button", "Confirm the cancellation"));
    expect(words($(".nl-legal-card [role='alert']"))).toBe("Too many tries from here. Wait a few minutes, then send it again.");
  });

  it("anything else: try again, still on step 2", async () => {
    await mount("/withdraw");
    await stepOne();
    port.refuseWithdrawal = { code: "PUBLIC_WRITE_REFUSED", status: 400, column: null, child: null, index: null, reason: null, changed: null, retryAfter: null, params: {} };
    await click(byText("button", "Confirm the cancellation"));
    expect(words($(".nl-legal-card [role='alert']"))).toBe("That didn’t go through. Try again.");
    expect(words($("h1"))).toBe("Check it and send it");
  });

  it("an order number with more than eight digits, or 'which' with more than six, is said on its field before step 2", async () => {
    await mount("/withdraw");
    // A phone number typed as the order number: the receipt goes to any address, so it never carries one.
    await stepOne({ order: "+49 170 1234 5678", some: "the shell, call 0170 123" });
    expect(words($("h1"))).not.toBe("Check it and send it");
    expect(words($("#wd-order-err"))).toBe("That’s more numbers than this box takes. Leave out any phone number.");
    expect(words($("#wd-which-err"))).toBe("That’s more numbers than this box takes. Leave out any phone number.");
    expect(document.activeElement?.id).toBe("wd-order");
    // Eight and six are taken.
    await type("#wd-order", "NL-1043 5678");
    await type("#wd-which", "2 of 3 shirts, size 44");
    await click(byText("button", "Cancel the contract"));
    expect(words($("h1"))).toBe("Check it and send it");
    expect(port.withdrawals).toEqual([]);
  });

  it("an address, a link or a sign Adminium refuses is said on its field; 'which' is sent on one line", async () => {
    await mount("/withdraw");
    await stepOne({ name: "Priya <b>Raman</b>", order: "see www.example.com", some: "x" });
    expect(words($("#wd-name-err"))).toBe("Use words, numbers and ordinary punctuation: no web or e-mail address, and none of / # @ < > = %.");
    expect(words($("#wd-order-err"))).toBe("Use words, numbers and ordinary punctuation: no web or e-mail address, and none of / # @ < > = %.");
    await type("#wd-name", "Priya Raman");
    await type("#wd-order", "NL-1043");
    await type("#wd-which", "the shell\nand the gloves");
    await click(byText("button", "Cancel the contract"));
    await click(byText("button", "Confirm the cancellation"));
    expect(port.withdrawals[0]).toMatchObject({ order_ref: "NL-1043", which: "the shell and the gloves" });
  });

  it("a field Adminium refuses anyway takes it back to step 1, said on that field", async () => {
    await mount("/withdraw");
    await stepOne();
    port.refuseWithdrawal = { code: "PUBLIC_WRITE_REFUSED", status: 400, column: "order_ref", child: null, index: null, reason: null, changed: null, retryAfter: null, params: {} };
    await click(byText("button", "Confirm the cancellation"));
    expect(words($(".nl-legal-step"))).toBe("Step 1 of 2");
    expect(words($("#wd-order-err"))).toBe("Use words, numbers and ordinary punctuation: no web or e-mail address, and none of / # @ < > = %.");
    expect(document.activeElement?.id).toBe("wd-order");
    expect($<HTMLInputElement>("#wd-order")!.value).toBe("nl-1043 ");
    expect(port.withdrawals).toEqual([]);
  });

  it("in German the two buttons are the law's: 'Vertrag widerrufen', then 'Widerruf bestätigen'", async () => {
    euOn();
    await mount("/withdraw", "de-DE");
    expect(byText("button", "Vertrag widerrufen")).not.toBeNull();
    await type("#wd-name", "Jana Beispiel");
    await type("#wd-order", "NL-1043");
    await type("#wd-email", "jana@example.com");
    await click(byText("button", "Vertrag widerrufen"));
    expect(byText("button", "Widerruf bestätigen")).not.toBeNull();
  });
});

// ── the checkout (P4 D and E) ─────────────────────────────────────────────

async function toPay(): Promise<void> {
  await act(async () => {
    addToBasket(port.world.products.find((p) => p.slug === "basalt-shell")!, port.world.variants.find((v) => v.sku === "NL-BSH-EMB-M")!, 1, "shirt");
    addToBasket(port.world.products.find((p) => p.slug === "wool-beanie")!, port.world.variants.find((v) => v.sku === "NL-BEA-MOS")!, 1, "shirt");
  });
  await settle();
  await act(async () => go({ view: "checkout" }));
  await settle();
  await type("#co-email", "priya.r@example.com");
  await click(byText("button", "Continue"));
  await type("#co-ship-name", "Priya Raman");
  await type("#co-line1", "3410 Fir Ave");
  await type("#co-city", "Portland");
  await type("#co-zip", "97214");
  await type("#co-region", String(port.world.regions.find((r) => r.code === "OR")!.id));
  await settle();
  await click(byText("button", "Continue"));
}

describe("the checkout's legal lines", () => {
  it("at its start: where the shop delivers and how one can pay", async () => {
    await mount("/");
    await act(async () => {
      addToBasket(port.world.products.find((p) => p.slug === "wool-beanie")!, port.world.variants.find((v) => v.sku === "NL-BEA-MOS")!, 1, "shirt");
      go({ view: "checkout" });
    });
    await settle();
    const start = $("[data-legal='start']")!;
    expect(start.compareDocumentPosition($(".nl-co-grid")!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(words(start)).toContain("Where we deliver: We ship to the 50 states and DC.");
    expect(words(start)).toContain("How you can pay: By card or another way the secure pay page offers. A gift card can pay all or part of it.");
  });

  it("payments off: bank transfer for customers who are signed in", async () => {
    port.offer = { online: false, test: false };
    await mount("/");
    await act(async () => {
      addToBasket(port.world.products.find((p) => p.slug === "wool-beanie")!, port.world.variants.find((v) => v.sku === "NL-BEA-MOS")!, 1, "shirt");
      go({ view: "checkout" });
    });
    await settle();
    expect(words($("[data-legal='start']"))).toContain("How you can pay: By bank transfer, for customers who are signed in.");
  });

  it("EU off: above the button the main points and the terms and privacy links; no guarantee box, no acceptance tick", async () => {
    await mount("/");
    await toPay();
    const before = $("[data-legal='before-order']")!;
    expect(before.compareDocumentPosition($(".nl-co-pay")!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(words(before.querySelector("h3"))).toBe("What you’re ordering");
    // "How your contract is made" (legal-kit's), folded above the button: its title, the shop's own steps, the press.
    const steps = before.querySelector("details[data-legal='contract-steps']")!;
    expect(steps.hasAttribute("open")).toBe(false);
    expect(words(steps.querySelector("summary"))).toBe(CONTRACT_STEP_WORDS["en-US"].title);
    expect(words(steps)).toContain("Contact");
    expect(words(steps)).toContain("Order and pay");
    expect([...before.querySelectorAll("li")].filter((li) => li.closest("[data-legal='contract-steps']") === null).map(words)).toEqual(["Basalt Rain Shell · Ember · M × 1$189.00", "Wool Beanie · Moss × 1$28.00", "Delivery · Standard$0.00", "Total$217.00"].map((w) => w));
    expect(before.querySelector("[data-legal='guarantee']")).toBeNull();
    expect([...before.querySelectorAll(".nl-co-accept a")].map((a) => [words(a), a.getAttribute("href"), a.getAttribute("target")])).toEqual([
      ["Terms of sale", "/terms", "_blank"],
      ["Privacy", "/privacy", "_blank"],
    ]);
    expect(document.querySelector(".nl-co-main input[type='checkbox'][required]")).toBeNull();
    expect(words($(".nl-co-pay"))).toBe("Order and pay");
  });

  it("EU on: the legal-guarantee box directly above the links and the button, and the withdrawal link", async () => {
    euOn();
    await mount("/");
    await toPay();
    const box = $("[data-legal='guarantee']")!;
    expect(box.getAttribute("role")).toBe("note");
    expect(words(box.querySelector("h3"))).toBe("Legal guarantee");
    expect(words(box)).toContain("the law gives you at least two years from delivery");
    expect(box.querySelector(".nl-legal-tag")).toBeNull();
    expect(box.querySelector("[data-legal='guarantee-open'] img")!.getAttribute("src")).toContain("/en");
    expect([...document.querySelectorAll(".nl-co-accept a")].map(words)).toEqual(["Terms of sale", "Privacy", "Withdrawal"]);
    expect(words($(".nl-co-pay"))).toBe("Order and pay");
    // The kit's contract button (CD32): its class and mark, outside every slot, no skin class, never the amount.
    expect($(".nl-co-pay")?.matches(".kit-contract[data-kit-contract]")).toBe(true);
    expect(contractButtonProblems(document)).toEqual([]);
    await click($(".nl-co-pay"));
    expect(port.calls.filter((c) => c.call === "place")).toHaveLength(1);
  });

  it.each([
    ["en-US", "Your legal guarantee rights", "en", "https://europa.eu/youreurope/citizens/consumers/shopping/guarantees/index_en.htm", false],
    ["de-DE", "Ihre gesetzlichen Gewährleistungsrechte", "de", "https://europa.eu/youreurope/citizens/consumers/shopping/guarantees-returns/index_de.htm", false],
    ["zh-TW", "您的法定保固權利", "en", "https://europa.eu/youreurope/citizens/consumers/shopping/guarantees/index_en.htm", true],
  ])("EU on, in %s: the EU's own notice opens from a product's page and from the band, whole, with its link, and Escape closes it", async (locale, line, file, href, translated) => {
    euOn();
    await mount("/p/wool-beanie", locale);
    const openers = [...document.querySelectorAll<HTMLButtonElement>("[data-legal='guarantee-open']")];
    expect(openers.map(words)).toEqual([line, line]);
    for (const opener of openers) {
      opener.focus();
      await click(opener);
      const notice = $("[data-legal='guarantee-notice']")!;
      expect(notice.closest("[data-slot]")).toBeNull();
      expect(notice.querySelector("img")!.getAttribute("src")).toContain(`/${file}`);
      expect(notice.querySelector("img")!.alt.length).toBeGreaterThan(100);
      expect(notice.querySelector("a")!.getAttribute("href")).toBe(href);
      expect(notice.querySelector(".nl-eunotice-note") !== null).toBe(translated);
      await act(async () => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
      expect($("[data-legal='guarantee-notice']")).toBeNull();
    }
  });

  it("EU off: nothing opens the EU's notice", async () => {
    await mount("/p/wool-beanie");
    expect($("[data-legal='guarantee-open']")).toBeNull();
  });

  it.each([
    ["de-DE", "Zahlungspflichtig bestellen", "Gesetzliche Gewährleistung", null],
    ["fr-FR", "Commande avec obligation de paiement", "Garantie légale de conformité", null],
    ["ar-EG", "اطلب مع الالتزام بالدفع", "الضمان القانوني", "ترجمة للاطلاع فقط"],
    ["zh-TW", "下單並付款", "法定保固", "譯文，僅供參考"],
  ])("in %s the button says %s; the guarantee box is %s, labelled a translation where the language is not an EU one", async (locale, button, title, tag) => {
    euOn();
    await mount("/", locale);
    await act(async () => {
      addToBasket(port.world.products.find((p) => p.slug === "wool-beanie")!, port.world.variants.find((v) => v.sku === "NL-BEA-MOS")!, 1, "shirt");
    });
    await settle();
    await act(async () => go({ view: "checkout" }));
    await settle();
    await type("#co-email", "jana@example.com");
    await click($(".nl-co-next"));
    await type("#co-ship-name", "Jana Beispiel");
    await type("#co-line1", "3410 Fir Ave");
    await type("#co-city", "Portland");
    await type("#co-zip", "97214");
    await type("#co-region", String(port.world.regions.find((r) => r.code === "OR")!.id));
    await settle();
    await click($(".nl-co-next"));
    expect(words($(".nl-co-pay"))).toBe(button);
    expect(words($("[data-legal='guarantee'] h3"))).toBe(title);
    expect($("[data-legal='guarantee'] .nl-legal-tag")?.textContent ?? null).toBe(tag);
  });
});
