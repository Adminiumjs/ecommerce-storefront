// @vitest-environment jsdom
/**
 * A customer's points on the shop's pages, over the demo's Adminium: joining
 * with a press, the card's figures, a swap and its undoing, a reward on an
 * order, what the order brings, a refund, leaving — and nothing at all where
 * the shop has no program.
 */
import axe from "axe-core";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { makeDemo, type DemoAdminium } from "../demo/adminium.ts";
import { I18nProvider } from "../i18n/index.tsx";
import { brings, carriedRules, myPointsOf, ratesKept, rulesOf, shownRules, toCarry } from "../points.ts";
import { loadAccount, resetAfter } from "./after.ts";
import { resetCheckout } from "./checkout.ts";
import { productOf, variantOf } from "./door.ts";
import { doPoints, readPoints, resetPoints, usePoints } from "./points.ts";
import { ShopError } from "./port.ts";
import ShopApp from "./ShopApp.tsx";
import { addToBasket, dropReward, go, orderBody, resetShop, useShop } from "./store.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
type Row = Readonly<Record<string, unknown>>;

const PRIYA = "priya.r@example.com";
const MARCUS = "marcus.h@example.com";
let demo: DemoAdminium;
let root: Root | null = null;

const ROLES: Record<string, string> = { region: "section", button: "button", dialog: '[role="dialog"], [role="alertdialog"]' };
const nameOf = (el: Element): string => {
  const by = el.getAttribute("aria-labelledby");
  return (el.getAttribute("aria-label") ?? (by === null ? el.textContent : document.getElementById(by)?.textContent) ?? "").trim();
};
const all = (role: string, name?: string | RegExp, within: ParentNode = document): HTMLElement[] =>
  [...within.querySelectorAll<HTMLElement>(ROLES[role]!)].filter((el) => name === undefined || (typeof name === "string" ? nameOf(el) === name : name.test(nameOf(el))));
/** The one element of a role by its name, as a reader hears it. */
function one(role: string, name?: string | RegExp, within: ParentNode = document): HTMLElement {
  const found = all(role, name, within);
  if (found.length !== 1) throw new Error(`${String(found.length)} ${role} named ${String(name)}: ${all(role, undefined, within).map(nameOf).join(" | ")}`);
  return found[0]!;
}
const press = (role: string, name: string, within?: ParentNode) => act(async () => one(role, name, within).click());
const until = (check: () => void) => act(() => vi.waitFor(check, { timeout: 3000 }));
const text = () => document.body.textContent ?? "";

