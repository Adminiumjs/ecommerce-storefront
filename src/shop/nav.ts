/** The shop's sections, as Adminium lists them. */
import type { MessageKey } from "../i18n/messages/index.ts";
import type { SurfaceNavEntry } from "@adminiumjs/app-kit/url";

export type ShopNavEntry = SurfaceNavEntry<string> & { labelKey: MessageKey };

export const SHOP_NAV = [{ id: "home", path: "", view: "home", side: "customer", labelKey: "nav.shop" }] as const satisfies readonly ShopNavEntry[];

/**
 * Where the shop shows the owner's pages (a Landing page made on the dashboard, a skin package's own): the skin
 * contract's `pages.prefix` (`/pages/`), as a path segment.
 */
export const PAGES_PREFIX = "pages";

/** A page's address after `pages/`: the Landing pages' slug rule (the skin kit's `PAGE_ADDRESS_RE`). */
export const PAGE_ADDRESS = /^[a-z0-9](?:[a-z0-9-]{0,78}[a-z0-9])?$/;
