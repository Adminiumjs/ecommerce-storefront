/**
 * A SHOP'S OWN SKIN PACKAGE, DRAWN (plan 83 OS-C3), through the skin kit's
 * shared start-up (`createSkinBoot`, skin kit 0.3.86).
 *
 * Adminium hands this install's skin in `surface-config.json` (`skin`): one
 * partner shop's own look, as data. `bootSkin` loads it with the skin kit
 * within its budget (checked against this build's contract, the CSS filtered
 * by the browser's own parser) or not at all; `?skin=off` and the demo never
 * load one. `ShopSkin` gives every slot point the loaded skin, so each slot
 * draws the skin's tree and falls back to Northline on anything the kit
 * refuses. With no skin the slots draw Northline, as before.
 *
 * The shop's own controls (`hosts.tsx`), its routes (`routes.ts`) and its
 * icons are the kit's hosts, links and icons: a skin places them, never
 * changes them.
 *
 * WHICH SCREENS A SKIN DRESSES. The kit fails closed: a view the contract
 * lists in neither `rules` nor `bare`, and the shop does not name in `FREE`,
 * is a rules screen. `FREE` is every view contract 1.3 left free, by name, so
 * no screen turns into a rules screen by the kit's change and a view added
 * later is a rules screen until it is listed here; contract 1.4 adds the
 * owner's pages (`page`, at `/pages/<address>`). The surface's gate is in no
 * list: a rules screen, the shop's own.
 *
 * THE HOSTS ARE READ AS A SCREEN IS DRAWN (kit 0.3.91, `hosts: () => …`):
 * the nav's phone menu names the owner's pages through this module's own
 * boot (`useOwnerPages`), so the hosts module imports this one; read when
 * this module loads, the hosts would be a cycle that breaks in one load
 * order.
 */
import { fits, type SkinContract } from "@adminiumjs/skin-kit";
import { createSkinBoot, HOST_OFF, type SkinHosts } from "@adminiumjs/skin-kit/boot";
import type { SkinLinkProps } from "@adminiumjs/skin-kit/react";
import { useCallback, useMemo, type ReactNode } from "react";

import CONTRACT_JSON from "../../../public/skin-contract.json";
import { useI18n } from "../../i18n/index.tsx";
import { CategoryIcon } from "../parts.tsx";
import { usePages } from "../pages.ts";
import { ownerPages } from "../pages-read.ts";
import { useShop, type DrawnView } from "../store.ts";
import { languageChoice } from "../Preferences.tsx";
import { Host } from "./hosts.tsx";
import { BENEFIT_ICONS, SkinLink } from "./northline.tsx";
import { HOST_IDS, type Link, type Target } from "./props.ts";
import { pageRoute } from "./routes.ts";
import { WORDS } from "./slot.tsx";

/** The contract this build speaks: the same file is served beside `index.html`, where Adminium reads it. */
export const CONTRACT = CONTRACT_JSON as unknown as SkinContract;

/** The views a skin may dress, as the contract names screens: every view contract 1.3 left free, and 1.4's owner's pages. */
export const FREE = ["home", "shop", "search", "product", "about", "legal-notice", "withdrawal-info", "withdraw", "missing", "page"] as const;

function renderLink({ to, className, label, children }: SkinLinkProps): ReactNode {
  return (
    <SkinLink to={to as Target} {...(className === undefined ? {} : { className })} {...(label === undefined ? {} : { "aria-label": label })}>
      {children}
    </SkinLink>
  );
}

function renderIcon(name: string, className: string | undefined): ReactNode {
  const Benefit = BENEFIT_ICONS[name];
  return <span className={className}>{Benefit !== undefined ? <Benefit size={20} aria-hidden="true" /> : <CategoryIcon name={name} size={20} />}</span>;
}

/** The pages with a Print button (contract 1.4's `print` host on `page.text`): the legal pages. */
const PRINTED: ReadonlySet<string> = new Set(["privacy", "terms", "legalNotice", "withdrawalInfo"]);

/**
 * A host drawn as off: `language` in a shop with one language (Settings), nor before its settings say; `print` on
 * any page but a legal one.
 */
const hostOff = (id: (typeof HOST_IDS)[number]): boolean => {
  if (id === "language") return !languageChoice(useShop.getState().base);
  if (id === "print") return !PRINTED.has(useShop.getState().view);
  return false;
};

/** The shop's skin start-up: the loaded skin, its store, and the screens it draws on. */
/** Every host, by its id: what it draws, or `HOST_OFF`. Made once, when the first screen is drawn. */
let hosts: SkinHosts | null = null;
const hostsNow = () => (hosts ??= Object.fromEntries(HOST_IDS.map((id) => [id, () => (hostOff(id) ? HOST_OFF : <Host id={id} />)])));

export const SKIN = createSkinBoot(CONTRACT, {
  hosts: hostsNow,
  icon: renderIcon,
  free: FREE,
  renderLink,
});

/** No pages: one list that keeps its identity, so the header's and footer's props do not change on every draw. */
const NO_PAGES: Link[] = [];

/**
 * The owner's pages the nav, the phone menu and the footer name, as links (`page:<address>`): the live Landing pages
 * in Adminium's order, then the worn skin package's own at any other address; none behind a customer surface's gate
 * (`../gate.ts`). Below `ShopSkin`.
 */
export function useOwnerPages(): Link[] {
  const landing = usePages((s) => s.list);
  const skin = SKIN.usePages();
  const gated = useShop((s) => s.gate !== null);
  return useMemo(() => {
    if (gated) return NO_PAGES;
    const all = ownerPages(landing, skin);
    return all.length === 0 ? NO_PAGES : all.map((p) => ({ label: p.title, to: pageRoute(p.address) }));
  }, [gated, landing, skin]);
}

/** Load and apply the config's skin. Never throws: any failure is the shop's own look. */
export const bootSkin = (entry: unknown, reread?: () => Promise<unknown>): Promise<void> => SKIN.boot(entry, reread);

/** Take the skin off the page: the shop's own look at once. */
export const dropSkin = (): void => SKIN.drop();

/** The loaded skin, or null for the shop's own look. */
export const useLoadedSkin = (): ReturnType<typeof SKIN.useSkin> => SKIN.useSkin();

/**
 * The contract that first draws a skin's home sections wide (1.1): a skin
 * written for it or later gets `home.hero` and `home.story` across the page's
 * whole width, the hero flush under the header; it sets its own inner width.
 * A skin written for 1.0 keeps the inset it was drawn with.
 */
export const WIDE_HOME = "1.1";

/** Whether the worn skin asks for the wide home sections (`WIDE_HOME`); false with none. */
export function useWideHome(): boolean {
  const skin = SKIN.useSkin();
  return skin !== null && fits(skin.skin.of.contract, WIDE_HOME);
}

/** Whether the main content of this screen keeps the shop's own text faces (a rules or bare screen, K-D1). */
export function isRulesScreen(view: DrawnView): boolean {
  return SKIN.isRulesScreen(view);
}

/** Give every slot below the loaded skin, for this screen. */
export function ShopSkin({ view, children }: { view: DrawnView; children: ReactNode }) {
  const { t, locale } = useI18n();
  const words = useCallback((slot: string) => (WORDS as Record<string, ((tt: typeof t) => Record<string, string>) | undefined>)[slot]?.(t) ?? {}, [t]);
  return (
    <SKIN.Provider view={view} language={locale} words={words}>
      {children}
    </SKIN.Provider>
  );
}

export { HOST_OFF };
