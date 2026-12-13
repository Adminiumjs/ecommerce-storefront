/**
 * A slot's links, both ways: the shop's places as the route ids a slot is
 * given, and a route id or an address back to where it goes.
 *
 * A slot never builds an address: it names a route (`shop`,
 * `category:<slug>`, `product:<slug>`, one of the owner's pages as
 * `page:<address>`) and the shop's own router resolves it,
 * so a skin's links follow the shop wherever it is mounted. An address from
 * outside the shop (an announcement's link) is a `target`: a route id, or an
 * `https:` or `mailto:` address, checked here (by the skin kit's `checkTarget`)
 * before any slot sees it.
 */
import { checkTarget as kitCheckTarget, isPageAddress } from "@adminiumjs/skin-kit";

import type { Place } from "../route.ts";
import { FIXED_ROUTES, type FixedRoute, type RouteId, type Target } from "./props.ts";

const FIXED: Record<FixedRoute, Place> = {
  home: { view: "home" },
  shop: { view: "shop" },
  new: { view: "shop", slug: "new" },
  search: { view: "search", q: "" },
  basket: { view: "basket" },
  find: { view: "find" },
  "sign-in": { view: "signIn" },
  account: { view: "account" },
  "gift-cards": { view: "giftCards" },
  "gift-balance": { view: "giftBalance" },
  "help-shipping": { view: "helpShipping" },
  "help-sizes": { view: "helpSizes" },
  "help-contact": { view: "helpContact" },
  about: { view: "about" },
  privacy: { view: "privacy" },
  terms: { view: "terms" },
  "legal-notice": { view: "legalNotice" },
  "withdrawal-info": { view: "withdrawalInfo" },
  withdraw: { view: "withdraw" },
  reviews: { view: "reviews" },
};

/** A slug as the shop writes them: letters, digits and `-_.~`, nothing that could leave the path. */
const SLUG = /^[A-Za-z0-9][A-Za-z0-9._~-]{0,119}$/;

const isFixed = (id: string): id is FixedRoute => (FIXED_ROUTES as readonly string[]).includes(id);

/** The place a route id names, or null when it names nothing the shop has. */
export function placeOfRoute(id: string): Place | null {
  if (isFixed(id)) return FIXED[id];
  // One of the owner's pages (contract 1.4): an address no page may have names nothing.
  const page = /^page:(.+)$/.exec(id);
  if (page !== null) return isPageAddress(page[1]) ? { view: "page", address: page[1]! } : null;
  const m = /^(category|product):(.+)$/.exec(id);
  if (m === null || !SLUG.test(m[2]!)) return null;
  return m[1] === "category" ? { view: "shop", slug: m[2]! } : { view: "product", slug: m[2]! };
}

/** A category's route id. */
export const categoryRoute = (slug: string): RouteId => `category:${slug}`;
/** A product's route id. */
export const productRoute = (slug: string): RouteId => `product:${slug}`;
/** One of the owner's pages' route id. */
export const pageRoute = (address: string): RouteId => `page:${address}`;

/**
 * An address the owner typed, as a slot may be given it: a route id of this
 * shop, an `https:` address with a host (as the browser writes it), or a
 * `mailto:` address, by the skin kit's one check (`checkTarget`). Anything else
 * (`http:`, `javascript:`, a relative path, a space) is null, and the slot is
 * given no link. `tel:` only where the caller allows it.
 */
export function checkTarget(raw: string | null | undefined, { tel = false }: { tel?: boolean } = {}): Target | null {
  return kitCheckTarget(raw, { routes: (id) => placeOfRoute(id) !== null, tel }) as Target | null;
}
