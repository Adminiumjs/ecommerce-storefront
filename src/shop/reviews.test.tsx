// @vitest-environment jsdom
/**
 * PLAN 91 ON THE SHOP: the reviews module's block on a product's page, every review at `/reviews`, the review mail's
 * page at `/review#<token>`, the shop's switch that hides them all, and the checkout's box that says no to the review
 * e-mail. Drawn from the sample world (22 published reviews), through the stand-in door.
 */
import { holdOwnerTheme, contrast } from "@adminiumjs/skin-kit";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "../i18n/index.tsx";
import { MESSAGES } from "../i18n/messages/index.ts";
import { NO_REVIEWS } from "../manifest/public.ts";
import { resetCheckout } from "./checkout.ts";
import { FACE_CATALOGUE, LOOKS } from "./looks/data.ts";
import { SKIN_IDS } from "./looks/ids.ts";
import { placeOf, pathOf } from "./route.ts";
import ShopApp from "./ShopApp.tsx";
import { addToBasket, go, resetShop } from "./store.ts";
import { fakePort, type FakePort } from "./testing.ts";
import { setLeave, setOrderReader } from "./pay.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let port: FakePort;
let root: Root | null = null;
let host: HTMLDivElement | null = null;

async function settle(times = 8): Promise<void> {
  for (let i = 0; i < times; i += 1) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(100);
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
const main = () => ($("main")?.textContent ?? "").replace(/\s+/g, " ");
const visit = async (place: Parameters<typeof go>[0]) => {
  await act(async () => go(place));
  await settle();
};
const product = (slug: string) => port.world.products.find((p) => p.slug === slug)!;
const TOKEN = "t".repeat(48);

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  window.scrollTo = () => {};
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
  setLeave(null);
  window.history.replaceState(null, "", "/");
});

describe("the reviews' addresses", () => {
  it("reads /reviews, with a product chosen, and /review, both ways", () => {
    expect(placeOf("reviews")).toEqual({ view: "reviews" });
    expect(placeOf("reviews", "?about=12")).toEqual({ view: "reviews", about: "12" });
    expect(pathOf({ view: "reviews", about: "12" })).toBe("reviews?about=12");
    expect(placeOf("review")).toEqual({ view: "review" });
  });
});

describe("a product's reviews", () => {
  it("keeps #reviews: the module's block with the product's average, its newest three, and the way to all of them", async () => {
    await mount();
    await visit({ view: "product", slug: "basalt-shell" });
    const block = $("#reviews");
    expect(block).not.toBeNull();
    expect(block!.className).toContain("rv-block");
    expect(block!.querySelectorAll(".rv-card").length).toBe(3);
    expect(block!.textContent).toContain("Every review is from a customer who bought what they review, sent from their own order's e-mail or account. We read each one before it goes up.");
    // The rating at the product's top still links to it.
    expect($<HTMLAnchorElement>(".nl-rating-link")?.getAttribute("href")).toBe("#reviews");
  });

  it("shows no block and no rating for a product with no published review", async () => {
    const reviewed = new Set([...(await port.reviewSource().things()).keys()]);
    const none = port.world.products.find((p) => !reviewed.has(String(p.id)))!;
    await mount();
    await visit({ view: "product", slug: none.slug });
    expect($("main")).not.toBeNull();
    expect($("#reviews")).toBeNull();
    expect($(".nl-rating-link")).toBeNull();
  });
});

describe("every review, at /reviews", () => {
  it("lists the shop's published reviews newest first, ten a page, with filters from ten reviews", async () => {
    await mount("/reviews");
    expect($("h1")?.textContent).toBe("Customer reviews");
    expect(document.querySelectorAll(".rv-card")).toHaveLength(10);
    expect(main()).toContain("22 reviews");
    expect(document.querySelectorAll(".rv-pager-n")).toHaveLength(3);
    // Stars and products: the shop has 22 reviews of more than one product.
    expect(document.querySelectorAll(".rv-select")).toHaveLength(2);
    // Newest first.
    const days = [...document.querySelectorAll(".rv-card-day")].map((d) => Date.parse((d.textContent ?? "").replace(/^ · /, "")));
    expect([...days].sort((a, b) => b - a)).toEqual(days);
    // How reviews are checked (LEG-8), and the only reasons one is taken down, never its stars (LEG-9).
    expect(main()).toContain("sent from their own order's e-mail or account");
    expect(main()).toContain("We take a review down only if it is abusive, names someone who isn't on our team, isn't about us, looks fake, or its author asks. Never for its stars.");
    // The cards' titles sit one level under the page's heading (axe: heading-order).
    expect(document.querySelectorAll(".rv-card h2.rv-card-title").length).toBeGreaterThan(0);
  });

  it("opens on one product's reviews from its page's link", async () => {
    const shell = product("basalt-shell");
    await mount(`/reviews?about=${String(shell.id)}`);
    expect(main()).toContain("3 reviews");
    expect(document.querySelectorAll(".rv-card")).toHaveLength(3);
  });
});

