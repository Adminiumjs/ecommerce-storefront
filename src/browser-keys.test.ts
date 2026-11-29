// @vitest-environment jsdom
/**
 * TWO PARTNER SHOPS ON ONE HOST NEVER SHARE A BASKET OR A SESSION (plan 83, N7).
 *
 * Served for one install at `/apps/ecommerce-shop/<name>/customer/`, every
 * name the shop keeps in the browser carries `@<name>`; on the bare mount, a
 * domain of its own and the demo, the names stay as they always were. Both
 * the names and the shop's own reads and writes are held, and a scan holds
 * every module to the one list in `browser-keys.ts`.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { browserKey, instanceOf, KEYS } from "./browser-keys.ts";
import { keepHeld, keptHeld } from "./shop/pay.ts";
import { savedTheme } from "./shop/Preferences.tsx";
import { keepBasket, resetShop, useShop } from "./shop/store.ts";

const MOUNT = "/apps/ecommerce-shop/customer/";
const at = (path: string) => window.history.replaceState(null, "", path);

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});
afterEach(() => at("/"));

describe("which install a page is for", () => {
  it("names the install on a shared host, and nothing on the bare mount, a domain, the demo or the desk", () => {
    expect(instanceOf("/apps/ecommerce-shop/club-a/customer/", MOUNT)).toBe("club-a");
    expect(instanceOf("/apps/ecommerce-shop/club-a/customer/p/basalt-shell", MOUNT)).toBe("club-a");
    expect(instanceOf("/apps/ecommerce-shop/club-a/customer", MOUNT)).toBe("club-a");
    expect(instanceOf("/apps/ecommerce-shop/customer/", MOUNT)).toBeNull();
    expect(instanceOf("/apps/ecommerce-shop/customer/shop/packs", MOUNT)).toBeNull();
    expect(instanceOf("/", "/")).toBeNull();
    expect(instanceOf("/p/basalt-shell", "/")).toBeNull();
    expect(instanceOf("/demo/ecommerce-storefront/app/", "/demo/ecommerce-storefront/app/")).toBeNull();
    expect(instanceOf("/apps/ecommerce-shop/club-a/staff/", "/apps/ecommerce-shop/staff/")).toBeNull();
  });

  it("names every key per install there, and keeps today's names elsewhere", () => {
    at("/apps/ecommerce-shop/club-a/customer/");
    expect([KEYS.basket, KEYS.locale, KEYS.theme, KEYS.checkout, KEYS.afterChosen, `${KEYS.sessionPrefix}customer`].map(browserKey)).toEqual([
      "northline.basket@club-a",
      "northline-locale@club-a",
      "northline-theme@club-a",
      "northline.shop.checkout@club-a",
      "northline.after.chosen@club-a",
      "northline.shop.session.customer@club-a",
    ]);
    at("/shop");
    expect([KEYS.basket, KEYS.locale, KEYS.theme, KEYS.checkout, KEYS.afterChosen].map(browserKey)).toEqual(["northline.basket", "northline-locale", "northline-theme", "northline.shop.checkout", "northline.after.chosen"]);
  });
});

describe("two installs on one host", () => {
  it("keep two baskets", () => {
    resetShop(null);
    at("/apps/ecommerce-shop/club-a/customer/");
    useShop.setState({ codes: ["CLUB-A"] });
    keepBasket();
    at("/apps/ecommerce-shop/club-b/customer/basket");
    useShop.setState({ codes: ["CLUB-B"] });
    keepBasket();
    expect(JSON.parse(localStorage.getItem("northline.basket@club-a")!).codes).toEqual(["CLUB-A"]);
    expect(JSON.parse(localStorage.getItem("northline.basket@club-b")!).codes).toEqual(["CLUB-B"]);
    expect(localStorage.getItem("northline.basket")).toBeNull();
  });

  it("keep two themes, and the bare mount its own", () => {
    localStorage.setItem("northline-theme@club-a", "dark");
    localStorage.setItem("northline-theme", "light");
    at("/apps/ecommerce-shop/club-a/customer/");
    expect(savedTheme()).toBe("dark");
    at("/apps/ecommerce-shop/club-b/customer/");
    expect(savedTheme()).toBe("system");
    at(MOUNT);
    expect(savedTheme()).toBe("light");
  });

  it("keep two orders at the pay page", () => {
    at("/apps/ecommerce-shop/club-a/customer/checkout");
    keepHeld({ order: { id: 1 }, lines: [], gifts: [], applied: [], name: "A", card: null } as unknown as Parameters<typeof keepHeld>[0]);
    expect(keptHeld()).not.toBeNull();
    at("/apps/ecommerce-shop/club-b/customer/checkout");
    expect(keptHeld()).toBeNull();
    expect(sessionStorage.getItem("northline.shop.checkout@club-a")).not.toBeNull();
  });
});

describe("the names live in one place", () => {
  /** Every source file but the tests and this list. */
  function sources(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) return sources(path);
      return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
    });
  }

  it("names no browser key outside browser-keys.ts", () => {
    const src = join(process.cwd(), "src");
    const stray = sources(src)
      .filter((f) => !f.endsWith("browser-keys.ts"))
      .filter((f) => /["'`]northline(\.basket|-locale|-theme|\.shop\.checkout|\.shop\.session\.|\.after\.chosen)/.test(readFileSync(f, "utf8")))
      .map((f) => relative(src, f));
    expect(stray).toEqual([]);
  });
});