async function open(email: string | null): Promise<void> {
  demo = makeDemo();
  resetShop(demo.shop);
  if (email !== null) demo.after.signInAs(email);
  const box = document.body.appendChild(document.createElement("div"));
  root = createRoot(box);
  await act(async () => root!.render(<I18nProvider><ShopApp /></I18nProvider>));
  await until(() => expect(useShop.getState().loading).toBe("ok"));
  await act(async () => go({ view: "account" }));
  if (email === null) return;
  await act(async () => loadAccount());
  await until(() => expect(usePoints.getState().mine).not.toBeNull());
}
const card = () => one("region", "Your points");
const balance = () => usePoints.getState().mine!.member!.balance;

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  window.history.replaceState(null, "", "/");
  localStorage.setItem("northline-locale", "en-US");
  resetCheckout();
  resetAfter();
  resetPoints();
});
afterEach(async () => {
  await act(async () => root?.unmount());
  root = null;
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

describe("the account page", () => {
  it("shows a member what they have, what it gets them, what comes next and when it ends", async () => {
    await open(PRIYA);
    const said = card().textContent!;
    for (const words of ["286", "Regular", "Enough for $5.00 off today, with 36 points to spare.", "250 points", "$12.00 off500 points · 214 to go", "At the counter only", "31 January 2029120", "We e-mail you 30 days before."]) expect(said).toContain(words);
    // Only what can be had here and now is offered to swap.
    expect(all("button", /^Swap/, card())).toHaveLength(1);
  });

  it("asks before a swap, says what is left, and undoes it", async () => {
    await open(PRIYA);
    await press("button", "Swap 250 points for $5.00 off", card());
    const ask = one("dialog", "Swap for $5.00 off?");
    expect(ask.textContent).toContain("It costs 250 points. Left after that: 36 points.");
    await press("button", "Swap", ask);
    await until(() => expect(text()).toContain("Swapped. You have 36 points left."));
    expect(card().textContent).toContain("214 points more and you have $5.00 off.");
    await press("button", "Undo $5.00 off: 250 points come back");
    await press("button", "Undo", one("dialog"));
    await until(() => expect(balance()).toBe(286));
    expect(usePoints.getState().mine!.held).toEqual([]);
  });

  it("offers no joining while the owner has written no terms", async () => {
    await open(PRIYA);
    const { program, mine } = usePoints.getState();
    await act(async () => usePoints.setState({ program: { ...program!, rules: { ...program!.rules, terms: null } }, mine: { ...mine!, member: null } }));
    expect(all("region", "Collect points")).toEqual([]);
  });

  it("joins nobody by themselves: the press does, with the terms to read; and leaves with a press", async () => {
    await open(PRIYA);
    await press("button", "Leave", card());
    expect(one("dialog").textContent).toContain("286 points");
    await press("button", "Leave the program", one("dialog"));
    await until(() => expect(text()).toContain("You have left the program."));
    expect(usePoints.getState().mine).toEqual({ keeps: null, member: null, months: [], entries: [], held: [] });
    expect(one("region", "Collect points").textContent).toContain("By joining you say yes to the terms of the program. Points end after 36 months. You can leave at any time.");
    await press("button", "terms of the program");
    expect(one("dialog", "Terms of the program").textContent).toContain("You can leave at any time on your account page");
    await press("button", "Close", one("dialog"));
    await press("button", "Join");
    await until(() => expect(card().textContent).toContain("250 points more"));
  });

  it("says before the details are deleted that the points go too, and only to a member", async () => {
    await open(PRIYA);
    await press("button", "Delete my details");
    expect(one("dialog").textContent).toMatch(/points/);
    await act(async () => usePoints.setState((s) => ({ mine: { ...s.mine!, member: null } })));
    expect(one("dialog").textContent).not.toMatch(/points/);
  });

  it("shows nothing at all where the shop has no program, or Offers is off", async () => {
    await open(PRIYA);
    vi.spyOn(demo.shop, "points").mockReturnValue({ ...demo.shop.points(), program: async () => null });
    await act(async () => readPoints());
    expect(text()).not.toMatch(/point/i);
  });

  it("never shows a balance below nothing, says what is open, and counts from there", async () => {
    await open(PRIYA);
    const mine = usePoints.getState().mine!;
    await act(async () => usePoints.setState({ mine: { ...mine, member: { ...mine.member!, balance: -20 }, months: [] } }));
    expect(card().textContent).toContain("Your points0");
    expect(card().textContent).toContain("20 points are still open from a refund.");
    expect(card().textContent).toContain("270 points more and you have $5.00 off.");
  });

  it("takes the points off the page with whoever signs out", async () => {
    await open(PRIYA);
    await press("button", "Sign out");
    await until(() => expect(usePoints.getState().mine).toBeNull());
    expect(text()).not.toContain("286");
  });
});

describe("a press counts once", () => {
  it("is sent again with its own key when no answer came, and believed by the points alone", async () => {
    await open(PRIYA);
    const real = demo.shop.points();
    const keys: string[] = [];
    const no = (status: number, code: string) => new ShopError({ code, status, column: null, child: null, index: null, reason: null, changed: null, retryAfter: null, params: {} }, code);
    vi.spyOn(demo.shop, "points").mockReturnValue({
      ...real,
      act: async (what, key) => {
        keys.push(key);
        // It went through and its answer was lost; the same key again is refused, having counted already.
        if (keys.length > 1) throw no(400, "PUBLIC_WRITE_REFUSED");
        await real.act(what, key);
        throw no(0, "PUBLIC_NETWORK_UNAVAILABLE");
      },
    });
    let did = false;
    await act(async () => void (did = await doPoints({ kind: "swap", reward: "1" })));
    expect([did, keys.length, new Set(keys).size, balance(), usePoints.getState().done]).toEqual([true, 2, 1, 36, "swapped"]);
  });

  it("says so when nothing came of it", async () => {
    await open(PRIYA);
    vi.spyOn(demo.shop, "points").mockReturnValue({ ...demo.shop.points(), act: () => Promise.reject(new ShopError({ code: "PUBLIC_CARD_REFUSED", status: 409, column: null, child: null, index: null, reason: "not-valid", changed: null, retryAfter: null, params: {} }, "no")) });
    let did = true;
    await act(async () => void (did = await doPoints({ kind: "swap", reward: "1" })));
    expect(did).toBe(false);
    expect(usePoints.getState()).toMatchObject({ failed: true, busy: false, done: null });
  });
});

describe("checkout", () => {
  async function checkout(): Promise<void> {
    const row = demo.world.all("variants").find((v) => v["sku"] === "NL-BSH-EMB-M")!;
    await act(async () => addToBasket(productOf(demo.world.get("products", row["product_id"])!), variantOf(row), 1, "shirt"));
    await until(() => expect(useShop.getState().basketQuote?.state).toBe("ok"));
    await act(async () => go({ view: "checkout" }));
  }
  const net = () => Number(useShop.getState().basketQuote!.quote!.order["net"]);

  it("offers the points as a reward, puts it on the order after the question, and takes it off again", async () => {
    await open(PRIYA);
    await checkout();
    expect(text()).toContain("You have 286 points");
    expect(text()).toContain("For 250 points you get $5.00 off.");
    const before = net();
    expect(text()).toContain(`This order brings ${String(Math.floor(before))} points`);
    await press("button", "Swap and use now");
    await press("button", "Swap", one("dialog"));
    await until(() => expect(text()).toContain("Reward: $5.00 off"));
    await until(() => expect(net()).toBe(before - 5));
    expect(text()).toContain(`This order brings ${String(Math.floor(before - 5))} points`);
    expect(orderBody({}).children["order_codes"]).toEqual([{ values: { typed: expect.stringMatching(/^held:\d+$/) } }]);
    await act(async () => dropReward());
    // Still theirs, and offered as the reward in hand.
    await until(() => expect(text()).toContain("You have a reward: $5.00 off"));
    expect(net()).toBe(before);
  });

  it("offers nothing to a guest, and nothing about points", async () => {
    await open(null);
    await checkout();
    expect(text()).not.toMatch(/points/i);
  });
});

describe("every point, and leaving", () => {
  const row = (id: number, more: Record<string, unknown>) => ({ id: String(id), at: "2026-08-17T10:00:00Z", points: 5, label: null, app: null, said: null, kind: "earn", ...more }) as never;
  it("names an order of this shop, the place for another app, the reward, and what the owner wrote", async () => {
    await open(PRIYA);
    const entries = [row(9, { label: "NL-1", app: "ecommerce-shop" }), row(8, { label: "4711", app: "pos" }), row(7, { label: "12", app: "ordering" }), row(6, { app: "bookings" }), row(5, { label: "7", app: "elsewhere" }), row(4, { kind: "adjust", label: "for staff", app: null, said: "Sorry for the wait" }), row(3, { kind: "swap", label: "Free coffee", app: "pos" }), row(2, { kind: "undo", label: "4712", app: "pos" }), row(1, { kind: "end" })];
    await act(async () => usePoints.setState({ mine: { ...usePoints.getState().mine!, entries }, open: "entries" }));
    expect([...one("dialog").querySelectorAll("li small")].map((el) => el.textContent!.replace(/ · [^·]*2026$/, "").replace(/^[^·]*2026$/, "-"))).toEqual(["Order NL-1", "At the till", "Food order", "Appointment", "Elsewhere with us", "Sorry for the wait", "Free coffee", "-", "-"]);
    expect(one("dialog").textContent).not.toMatch(/4711|4712|for staff/);
  });

  it("says what is kept, and for how long, before the customer leaves", async () => {
    await open(PRIYA);
    const { mine } = usePoints.getState();
    const says = async (balance: number, keeps: "year" | "days" | null) => {
      await act(async () => usePoints.setState({ mine: { ...mine!, keeps, member: { ...mine!.member!, balance } }, ask: { kind: "leave" } }));
      return one("dialog").querySelector("p")!.textContent!;
    };
    expect(await says(-3, "year")).toBe("You still owe 3 points. If you leave, we keep your e-mail address and mobile number for one year, and you start again with this if you come back.");
    expect(await says(40, "days")).toBe("You lose 40 points. Rewards you already have stay yours. We keep your e-mail address and mobile number for 60 days after you leave, in case something you bought comes back.");
    expect(await says(40, null)).toContain("are taken out of the program");
  });
});

describe("under axe", () => {
  /** Two rules are off because jsdom lays nothing out: colours over a layout, and the size of a box. */
  const AXE: axe.RunOptions = { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] }, rules: { "color-contrast": { enabled: false }, "target-size": { enabled: false } } };
  const sweep = async (what: string) => {
    const include = ["main", '[role="dialog"]', '[role="alertdialog"]'].filter((selector) => document.querySelector(selector) !== null).map((selector) => [selector]);
    const found = (await axe.run({ include }, AXE)).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
    expect(found, what).toEqual([]);
  };
  for (const locale of ["en-US", "ar-EG"]) {
    it(`the card, its question, every point, the terms, a reward in hand, joining (${locale})`, async () => {
      localStorage.setItem("northline-locale", locale);
      await open(PRIYA);
      await sweep("the card");
      const { program, mine } = usePoints.getState();
      await act(async () => usePoints.setState({ ask: { kind: "swap", reward: program!.rewards.find((r) => r.here)!, use: false } }));
      await sweep("the question");
      for (const which of ["entries", "terms"] as const) {
        await act(async () => usePoints.setState({ ask: null, open: which }));
        await sweep(which);
      }
      await act(async () => usePoints.setState({ open: null }));
      await act(async () => void (await doPoints({ kind: "swap", reward: "1" })));
      await sweep("a reward in hand");
      await act(async () => usePoints.setState({ mine: { ...mine!, member: null, held: [] }, done: null }));
      await sweep("joining");
    }, 30_000);
  }
});

