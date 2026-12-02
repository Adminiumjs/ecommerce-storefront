// @vitest-environment jsdom
/**
 * THE CUSTOMER SURFACE, AS THE SHOP READS IT (plan 84, after Maker's plan 83
 * F4).
 *
 * - `surface-config.json` names the surface (Adminium 0.3.83): read and
 *   checked into the store, a malformed one dropped; a `503 SURFACE_CLOSED`
 *   is a closed shop, not an unconnected one.
 * - Every answer is heard for the surface's own refusals
 *   (`SURFACE_SIGN_IN_REQUIRED`, `SURFACE_NOT_MEMBER`, `SURFACE_CLOSED`),
 *   whatever the client makes of the code, and for the `home` a sign-in
 *   link's answer names.
 * - The store draws the gate for each, reading only what every surface
 *   keeps open; a switched-off surface asks for nothing else at all.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { AdminiumShop, listenForSurface } from "./door.ts";
import { leaveForHome, leaving } from "./gate.ts";
import { isShopError, type ShopBase, type ShopPort, type ShopSurface, type SurfaceGate } from "./port.ts";
import { readShop, resolveShop, surfaceOf } from "./served.ts";
import { drawnView, loadShop, resetShop, surfaceRefused, useShop } from "./store.ts";
import { fakePort, sampleWorld } from "./testing.ts";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const MEMBERS: ShopSurface = { id: "members", name: "Members", audience: "group", open: true, primary: "members.example.test" };
const SHOP = { baseUrl: "https://shop.example.test", publishableKey: "adm_pub_shop" };

describe("the config's surface", () => {
  const config = (doc: unknown, status = 200) =>
    readShop({ hosted: true, base: "/apps/ecommerce-shop/customer/", baked: {}, fetchImpl: async () => json(status === 200 ? { baseUrl: "https://shop.example.test", ...(doc as object) } : doc, status) });

  it("is read as Adminium names it, the owner's words trimmed; surface one's name is null", async () => {
    const served = await config({ publishableKey: "pk", surface: { id: "members", name: " Members ", audience: "group", open: true, primary: "members.example.test" } });
    expect(served !== null && served !== "closed" && served.surface).toEqual(MEMBERS);
    expect(surfaceOf({ id: "main", name: null, audience: "open", open: true, primary: null })).toEqual({ id: "main", name: null, audience: "open", open: true, primary: null });
    expect(surfaceOf({ id: "shut", name: "Shut", audience: "open", open: false, primary: null })?.open).toBe(false);
  });

  it("is dropped when the shop cannot read it, and the shop is drawn as the one shop open to all", async () => {
    for (const bad of [null, "main", [], { id: "Main", audience: "open", open: true }, { id: "members", audience: "friends", open: true }, { id: "members", audience: "group", open: "yes" }, { id: "x".repeat(40), audience: "open", open: true }]) {
      expect(surfaceOf(bad), JSON.stringify(bad)).toBeNull();
      const served = await config({ publishableKey: "pk", surface: bad });
      expect(served !== null && served !== "closed" && served.surface, JSON.stringify(bad)).toBeUndefined();
    }
  });

  it("closed by Adminium (`503 SURFACE_CLOSED`) is a closed shop; any other failure is a shop not connected", async () => {
    expect(await config({ error: { code: "SURFACE_CLOSED", message: "This shop is closed." } }, 503)).toBe("closed");
    expect(await resolveShop({ hosted: true, base: "/apps/ecommerce-shop/customer/", baked: {}, fetchImpl: async () => json({ error: { code: "SURFACE_CLOSED" } }, 503) })).toBeNull();
    expect(await config({ error: { code: "PUBLIC_UPSTREAM_UNAVAILABLE" } }, 503)).toBeNull();
    expect(await config({ error: { code: "NOT_FOUND" } }, 404)).toBeNull();
  });
});

describe("what the door hears of the surface", () => {
  const refusal = (status: number, code: string) => ({ status, body: { error: { code, message: "no", params: { surface: "members" } } } });

  function wire(answers: Record<string, { status?: number; body: unknown }>) {
    const asked: string[] = [];
    const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      const method = init?.method ?? (input instanceof Request ? input.method : "GET");
      asked.push(`${method} ${url.pathname}`);
      const answer = answers[`${method} ${url.pathname}`] ?? { status: 404, body: { error: { code: "PUBLIC_REF_NOT_FOUND" } } };
      return json(answer.body, answer.status ?? 200);
    }) as typeof fetch;
    return { fetchImpl, asked };
  }

  it.each([
    [401, "SURFACE_SIGN_IN_REQUIRED", "sign-in"],
    [403, "SURFACE_NOT_MEMBER", "not-member"],
    [403, "SURFACE_CLOSED", "closed"],
  ] as const)("hears %i %s as the gate %s, and the page still gets the refusal", async (status, code, gate) => {
    // Every read the shop's first page makes is refused, as Adminium refuses them on that surface.
    const reads = ["settings", "categories", "regions", "zones", "shipping_services", "shipping_offers", "closures", "gift_amounts", "size_guides", "option_values"];
    const { fetchImpl } = wire(Object.fromEntries(reads.map((r) => [`GET /api/v1/public/records/ecommerce_shop_${r}`, refusal(status, code)])));
    const shop = new AdminiumShop(SHOP, { fetch: fetchImpl, humanCheck: false });
    const heard: string[] = [];
    shop.onSurfaceRefused((g) => heard.push(g));
    const error = await shop.base().catch((e: unknown) => e);
    expect(heard).toContain(gate);
    expect(isShopError(error) && error.refused.status).toBe(status);
  });

  it("hears nothing in another refusal, and nothing once it is told to stop", async () => {
    const { fetchImpl } = wire({ "GET /api/v1/public/records/ecommerce_shop_settings": refusal(403, "PUBLIC_SWITCHED_OFF") });
    const shop = new AdminiumShop(SHOP, { fetch: fetchImpl, humanCheck: false });
    const heard: string[] = [];
    shop.onSurfaceRefused((g) => heard.push(g));
    await shop.base().catch(() => null);
    expect(heard).toEqual([]);
    const closed = wire({ "GET /api/v1/public/records/ecommerce_shop_settings": refusal(403, "SURFACE_CLOSED") });
    const other = new AdminiumShop(SHOP, { fetch: closed.fetchImpl, humanCheck: false });
    other.onSurfaceRefused((g) => heard.push(g));
    other.onSurfaceRefused(null);
    await other.base().catch(() => null);
    expect(heard).toEqual([]);
  });

  it("passes an answer it cannot read on untouched", async () => {
    const odd = { ok: false, status: 403, headers: new Headers(), json: async () => ({}) } as unknown as Response;
    const heard: string[] = [];
    const listened = listenForSurface((async () => odd) as typeof fetch, { refused: (g) => heard.push(g), elsewhere: () => undefined });
    expect(await listened("https://shop.example.test/api/v1/public/config")).toBe(odd);
    expect(heard).toEqual([]);
  });

  it("reads what every surface keeps open, and nothing else: the shop's settings with its legal texts", async () => {
    const { fetchImpl, asked } = wire({
      "GET /api/v1/public/records/ecommerce_shop_settings": { body: { data: [{ id: 1, shop_name: "Northline", email: "desk@northline.example", eu_on: 1, terms: "Our terms.", legal_notice: "Northline LLC" }] } },
      "GET /api/v1/public/config": refusal(403, "SURFACE_CLOSED"),
    });
    const shop = new AdminiumShop(SHOP, { fetch: fetchImpl, humanCheck: false });
    const read = await shop.essentials();
    expect(read.settings).toMatchObject({ name: "Northline", email: "desk@northline.example", euOn: true, terms: "Our terms.", legalNotice: "Northline LLC", logoUrl: null });
    expect([read.categories, read.regions, read.services, read.offers]).toEqual([[], [], [], []]);
    expect(asked.filter((a) => a.includes("/records/"))).toEqual(["GET /api/v1/public/records/ecommerce_shop_settings"]);
  });

  it("names the surface the config handed it", () => {
    expect(new AdminiumShop({ ...SHOP, surface: MEMBERS }).surface()).toEqual(MEMBERS);
    expect(new AdminiumShop(SHOP).surface()).toBeNull();
  });

  const ELSEWHERE = { status: 409, body: { error: { code: "SURFACE_ELSEWHERE", message: "This link opens on another address of this shop: open it there.", params: { surface: "members", home: "https://members.example.test" } } } };

  it("hears a link for another surface refused here (`409 SURFACE_ELSEWHERE`), and hands its address over once", async () => {
    const { fetchImpl } = wire({ "POST /api/v1/public/claim/link/verify": ELSEWHERE });
    const shop = new AdminiumShop(SHOP, { fetch: fetchImpl, humanCheck: false });
    const after = shop.after();
    await expect(after.openSignInLink("SIGNINLINK0000000000000000000000000000000000")).rejects.toThrow();
    expect(after.linkElsewhere?.()).toBe("https://members.example.test");
    expect(after.linkElsewhere?.()).toBeNull();
  });

  it("takes the address from a client that knows the code (`error.elsewhere`)", async () => {
    const shop = new AdminiumShop(SHOP, { humanCheck: false });
    const refused = Object.assign(new Error("elsewhere"), { code: "SURFACE_ELSEWHERE", elsewhere: { surface: "members", home: "https://members.example.test" } });
    Object.assign(shop.client, { openLink: async () => Promise.reject(refused), verifyLinkCode: async () => Promise.reject(refused) });
    await expect(shop.after().openSignInLink("SIGNINLINK0000000000000000000000000000000000")).rejects.toThrow();
    expect(shop.after().linkElsewhere?.()).toBe("https://members.example.test");
    await expect(shop.after().verifyCode("ana@example.test", "123456")).rejects.toThrow();
    expect(shop.after().linkElsewhere?.()).toBe("https://members.example.test");
  });

  it("opens a link for this surface, whether the client answers true or the surface it opened on", async () => {
    const shop = new AdminiumShop(SHOP, { humanCheck: false });
    Object.assign(shop.client, { openLink: async () => true });
    expect(await shop.after().openSignInLink("SIGNINLINK0000000000000000000000000000000000")).toBe(true);
    Object.assign(shop.client, { openLink: async () => ({ surface: "main", home: null }) });
    expect(await shop.after().openSignInLink("SIGNINLINK0000000000000000000000000000000000")).toBe(true);
    Object.assign(shop.client, { openLink: async () => false });
    expect(await shop.after().openSignInLink("SIGNINLINK0000000000000000000000000000000000")).toBe(false);
    expect(shop.after().linkElsewhere?.()).toBeNull();
  });
});

describe("going to the surface a sign-in link belongs to", () => {
  const was = leaving.to;
  let went: string[] = [];
  beforeEach(() => {
    went = [];
    leaving.to = (url) => void went.push(url);
  });
  afterEach(() => {
    leaving.to = was;
  });

  const HERE = { origin: "https://shop.example.test", pathname: "/c" };

  it("goes to another surface's address, with the link after it", () => {
    expect(leaveForHome("https://members.example.test", "c#SIGNINLINK000000", HERE)).toBe(true);
    expect(leaveForHome("https://admin.example.test/apps/ecommerce-shop/customer", "c#SIGNINLINK000000", HERE)).toBe(true);
    // A mount on the same origin that is not this one: another install's or another surface's.
    expect(leaveForHome("https://shop.example.test/apps/ecommerce-shop/club/customer", "", { origin: "https://shop.example.test", pathname: "/apps/ecommerce-shop/customer/c" })).toBe(true);
    expect(leaveForHome("https://members.example.test/", "", HERE)).toBe(true);
    expect(went).toEqual(["https://members.example.test/c#SIGNINLINK000000", "https://admin.example.test/apps/ecommerce-shop/customer/c#SIGNINLINK000000", "https://shop.example.test/apps/ecommerce-shop/club/customer/", "https://members.example.test/"]);
  });

  it("stays where it already is, for none, and for anything that is not a web address", () => {
    for (const home of [null, undefined, "", "https://shop.example.test", "https://shop.example.test/", "javascript:alert(1)", "not a url", "https://user:pw@members.example.test/", "data:text/html,x"]) {
      expect(leaveForHome(home, "c#SIGNINLINK000000", HERE), String(home)).toBe(false);
    }
    expect(leaveForHome("https://shop.example.test/apps/ecommerce-shop/customer", "", { origin: "https://shop.example.test", pathname: "/apps/ecommerce-shop/customer/c" })).toBe(false);
    expect(went).toEqual([]);
  });
});

describe("the gate in the shop's store", () => {
  beforeEach(() => resetShop(null));

  /** The fake shop, on a surface, its first reads refused for the surface's reason when `refuse` is given. */
  function surfacePort(surface: ShopSurface | null, refuse?: SurfaceGate) {
    const port = fakePort();
    let tell: ((gate: SurfaceGate) => void) | null = null;
    const asked: string[] = [];
    const own = sampleWorld().base;
    Object.assign(port, {
      surface: () => surface,
      onSurfaceRefused: (listener: typeof tell) => {
        tell = listener;
      },
      base: async () => {
        asked.push("base");
        if (refuse === undefined) return own;
        tell?.(refuse);
        throw new Error("refused");
      },
      config: async () => {
        asked.push("config");
        return { timezone: "Europe/Berlin", currency: "EUR", now: null };
      },
      essentials: async (): Promise<ShopBase> => {
        asked.push("essentials");
        return { ...own, categories: [], regions: [], zones: [], services: [], offers: [], closures: [], giftAmounts: [], sizeGuides: [], facets: [] };
      },
    } satisfies Partial<ShopPort>);
    return { port, asked };
  }

  it("keeps the surface the config named", async () => {
    const { port } = surfacePort(MEMBERS);
    resetShop(port);
    await loadShop();
    expect(useShop.getState()).toMatchObject({ surface: MEMBERS, gate: null, loading: "ok" });
  });

  it("draws a switched-off surface closed, asking for nothing but what stays open", async () => {
    const { port, asked } = surfacePort({ ...MEMBERS, open: false });
    resetShop(port);
    await loadShop();
    expect(asked.sort()).toEqual(["config", "essentials"]);
    expect(useShop.getState()).toMatchObject({ gate: "closed", loading: "ok", config: { timezone: "Europe/Berlin" } });
    expect(useShop.getState().base?.settings.name).toBe(sampleWorld().base.settings.name);
  });

  it.each(["sign-in", "not-member", "closed"] as const)("draws the gate for %s, with the shop's settings to draw beside it", async (gate) => {
    const { port, asked } = surfacePort(MEMBERS, gate);
    resetShop(port);
    await loadShop();
    expect(useShop.getState()).toMatchObject({ gate, loading: "ok" });
    expect(asked).toContain("essentials");
    expect(useShop.getState().base?.categories).toEqual([]);
  });

  it("fails as it always did on a refusal that is not the surface's", async () => {
    const { port } = surfacePort(MEMBERS);
    port.base = async () => {
      throw new Error("offline");
    };
    resetShop(port);
    await loadShop();
    expect(useShop.getState()).toMatchObject({ gate: null, loading: "failed" });
  });

  it("keeps a closed surface closed, whatever is refused after", () => {
    useShop.setState({ gate: "closed" });
    surfaceRefused("sign-in");
    expect(useShop.getState().gate).toBe("closed");
    useShop.setState({ gate: null });
    surfaceRefused("not-member");
    expect(useShop.getState().gate).toBe("not-member");
  });

  it("draws the gate in place of every screen but the legal pages and 'Cancel a contract', and the sign-in page where one may sign in", () => {
    const base = sampleWorld().base;
    expect(drawnView({ view: "basket", gate: null, base })).toBe("basket");
    for (const view of ["home", "shop", "basket", "checkout", "product", "order", "find", "account", "about", "search", "helpShipping", "giftCards"] as const) {
      expect(drawnView({ view, gate: "sign-in", base }), view).toBe("gate");
    }
    for (const view of ["legalNotice", "terms", "privacy", "withdrawalInfo", "withdraw"] as const) {
      expect(drawnView({ view, gate: "closed", base }), view).toBe(view);
      expect(drawnView({ view, gate: "not-member", base }), view).toBe(view);
      expect(drawnView({ view, gate: "sign-in", base }), view).toBe(view);
    }
    expect(drawnView({ view: "signIn", gate: "sign-in", base })).toBe("signIn");
    expect(drawnView({ view: "signIn", gate: "closed", base })).toBe("gate");
    // Closed with nothing read at all (no key): no legal text to show, only "closed".
    expect(drawnView({ view: "terms", gate: "closed", base: null })).toBe("gate");
  });
});