describe("the shop's switch: reviews hidden", () => {
  it("hides the block, the rating and the reviews page", async () => {
    port.world.base.settings = { ...port.world.base.settings, reviewsPublic: false };
    await mount();
    await visit({ view: "product", slug: "basalt-shell" });
    expect($("#reviews")).toBeNull();
    expect($(".nl-rating-link")).toBeNull();
    await visit({ view: "reviews" });
    expect(document.querySelector(".rv-page")).toBeNull();
  });
});

describe("the review mail's page", () => {
  it("opens with the star pressed in the mail, sends the review once, and offers the review site to everyone", async () => {
    port.world.base.settings = { ...port.world.base.settings, reviewLink: "https://reviews.example/northline" };
    port.reviewLinks[TOKEN] = { open: true, reviewedAt: null, shownName: "Priya R.", about: "Basalt shell", detail: "Ember · M" };
    await mount(`/review#${TOKEN}&star=2`);
    expect($("h1")?.textContent).toBe("How was it?");
    expect(main()).toContain("Basalt shell · Ember · M");
    expect($('[role="radio"][aria-checked="true"]')?.getAttribute("data-star")).toBe("2");
    // Step 1: every review is read first; the shop's own address takes it down.
    // The name and the address are set apart from the sentence (FSI … PDI): in Arabic, "Priya R." keeps its full stop.
    expect(main()).toContain("We read every review first. If it goes on our site, it shows as “\u2068Priya R.\u2069”.");
    expect(main()).toContain(`Want it taken down later? Write to \u2068${port.world.base.settings.email ?? ""}\u2069.`);
    await act(async () => $<HTMLFormElement>(".rv-form")!.requestSubmit());
    await settle();
    expect(port.reviewsSent).toEqual([{ token: TOKEN, review: { stars: 2, title: null, body: null } }]);
    expect(main()).toContain("Thank you for your review");
    // Two stars or five: the same button.
    expect($<HTMLAnchorElement>('a[href="https://reviews.example/northline"]')).not.toBeNull();
  });

  it("promises the review stays with the shop while the shop shows none, and reads a dead link plainly", async () => {
    port.world.base.settings = { ...port.world.base.settings, reviewsPublic: false };
    port.reviewLinks[TOKEN] = { open: true, reviewedAt: null, shownName: "", about: "Basalt shell", detail: null };
    await mount(`/review#${TOKEN}`);
    expect(main()).toContain("Only our team will read this. It won't go on our site.");
    act(() => root?.unmount());
    host?.remove();
    await mount(`/review#${"x".repeat(48)}`);
    expect(main()).toContain("This review link no longer works");
  });

  it("promises and thanks as the shop's mode says: on the site now, or read first", async () => {
    port.world.base.settings = { ...port.world.base.settings, reviewsPublish: "hold" };
    port.reviewLinks[TOKEN] = { open: true, reviewedAt: null, shownName: "Priya R.", about: "Basalt shell", detail: null };
    await mount(`/review#${TOKEN}&star=5`);
    expect(main()).toContain("It goes on our site now, as “\u2068Priya R.\u2069”.");
    await act(async () => $<HTMLFormElement>(".rv-form")!.requestSubmit());
    await settle();
    expect(main()).toContain("It's on our site now.");
    act(() => root?.unmount());
    host?.remove();
    port.world.base.settings = { ...port.world.base.settings, reviewsPublish: "check" };
    port.reviewLinks[TOKEN] = { open: true, reviewedAt: null, shownName: "Priya R.", about: "Basalt shell", detail: null };
    await mount(`/review#${TOKEN}&star=5`);
    expect(main()).toContain("We read every review first.");
    await act(async () => $<HTMLFormElement>(".rv-form")!.requestSubmit());
    await settle();
    expect(main()).toContain("We'll check it before it goes up.");
  });

  it("says plainly to take out an address", async () => {
    port.reviewLinks[TOKEN] = { open: true, reviewedAt: null, shownName: "", about: "Basalt shell", detail: null };
    await mount(`/review#${TOKEN}&star=5`);
    const body = $<HTMLTextAreaElement>("#rv-body")!;
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!;
    await act(async () => {
      setter.call(body, "See www.example.com");
      body.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => $<HTMLFormElement>(".rv-form")!.requestSubmit());
    await settle();
    expect(main()).toContain("Please take out the web or e-mail address. Reviews are plain words.");
    expect(port.reviewsSent).toEqual([]);
  });

  it("is in Arabic, right to left, with Arabic figures", async () => {
    port.reviewLinks[TOKEN] = { open: true, reviewedAt: null, shownName: "", about: "Basalt shell", detail: null };
    await mount(`/review#${TOKEN}`, "ar-EG");
    expect(document.documentElement.dir).toBe("rtl");
    expect($("h1")?.textContent).toBe("كيف كانت التجربة؟");
  });
});

describe("the checkout's box", () => {
  const toContact = async () => {
    await act(async () => addToBasket(product("basalt-shell"), port.world.variants.find((v) => v.sku === "NL-BSH-EMB-M")!, 1, "shirt"));
    await settle();
    await visit({ view: "checkout" });
  };

  it("is not there while the shop asks nobody", async () => {
    await mount();
    await toContact();
    expect(document.body.textContent).not.toContain("Don't send me a review request after my order");
  });

  it("says the shop asks, offers the no, and words it as Adminium logs it in every language", async () => {
    port.world.base.settings = { ...port.world.base.settings, reviewsOn: true };
    await mount();
    await toContact();
    const box = [...document.querySelectorAll<HTMLLabelElement>("label")].find((l) => l.textContent?.includes("review request"));
    expect(box?.querySelector("input")?.checked).toBe(false);
    // LEG-5: one reminder, a free "no" at any time, by the e-mail's link or by writing to the shop.
    expect(document.body.textContent).toContain("You can say no at any time, free: use the link in that e-mail or write to hello@northline.example.");
    for (const [tag, words] of Object.entries(NO_REVIEWS.wording.text)) expect((MESSAGES as Record<string, Record<string, string>>)[tag]?.["pay.reviews.no"], tag).toBe(words);
  });
});

describe("the stars' colour", () => {
  it("reads at 3:1 on every ground of every built-in skin, in both themes (SKN-13)", () => {
    for (const skin of SKIN_IDS) {
      const look = LOOKS[skin];
      const held = holdOwnerTheme(look, {}, { faces: FACE_CATALOGUE, accentSoft: look.accentSoft });
      for (const theme of ["light", "dark"] as const) {
        const tk = held.tokens[theme];
        for (const ground of ["--bg", "--surface", "--surface-2"]) {
          expect(contrast(tk["--accent"], tk[ground]!), `${skin} ${theme} star on ${ground}`).toBeGreaterThanOrEqual(3);
          expect(contrast(tk["--border-control"]!, tk[ground]!), `${skin} ${theme} empty star on ${ground}`).toBeGreaterThanOrEqual(3);
        }
      }
    }
  });
});

describe("the demo's review link (plan 91)", () => {
  it("stands for a review e-mail's link: it opens the dearest line of a shipped order, takes one review, waiting", async () => {
    const { demoAdminium } = await import("../demo/adminium.ts");
    const { DEMO_REVIEW_LINK } = await import("../demo/shop.ts");
    const demo = demoAdminium();
    const token = `${DEMO_REVIEW_LINK}NL-1053`;
    const open = await demo.shop.readReviewLink(token);
    expect([open.open, open.reviewedAt, open.about, open.shownName]).toEqual([true, null, "Ridge Mid Hiking Boot", "Priya R."]);
    await demo.shop.sendReviewLink(token, { stars: 4, title: null, body: "Broke in within a week." });
    expect((await demo.shop.readReviewLink(token)).open).toBe(false);
    const kept = demo.world.all("forms.reviews").at(-1)!;
    expect([kept["state"], kept["stars"], kept["about_name"]]).toEqual(["waiting", 4, "Ridge Mid Hiking Boot"]);
    await expect(demo.shop.readReviewLink(`${DEMO_REVIEW_LINK}NL-9999`)).rejects.toThrow();
  });
});
