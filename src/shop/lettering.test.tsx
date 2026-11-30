// @vitest-environment jsdom
/**
 * THE BUYER'S WORDS ON A PIECE (plan 84 §1b), AS A SHOPPER MEETS THEM.
 *
 * The rules first (one cleaning, one count, what a field refuses), then the
 * shop mounted against the sample world, where the insulated bottle takes a
 * name of up to twelve characters: the field, Add refused until the words fit,
 * two names in one size as two lines and the same name as one, the order body,
 * one stock shared by a variant's lines, a refusal of a line's words landing
 * on its line, and the cancel a paid order with words no longer offers.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "../i18n/index.tsx";
import { canCancel } from "./after.ts";
import { cleanWords, countWords, lineKeyOf, wordsTrouble } from "./lettering.ts";
import ShopApp from "./ShopApp.tsx";
import { go, heldElsewhere, lineRoom, orderBody, requoteBasket, resetShop, useShop, type BasketLine } from "./store.ts";
import { fakePort, type FakePort } from "./testing.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const BOTTLE = { lettering: { max: 12, prompt: "Name on the bottle", hint: null } };

describe("the words' rules", () => {
  it("cleans to the composed form, one space between words, trimmed", () => {
    expect(cleanWords("  Lena   Marie \n")).toBe("Lena Marie");
    expect(cleanWords("Le na")).toBe("Le na");
    // A decomposed "ë" (e + combining diaeresis) is the composed one: one character, as a person counts it.
    const decomposed = "Zoë";
    expect(cleanWords(decomposed)).toBe("Zoë");
    expect(countWords(cleanWords(decomposed))).toBe(3);
  });

  it("says what is wrong, or nothing when the words fit", () => {
    expect(wordsTrouble(BOTTLE, "Lena")).toBeNull();
    expect(wordsTrouble(BOTTLE, "Lena 10")).toBeNull();
    expect(wordsTrouble(BOTTLE, "Zoë-Marie")).toBeNull();
    expect(wordsTrouble(BOTTLE, "  ")).toBe("missing");
    expect(wordsTrouble(BOTTLE, "Maximiliane B")).toBe("long");
    expect(wordsTrouble(BOTTLE, "lena@home")).toBe("marks");
    expect(wordsTrouble(BOTTLE, "#10 Lena")).toBe("marks");
    expect(wordsTrouble(BOTTLE, "Lena 🐱")).toBe("marks");
    expect(wordsTrouble(BOTTLE, "12345")).toBe("digits");
    // A product that takes no words: none is fine, any is refused.
    expect(wordsTrouble({ lettering: null }, "")).toBeNull();
    expect(wordsTrouble({ lettering: null }, "Lena")).toBe("off");
  });

  it("keys a line by its variant and its words, case and accents counting", () => {
    expect(lineKeyOf(7, " Lena ")).toBe(lineKeyOf(7, "Lena"));
    expect(lineKeyOf(7, "Lena")).not.toBe(lineKeyOf(7, "LENA"));
    expect(lineKeyOf(7, null)).toBe(lineKeyOf("7", ""));
  });
});

let port: FakePort;
let root: Root | null = null;
let host: HTMLDivElement;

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

const field = () => document.getElementById("nl-words") as HTMLInputElement | null;
const addButton = () => document.querySelector<HTMLButtonElement>(".nl-btn--add");
const press = async (el: Element | null) => {
  expect(el).not.toBeNull();
  await act(async () => {
    (el as HTMLElement).click();
  });
  await settle();
};
/** Types into a React-controlled input as a person does. */
const type = async (input: HTMLInputElement, value: string) => {
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await settle(2);
};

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

