/**
 * The shop's address bar: which path shows which screen, both ways.
 *
 * Paths are relative to where the shop is served
 * (`/apps/ecommerce-shop/customer/` hosted, `/` on its own domain), so the
 * same bundle reads the same paths wherever it is placed. An order's own link
 * is `/o#<code>`: the code rides the fragment, never the path, and the page
 * exchanges it for a session and clears it.
 *
 * The owner's pages are at `pages/<address>` (skin contract 1.4's
 * `pages.prefix`): a live Landing page, or the worn skin package's own; an
 * address no page may have (the kit's rule, its reserved words) is the
 * not-found page.
 */
import { isPageAddress } from "@adminiumjs/skin-kit";

import { PAGES_PREFIX } from "./nav.ts";

export type ShopView =
  | "home"
  | "shop"
  | "search"
  | "product"
  | "basket"
  | "checkout"
  | "order"
  | "orderReturn"
  | "find"
  | "signIn"
  | "account"
  | "giftCards"
  | "giftBalance"
  | "helpShipping"
  | "helpSizes"
  | "helpContact"
  | "about"
  | "privacy"
  | "terms"
  // OS-L: the legal notice, the withdrawal information, and "Cancel a contract"
  | "legalNotice"
  | "withdrawalInfo"
  | "withdraw"
  | "newsThanks"
  // Plan 91: every published review (`reviews`, a product's with `?about=`), and the review mail's page (`review#<token>`).
  | "reviews"
  | "review"
  // One of the owner's pages, at `pages/<address>`: a free screen.
  | "page"
  | "missing";

/** Every view of the shop's router, as a list (the skin contract's conformance test reads it). */
export const SHOP_VIEWS = [
  "home",
  "shop",
  "search",
  "product",
  "basket",
  "checkout",
  "order",
  "orderReturn",
  "find",
  "signIn",
  "account",
  "giftCards",
  "giftBalance",
  "helpShipping",
  "helpSizes",
  "helpContact",
  "about",
  "privacy",
  "terms",
  "legalNotice",
  "withdrawalInfo",
  "withdraw",
  "newsThanks",
  "reviews",
  "review",
  "page",
  "missing",
] as const satisfies readonly ShopView[];
// Every view is in the list: a view added to `ShopView` and not here fails to compile.
const _everyView: readonly (typeof SHOP_VIEWS)[number][] = [] as ShopView[];
void _everyView;

export interface Place {
  view: ShopView;
  /** A product's slug, or a category's on the shop. */
  slug?: string | null;
  /** A search's words. */
  q?: string | null;
  /** One of the owner's pages: its address after `pages/`. */
  address?: string | null;
  /** The reviews page with one product's chosen: its id. */
  about?: string | null;
}

/** The screens with a fixed path, by that path. */
export const PATHS = {
  basket: "basket",
  checkout: "checkout",
  order: "o",
  orderReturn: "o/return",
  find: "find",
  signIn: "sign-in",
  account: "account",
  giftCards: "gift-cards",
  giftBalance: "gift-cards/balance",
  helpShipping: "help/shipping",
  helpSizes: "help/sizes",
  helpContact: "help/contact",
  about: "about",
  privacy: "privacy",
  terms: "terms",
  legalNotice: "legal-notice",
  withdrawalInfo: "withdrawal",
  withdraw: "withdraw",
  newsThanks: "news/thanks",
  reviews: "reviews",
  review: "review",
} as const satisfies Partial<Record<ShopView, string>>;

