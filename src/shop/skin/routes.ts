/**
 * A slot's links, both ways: the shop's places as the route ids a slot is
 * given, and a route id or an address back to where it goes.
 *
 * A slot never builds an address: it names a route (`shop`,
 * `category:<slug>`, `product:<slug>`) and the shop's own router resolves it,
 * so a skin's links follow the shop wherever it is mounted. An address from
 * outside the shop (an announcement's link) is a `target`: a route id, or an
 * `https:` or `mailto:` address, checked here before any slot sees it.
 */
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
};

/** A slug as the shop writes them: letters, digits and `-_.~`, nothing that could leave the path. */
const SLUG = /^[A-Za-z0-9][A-Za-z0-9._~-]{0,119}$/;

const isFixed = (id: string): id is FixedRoute => (FIXED_ROUTES as readonly string[]).includes(id);

/** The place a route id names, or null when it names nothing the shop has. */
export function placeOfRoute(id: string): Place | null {
  if (isFixed(id)) return FIXED[id];
  const m = /^(category|product):(.+)$/.exec(id);
  if (m === null || !SLUG.test(m[2]!)) return null;
  return m[1] === "category" ? { view: "shop", slug: m[2]! } : { view: "product", slug: m[2]! };
}

/** A category's route id. */
export const categoryRoute = (slug: string): RouteId => `category:${slug}`;
/** A product's route id. */
export const productRoute = (slug: string): RouteId => `product:${slug}`;

/** The shape of an e-mail address after `mailto:`: something, an @, a dot after it. */
const MAIL = /^mailto:[^\s@?#/]+@[^\s@?#/]+\.[^\s@?#/]+$/;

/**
 * An address the owner typed, as a slot may be given it: a route id of this
 * shop, an `https:` address with a host, or a `mailto:` address. Anything else
 * (`http:`, `javascript:`, a relative path, a space) is null, and the slot is
 * given no link. `tel:` only where the caller allows it.
 */
export function checkTarget(raw: string | null | undefined, { tel = false }: { tel?: boolean } = {}): Target | null {
  const value = (raw ?? "").trim();
  if (value === "" || value.length > 400 || /\s/.test(value)) return null;
  if (placeOfRoute(value) !== null) return value as RouteId;
  if (value.startsWith("https://")) {
    try {
      const url = new URL(value);
      return url.protocol === "https:" && url.hostname !== "" && url.username === "" && url.password === "" ? (value as Target) : null;
    } catch {
      return null;
    }
  }
  if (MAIL.test(value)) return value as Target;
  if (tel && /^tel:\+?[0-9][0-9-]{2,30}$/.test(value)) return value as Target;
  return null;
}
