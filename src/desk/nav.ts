/**
 * The desk's sections, as Adminium lists them in its sidebar (`surface.json`)
 * and as the desk's own sidebar draws them. A detail screen (one order, one
 * product, one customer) has no entry: the address keeps its section's path.
 *
 * Icons are lucide NAMES in kebab-case, never imported components: this
 * module is read by the Vite config.
 */
import type { MessageKey } from "../i18n/messages/index.ts";
import type { SurfaceNavEntry } from "@adminiumjs/app-kit/url";

export type DeskNavEntry = SurfaceNavEntry<string> & { labelKey: MessageKey; icon: string };

export const DESK_NAV = [
  { id: "today", path: "", view: "today", side: "staff", icon: "layout-grid", labelKey: "desk.nav.today" },
  // An order taken in person, paid in cash: the owner's and the manager's.
  { id: "sell", path: "sell", view: "sell", side: "staff", icon: "banknote", labelKey: "desk.nav.sell" },
  // Gift cards printed in batches and sold in person (Offers & gift cards).
  { id: "cards", path: "gift-cards", view: "cards", side: "staff", icon: "gift", labelKey: "desk.nav.cards" },
  { id: "orders", path: "orders", view: "orders", side: "staff", icon: "receipt-text", labelKey: "desk.nav.orders" },
  { id: "packing", path: "packing", view: "packing", side: "staff", icon: "package-check", labelKey: "desk.nav.packing" },
  { id: "returns", path: "returns", view: "returns", side: "staff", icon: "undo-2", labelKey: "desk.nav.returns" },
  { id: "products", path: "products", view: "products", side: "staff", icon: "shirt", labelKey: "desk.nav.products" },
  { id: "reviews", path: "reviews", view: "reviews", side: "staff", icon: "star", labelKey: "desk.nav.reviews" },
  { id: "customers", path: "customers", view: "customers", side: "staff", icon: "users", labelKey: "desk.nav.customers" },
  { id: "settings", path: "settings", view: "settings", side: "staff", icon: "settings", labelKey: "desk.nav.settings" },
  // The shop's look (plan 84 §1c, A4): offered in Adminium's sidebar only to who may write the settings row's skin
  // (the owner and the manager; Adminium 0.3.91 reads a column's write, EV10). Typed by anyone else, the address says
  // only the owner opens it, as Settings does.
  { id: "skin", path: "skin", view: "skin", side: "staff", icon: "palette", labelKey: "desk.nav.skin", requires: "column:@settings.skin:update" },
] as const satisfies readonly DeskNavEntry[];

/** The section a screen belongs to, for the sidebar's lit entry. */
export function sectionOf(view: string): string {
  switch (view) {
    case "order":
      return "orders";
    case "product":
      return "products";
    case "customer":
      return "customers";
    default:
      return view;
  }
}