describe("the desk", () => {
  it("knows an order's customer by their address, and a shipped order brings its points once, a refund taking back its part", async () => {
    demo = makeDemo();
    expect(await demo.desk.customerPoints(MARCUS)).toMatchObject({ balance: 142, level: "Regular" });
    expect(await demo.desk.customerPoints("nobody@example.com")).toBeNull();
    const order = demo.world.all("orders").find((o) => o["email"] === MARCUS && o["status"] === "paid")!;
    order["status"] = "shipped";
    const got = Math.floor(Number(order["net"]));
    expect((await demo.desk.customerPoints(MARCUS))!.balance).toBe(142 + got);
    expect((await demo.desk.customerPoints(MARCUS))!.balance).toBe(142 + got);
    order["refunded"] = order["total"];
    expect((await demo.desk.customerPoints(MARCUS))!.balance).toBe(142);
  });
});

describe("the rules and the figures", () => {
  it("counts whole points on what the goods came to, from the least an order needs", () => {
    const rules = { by: "money" as const, each: 1.5, from: 10, months: 36, warnDays: 30, terms: null };
    expect([brings(rules, 9.99), brings(rules, 10), brings(rules, 11), brings({ ...rules, by: "order", each: 20 }, 11), brings(rules, 0)]).toEqual([0, 15, 16, 20, 0]);
  });

  it("carries the program over only when something moved, whatever an engine spells a number as; and empties it when it is off", () => {
    const settings = { id: 1, points_state: "on", points_by: "money", points_each: "1.00", points_from: "0.0000", points_months: 36, points_warn_days: 30, points_terms: "T" };
    const wanted = carriedRules(settings);
    const kept = { id: 1, points_on: 1, points_by: "money", points_each: 1, points_from: 0, points_months: 36, points_warn_days: 30, points_terms: "T" };
    expect(toCarry(kept, wanted)).toBeNull();
    expect(toCarry(kept, carriedRules({ ...settings, points_each: "2" }))).toEqual({ points_each: "2" });
    for (const off of [null, { ...settings, points_state: "off" }, { id: 1 }]) expect(rulesOf({ ...kept, ...toCarry(kept, carriedRules(off)) } as Row)).toBeNull();
    // A shop that never had a program writes no row at all.
    expect(toCarry(undefined, carriedRules(null))).toBeNull();
  });

  it("marks the rules once Offers keeps to an order's own rate, in a shop that has the column", () => {
    expect([ratesKept({ settings: "offers_settings", points_rate_changes: "offers_points_rate_changes" }), ratesKept({ settings: "offers_settings", points_members: "offers_points_members" }), ratesKept({}), ratesKept(undefined)]).toEqual([true, false, false, false]);
    const settings = { id: 1, points_state: "on", points_by: "money", points_each: "1.00", points_from: "0", points_months: 36, points_warn_days: 30, points_terms: "T" };
    const kept = { id: 1, points_on: 1, points_by: "money", points_each: 1, points_from: 0, points_months: 36, points_warn_days: 30, points_terms: "T" };
    expect(toCarry(kept, carriedRules(settings, true))).toBeNull();
    expect(toCarry({ ...kept, points_rated: null }, carriedRules(settings, true))).toEqual({ points_rated: 1 });
    expect(toCarry({ ...kept, points_rated: 1 }, carriedRules(settings, false))).toEqual({ points_rated: null });
    expect(toCarry(undefined, carriedRules(settings, true))).not.toHaveProperty("points_rated");
    expect([shownRules(undefined), shownRules({ ...settings, points_state: "ending" }), shownRules(settings)?.each]).toEqual([null, null, 1]);
  });

  it("knows what is kept of who leaves: a year while points are owed, 60 days once a reward was used, nothing by an older Offers", () => {
    const mine = (balance: number, kinds: string[], held: number, more: Record<string, unknown> = { said: null }) =>
      myPointsOf({ members: [{ id: 1, state: "active", balance, ever: 0, level_id: null }], lots: [], entries: kinds.map((kind, id) => ({ id, at: "2026-07-01T00:00:00Z", kind, points: 5, source_label: null, app: null, ...more })), vouchers: Array.from({ length: held }, (_, id) => ({ id, public_name: "A", uses_total: 1, uses_left: 1, expires_on: "2026-08-01", points_spent: 50 })) }, { levels: [], rewards: [] }, "2026-07-28").keeps;
    expect([mine(-3, ["earn", "return"], 0), mine(5, ["earn", "swap"], 0), mine(5, ["earn", "swap"], 1), mine(5, ["earn", "swap", "undo"], 0), mine(5, ["earn"], 0), mine(-3, ["earn", "swap"], 0, {})]).toEqual(["year", "days", null, null, null, null]);
  });

  it("reads a reward as open by its uses, its last day and its price in points", () => {
    const voucher = (more: Record<string, unknown>) => ({ id: 1, public_name: "A", uses_total: 1, uses_left: null, expires_on: "2026-08-01", points_spent: 50, ...more });
    const held = (row: Row) => myPointsOf({ members: [], lots: [], entries: [], vouchers: [row] }, { levels: [], rewards: [] }, "2026-07-28").held.length;
    expect([held(voucher({})), held(voucher({ uses_left: 0 })), held(voucher({ expires_on: "2026-07-27" })), held(voucher({ points_spent: null }))]).toEqual([1, 0, 0, 0]);
  });
});
