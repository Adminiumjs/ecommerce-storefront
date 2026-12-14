/**
 * @vitest-environment jsdom
 *
 * PLAN 91 ON THE DESK: where the owner turns the review e-mail on (every install starts with it off: the settings
 * row is the owner's own), the site switch and what it means for Publish, a review sent while reviews were hidden,
 * and the counter's "told about the review e-mail" tick.
 */
import { afterEach, describe, expect, it } from "vitest";

import { MOMENTS, YES_NO } from "./adminiumDesk.ts";
import type { CounterSale } from "./door.ts";
import { mayPublish } from "./screens/Reviews.tsx";
import { FakeDoor } from "./testing/fakeDoor.ts";
import { ownerData } from "./testing/fixture.ts";
import { $, $$, button, clickEl, main, mount, press, settle, type, unmount } from "./testing/mount.tsx";

afterEach(unmount);

const withSettings = (more: Record<string, unknown>) => {
  const data = ownerData();
  data.settings = { ...data.settings!, ...more };
  return new FakeDoor("owner", { data });
};

describe("the review switches as SQLite and MySQL hand them back", () => {
  it("reads the switches and the order's two review marks as yes or no, and the site switch's moment as an instant", () => {
    // The screens compare with `true` and `false`: a 0 or 1 left as it came would offer Publish with reviews hidden.
    expect(YES_NO["settings"]).toEqual(expect.arrayContaining(["reviews_on", "reviews_public"]));
    expect(YES_NO["orders"]).toEqual(expect.arrayContaining(["told_reviews", "no_review_request"]));
    expect(MOMENTS["settings"]).toContain("reviews_public_since");
  });
});

describe("the review e-mail, off until the owner turns it on", () => {
  it("says so on the Reviews screen and leads to the switch", async () => {
    await mount(withSettings({ reviews_on: false }), { view: "reviews" });
    expect(main()).toContain("The shop doesn't ask for reviews yet");
    await clickEl($$("a").find((a) => a.textContent === "Open Settings")!);
    expect($("h1")?.textContent).toBe("Settings");
    expect($("#set-reviews")).not.toBeNull();
  });

  it("says nothing once it is on", async () => {
    await mount(withSettings({ reviews_on: true }), { view: "reviews" });
    expect(main()).not.toContain("The shop doesn't ask for reviews yet");
  });

  it("is switched on in Settings, beside the site switch and what turning that off means", async () => {
    const door = withSettings({ reviews_on: false, reviews_public: true });
    await mount(door, { view: "settings" });
    const card = $("#set-reviews")!.closest("section")!;
    expect(card.textContent).toContain("one reminder 4 days later if no review came");
    const [ask, show] = [...card.querySelectorAll<HTMLElement>("[role=switch]")];
    await clickEl(ask!);
    expect(main()).not.toContain("can still be read through the shop's public key");
    await clickEl(show!);
    expect(main()).toContain("Until the next Adminium release, reviews already published can still be read through the shop's public key.");
    await press("Save");
    expect(door.ops("saveSettings").at(-1)?.[0]).toEqual({ reviews_on: true, reviews_public: false });
  });
});

describe("Publish", () => {
  it("is not offered while the shop shows no reviews; reading and replying still are", async () => {
    await mount(withSettings({ reviews_public: false }), { view: "reviews" });
    expect(main()).toContain("The shop shows no reviews, so none can be published.");
    expect(button("Publish")).toBeUndefined();
    expect(button("Reply")).toBeDefined();
  });

  it("is never offered for a review sent before reviews last went on the shop", async () => {
    await mount(withSettings({ reviews_public: true, reviews_public_since: "2026-08-18T00:00:00.000Z" }), { view: "reviews" });
    expect(main()).toContain("Sent while the shop showed no reviews: it stays with you and can't be published.");
    expect(button("Publish")).toBeUndefined();
  });

  it("goes by the switch and its stamp: empty is on since the install", () => {
    const review = { id: 1, submitted_at: "2026-08-17T08:00:00.000Z" };
    expect(mayPublish({ id: 1, reviews_public: true, reviews_public_since: null }, review)).toBe(true);
    expect(mayPublish({ id: 1, reviews_public: true, reviews_public_since: "2026-08-17T07:00:00.000Z" }, review)).toBe(true);
    expect(mayPublish({ id: 1, reviews_public: true, reviews_public_since: "2026-08-17T09:00:00.000Z" }, review)).toBe(false);
    expect(mayPublish({ id: 1, reviews_public: false, reviews_public_since: null }, review)).toBe(false);
    // A row a release behind has no switch: it shows, as it did.
    expect(mayPublish({ id: 1 }, review)).toBe(true);
    expect(mayPublish(null, review)).toBe(false);
  });
});

describe("the counter's tick", () => {
  const sell = async (door: FakeDoor, email: string, tick: boolean) => {
    await mount(door, { view: "sell" });
    await press("Add one Basalt Rain Shell · Slate · M");
    await new Promise((resolve) => setTimeout(resolve, 400));
    await settle();
    if (email !== "") await type($("#sell-email")!, email);
    const box = $$("label.dk-check").find((l) => l.textContent?.includes("Told about the review e-mail"));
    if (tick) await clickEl(box!.querySelector("input")!);
    const cash = $$("button").find((b) => (b.textContent ?? "").startsWith("Cash received"))!;
    await clickEl(cash);
    return (door.ops("sell")[0] as [CounterSale, string])[0];
  };

  it("is offered with an e-mail address when the shop asks, with the sentence to read out", async () => {
    const door = withSettings({ reviews_on: true });
    await mount(door, { view: "sell" });
    expect(main()).not.toContain("Told about the review e-mail");
    // An address that is no customer of the shop's: Adminium would send its review link to nobody.
    await type($("#sell-email")!, "ana@example.com");
    expect(main()).not.toContain("Told about the review e-mail");
    expect(main()).toContain("No review e-mail: this address is not one of the shop's customers.");
    await type($("#sell-email")!, "Priya.R@example.com");
    expect(main()).toContain("Told about the review e-mail");
    expect(main()).toContain("After this we'll e-mail you to ask for a review, with one reminder. You can say no at any time, free: use the link in that e-mail or write to hello@northline.example.");
  });

  it("asks the sale only when ticked", async () => {
    const ticked = await sell(withSettings({ reviews_on: true }), "priya.r@example.com", true);
    // Linked to the customer whose address it is: the review link goes to her own row's address.
    expect([ticked.toldReviews, ticked.customerId]).toEqual([true, 1]);
    await unmount();
    const unticked = await sell(withSettings({ reviews_on: true }), "priya.r@example.com", false);
    expect([unticked.toldReviews, unticked.customerId]).toEqual([false, null]);
  });

  it("is never offered while the shop asks nobody", async () => {
    await mount(withSettings({ reviews_on: false }), { view: "sell" });
    await type($("#sell-email")!, "ana@example.com");
    expect(main()).not.toContain("Told about the review e-mail");
  });
});