/** The part of a page's path the shop reads: what follows its own mount. */
export function relativePath(pathname: string, base: string): string {
  const clean = (base.endsWith("/") ? base : `${base}/`).replace(/^\/*/, "/");
  if (pathname.startsWith(clean)) return pathname.slice(clean.length);
  // Mounted for one of several databases, a name before the side: `/apps/ecommerce-shop/<name>/customer/…`.
  const side = /^\/apps\/[^/]+\/(?:[^/]+\/)?customer\/(.*)$/.exec(pathname);
  if (side !== null) return side[1] ?? "";
  return pathname.replace(/^\/+/, "");
}

export function placeOf(relative: string, search = ""): Place {
  const parts = relative.split("/").filter((p) => p !== "").map((p) => decodeURIComponent(p));
  if (parts.length === 0) return { view: "home" };
  const [first, second] = parts;
  if (first === "shop" && parts.length <= 2) return { view: "shop", slug: second ?? null };
  if (first === "search" && parts.length === 1) return { view: "search", q: new URLSearchParams(search).get("q") ?? "" };
  if (first === "p" && second !== undefined && parts.length === 2) return { view: "product", slug: second };
  if (first === "reviews" && parts.length === 1) {
    const about = new URLSearchParams(search).get("about");
    return about === null || about === "" ? { view: "reviews" } : { view: "reviews", about };
  }
  // The sign-in link Adminium e-mails lands on `/c#<code>`: the sign-in page continues it.
  if (first === "c" && parts.length === 1) return { view: "signIn" };
  // `pages/<address>`: one of the owner's pages; an address no page may have is no page.
  if (first === PAGES_PREFIX && parts.length === 2) return isPageAddress(second) ? { view: "page", address: second! } : { view: "missing" };
  const joined = parts.join("/");
  const fixed = (Object.entries(PATHS) as [ShopView, string][]).find(([, path]) => path === joined);
  if (fixed !== undefined) return { view: fixed[0] };
  return { view: "missing" };
}

/** The path a place is shown at, with its query when it has one. */
export function pathOf(place: Place): string {
  switch (place.view) {
    case "home":
    case "missing":
      return "";
    case "shop":
      return place.slug ? `shop/${encodeURIComponent(place.slug)}` : "shop";
    case "search":
      return `search?q=${encodeURIComponent(place.q ?? "")}`;
    case "product":
      return `p/${encodeURIComponent(place.slug ?? "")}`;
    case "page":
      return `${PAGES_PREFIX}/${encodeURIComponent(place.address ?? "")}`;
    case "reviews":
      return place.about ? `reviews?about=${encodeURIComponent(place.about)}` : "reviews";
    default:
      return PATHS[place.view];
  }
}

/** The mount the shop is served at: Vite's base, as built. */
export function mountBase(): string {
  return import.meta.env.BASE_URL ?? "/";
}

/**
 * The page's mount as the address bar shows it: the built mount, a mount for
 * one database (which keeps its name), or `/` on the shop's own domain (a host
 * Adminium maps to the shop answers as the shop at its root, so links there
 * never show `/apps/…`).
 */
export function liveBase(pathname: string, base: string): string {
  const clean = base.endsWith("/") ? base : `${base}/`;
  if (pathname.startsWith(clean) || pathname === clean.slice(0, -1)) return clean;
  const side = /^(\/apps\/[^/]+\/(?:[^/]+\/)?customer\/)/.exec(pathname);
  if (side !== null) return side[1]!;
  return pathname.startsWith("/apps/") ? clean : "/";
}

/** An address for a link's `href`: the same path the shop pushes when it is followed. */
export function hrefOf(place: Place): string {
  const base = typeof window === "undefined" ? "/" : liveBase(window.location.pathname, mountBase());
  return `${base}${pathOf(place)}`;
}

/**
 * Keep the address and the screen together: a move writes the path, the
 * back button reads it. `go` opens the screen a path names.
 */
export function attachShopUrl(go: (place: Place) => void): { push: (place: Place) => void; current: () => Place; detach: () => void } {
  const current = () => placeOf(relativePath(window.location.pathname, mountBase()), window.location.search);
  const onPop = () => go(current());
  window.addEventListener("popstate", onPop);
  return {
    current,
    push(place) {
      const path = hrefOf(place);
      if (path === `${window.location.pathname}${window.location.search}`) return;
      window.history.pushState(window.history.state, "", path);
    },
    detach: () => window.removeEventListener("popstate", onPop),
  };
}