describe("a product that takes the buyer's words", () => {
  it("asks for them in the buy host, and Add waits until they fit", async () => {
    await mount();
    await act(async () => go({ view: "product", slug: "insulated-750" }));
    await settle();
    const input = field();
    expect(input).not.toBeNull();
    expect(document.querySelector('label[for="nl-words"]')?.textContent).toBe("Name on the bottle");
    expect(document.body.textContent).toContain("Engraved in capitals, under the logo");
    expect(document.body.textContent).toContain("Made with your words: it can't be returned unless it's faulty.");
    // Empty: Add says what to do first, and a press goes to the field with its message.
    expect(addButton()?.textContent).toContain("Type the words first");
    expect(addButton()?.getAttribute("aria-disabled")).toBe("true");
    await press(addButton());
    expect(document.activeElement).toBe(field());
    expect(document.getElementById("nl-words-err")?.textContent).toContain("Type the words to print first.");
    expect(useShop.getState().basket).toHaveLength(0);
    // Too long: said at once, counted as Adminium counts it.
    await type(field()!, "Maximiliane B");
    expect(field()!.getAttribute("aria-invalid")).toBe("true");
    expect(document.querySelector(".nl-words-count")?.textContent).toBe("13 of 12");
    await press(addButton());
    expect(useShop.getState().basket).toHaveLength(0);
  });

  it("makes two names two lines, and the same name one line", async () => {
    await mount();
    await act(async () => go({ view: "product", slug: "insulated-750" }));
    await settle();
    await type(field()!, "  Lena ");
    await press(addButton());
    await type(field()!, "Tom");
    await press(addButton());
    await type(field()!, "Lena");
    await press(addButton());
    const lines = useShop.getState().basket;
    expect(lines.map((l) => [l.words, l.qty])).toEqual([
      ["Lena", 2],
      ["Tom", 1],
    ]);
    // The order sends each line's words; the basket's drawer prints them.
    const body = orderBody({});
    expect(body.children.order_lines?.map((l) => l.values.lettering)).toEqual(["Lena", "Tom"]);
    expect(document.body.textContent).toContain("Printed: “Lena”");
    expect(document.querySelector('[aria-label="Remove Insulated Bottle 750 ml with “Tom”"]')).not.toBeNull();
  });

  it("sends no words for a product that takes none", async () => {
    await mount();
    await act(async () => go({ view: "product", slug: "summit-duffel" }));
    await settle();
    expect(field()).toBeNull();
    await press(addButton());
    expect(orderBody({}).children.order_lines?.[0]?.values).not.toHaveProperty("lettering");
  });
});

describe("one stock shared by a variant's lines", () => {
  it("lets each line hold only what the others leave", () => {
    const line = (key: string, qty: number): BasketLine => ({ key, variantId: 5, productId: 1, slug: "x", qty, added: "1.00", name: "X", label: null, sku: "X", categoryIcon: null, words: key });
    const basket = [line("a", 2), line("b", 1)];
    useShop.setState({ basket });
    const words = { "5": { state: "low" as const, left: 4 } };
    expect(heldElsewhere(5, "a", basket)).toBe(1);
    expect(lineRoom(basket[0]!, words, basket)).toBe(3);
    expect(lineRoom(basket[1]!, words, basket)).toBe(2);
  });
});

describe("a line's words Adminium refuses", () => {
  it("lands on its line in the basket", async () => {
    await mount();
    const product = port.world.products.find((p) => p.slug === "summit-duffel")!;
    const variant = port.world.variants.find((v) => String(v.productId) === String(product.id))!;
    // Words kept on a line of a product that has since stopped taking them.
    act(() => useShop.setState({ basket: [{ key: "k1", variantId: variant.id, productId: product.id, slug: product.slug, qty: 1, added: variant.price, name: product.name, label: null, sku: variant.sku, categoryIcon: null, words: "Lena" }] }));
    await act(async () => requoteBasket());
    await settle();
    expect(useShop.getState().wordsRefused).toBe("k1");
    await act(async () => go({ view: "basket" }));
    await settle();
    expect(document.body.textContent).toContain("These words don't fit this item any more.");
  });
});

describe("a paid order holding pieces made with words", () => {
  it("is not the customer's to cancel; an unpaid one still is", () => {
    expect(canCancel({ status: "paid", lettered_pieces: 2 })).toBe(false);
    expect(canCancel({ status: "paid", lettered_pieces: 0 })).toBe(true);
    expect(canCancel({ status: "awaiting_transfer", lettered_pieces: 2 })).toBe(true);
  });
});
