/**
 * What the shop tells Adminium for the owner's Visitors tab (Adminium 0.3.98): the screen the shopper is shown, by
 * the name the manifest's customer `routes` give it, and a look at one product, by reading its row.
 *
 * Once a change, never a render: each is an effect keyed on a plain value (the screen's name and which one, the
 * product's id), never on a function. Nothing is sent before the shop is drawn, for the gate, or for an address that
 * names nothing. Adminium decides whether any of it is counted, and asks the shopper first where the owner said so;
 * the shop keeps no consent of its own.
 */
import { useEffect } from "react";

import type { ShopView } from "./route.ts";
import { drawnView, useShop, type ShopState } from "./store.ts";

/** Each screen by its name in the manifest's customer `routes`; null: not counted (an address that names nothing). */
export const SCREENS: Readonly<Record<ShopView, string | null>> = {
  home: "home",
  shop: "shop",
  search: "search",
  product: "product",
  basket: "basket",
  checkout: "checkout",
  order: "order",
  orderReturn: "returns",
  find: "find",
  signIn: "signIn",
  account: "account",
  giftCards: "giftCards",
  giftBalance: "giftCard",
  helpShipping: "shipping",
  helpSizes: "sizes",
  helpContact: "contact",
  about: "about",
  privacy: "privacy",
  terms: "terms",
  legalNotice: "legalNotice",
  withdrawalInfo: "withdrawal",
  withdraw: "withdraw",
  newsThanks: "newsThanks",
  reviews: "reviews",
  review: "review",
  page: "page",
  missing: null,
};

type Shown = Pick<ShopState, "view" | "gate" | "base" | "loading" | "place" | "product">;

/** The screen shown now and which one it is (`product\nbasalt-shell`); null while the shop is not drawn, or shows the gate. */
export function shownScreen(s: Shown): string | null {
  if (s.loading !== "ok") return null;
  const view = drawnView(s);
  if (view === "gate") return null;
  const name = SCREENS[view];
  if (name === null) return null;
  if (view === "product") return `${name}\n${s.place.slug ?? ""}`;
  if (view === "page") return `${name}\n${s.place.address ?? ""}`;
  return name;
}

/** The product whose page is shown now, by its id, once it is read; null on any other screen, or for no product. */
export function lookedProduct(s: Shown): string | null {
  if (s.loading !== "ok" || drawnView(s) !== "product") return null;
  const { state, slug, product } = s.product;
  return state === "ok" && product !== null && slug === (s.place.slug ?? null) ? String(product.id) : null;
}

/** Tell Adminium each screen the shopper is shown, and each product they look at: once a change. */
export function useCountedVisits(): void {
  const port = useShop((s) => s.port);
  const shown = useShop(shownScreen);
  const product = useShop(lookedProduct);
  useEffect(() => {
    if (shown !== null) port?.seen?.(shown.split("\n")[0]!);
  }, [port, shown]);
  useEffect(() => {
    if (product !== null) port?.looked?.(product);
  }, [port, product]);
}
