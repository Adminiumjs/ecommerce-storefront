/**
 * The app's screens, as data, for `surface.json`: the file each surface
 * build writes beside its `index.html`, which Adminium reads to list the
 * app's sections. Each side's entries come from that side's own module.
 *
 * Icons are lucide NAMES in kebab-case, never imported components: this
 * module is read by the Vite config.
 */
import type { MessageKey } from "./i18n/messages/index.ts";
import type { SurfaceParamEntry } from "@adminiumjs/app-kit/url";
import { DESK_NAV } from "./desk/nav.ts";
import { PAGE_ADDRESS, PAGES_PREFIX, SHOP_NAV } from "./shop/nav.ts";

export const APP_KEY = "ecommerce-shop";

/** The app's name, as the sidebar heads its section. */
export const APP_LABEL_KEY: MessageKey = "app.name";

export const SURFACE_NAV = [...SHOP_NAV, ...DESK_NAV] as const;

/**
 * The screens a path with ONE parameter reaches, with no sidebar row: the
 * owner's pages at `pages/<address>` (`shop/screens/OwnerPage.tsx`), a live
 * Landing page or the worn skin package's own; any other address is the
 * not-found page. The shop's router reads the same path (`shop/route.ts`);
 * `surface.json` lists none of them (Adminium's sidebar offers no page).
 */
export const SURFACE_PARAMS = [{ id: "page", path: PAGES_PREFIX, view: "page", side: "customer", rest: PAGE_ADDRESS }] as const satisfies readonly SurfaceParamEntry[];
