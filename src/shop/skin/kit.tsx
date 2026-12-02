/**
 * A SHOP'S OWN SKIN PACKAGE, DRAWN (plan 83 OS-C3).
 *
 * Adminium hands this install's skin in `surface-config.json` (`skin`): one
 * partner shop's own look, as data. `bootSkin` loads it with the skin kit
 * within 2.5 seconds of the config (checked against this build's contract,
 * the CSS filtered by the browser's own parser) or not at all; `?skin=off`
 * and the demo never load one. `ShopSkin` gives every slot point the loaded
 * skin, so each slot draws the skin's tree and falls back to Northline on
 * anything the kit refuses. With no skin the slots draw Northline, as before.
 *
 * The shop's own controls (`hosts.tsx`), its routes (`routes.ts`) and its
 * icons are the kit's hosts, links and icons: a skin places them, never
 * changes them.
 */
import { applySkin, loadSkin, onVisibleAgain, skinChange, type LoadedSkin } from "@adminiumjs/skin-kit/loader";
import { HOST_OFF, screenKind, SkinProvider, type SkinLinkProps, type SkinRuntime } from "@adminiumjs/skin-kit/react";
import { fits, type SkinContract } from "@adminiumjs/skin-kit";
import { useEffect, useMemo, type ReactNode } from "react";
import { create } from "zustand";

import CONTRACT_JSON from "../../../public/skin-contract.json";
import { useI18n } from "../../i18n/index.tsx";
import { CategoryIcon } from "../parts.tsx";
import { useShop, type DrawnView } from "../store.ts";
import { languageChoice } from "../Preferences.tsx";
import { Host } from "./hosts.tsx";
import { BENEFIT_ICONS, SkinLink } from "./northline.tsx";
import { HOST_IDS, type Target } from "./props.ts";
import { WORDS } from "./slot.tsx";

/** The contract this build speaks: the same file is served beside `index.html`, where Adminium reads it. */
export const CONTRACT = CONTRACT_JSON as unknown as SkinContract;

/** The loaded skin, or null for the shop's own look; and whether a newer one waits for the next screen. */
export const useLoadedSkin = create<{ skin: LoadedSkin | null; newer: boolean }>(() => ({ skin: null, newer: false }));

let takeOff: (() => void) | null = null;

/** Load and apply the config's skin. Never throws: any failure is the shop's own look. */
export async function bootSkin(entry: unknown, reread?: () => Promise<unknown>): Promise<void> {
  if (entry === undefined || entry === null) return;
  const outcome = await loadSkin(entry, CONTRACT);
  if (outcome.loaded === null) {
    // Said to whoever opens the console; a shopper sees the shop's own look.
    console.info(`[skin] the shop's own look: ${outcome.reason}`, outcome.problems ?? outcome.css ?? "");
    return;
  }
  if (outcome.loaded.report.css.length > 0) console.info("[skin] left out of the skin's CSS:", outcome.loaded.report.css);
  takeOff = applySkin(outcome.loaded, { themeAttribute: "data-theme", contract: CONTRACT });
  useLoadedSkin.setState({ skin: outcome.loaded, newer: false });
  // An open tab asks again when it is shown (at most every 5 minutes): a skin taken away drops at once, a new one waits for the next screen.
  if (reread !== undefined) {
    onVisibleAgain(() => {
      void reread().then((next) => {
        const change = skinChange(useLoadedSkin.getState().skin?.config ?? null, next);
        if (change === "removed") dropSkin();
        else if (change === "changed") useLoadedSkin.setState({ newer: true });
      });
    });
  }
}

/** Take the skin off the page: the shop's own look at once. */
export function dropSkin(): void {
  takeOff?.();
  takeOff = null;
  useLoadedSkin.setState({ skin: null, newer: false });
}

/** A view's name as the contract writes screens. */
const kebab = (view: string): string => view.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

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

/** A shop with one language (Settings) offers no language menu, nor before its settings say: the skin's `language` host is drawn as off. */
const hostOff = (id: (typeof HOST_IDS)[number]): boolean => id === "language" && !languageChoice(useShop.getState().base);

const HOST_DRAWERS: SkinRuntime["hosts"] = Object.fromEntries(HOST_IDS.map((id) => [id, () => (hostOff(id) ? HOST_OFF : <Host id={id} />)]));

/**
 * The contract that first draws a skin's home sections wide (1.1): a skin
 * written for it or later gets `home.hero` and `home.story` across the page's
 * whole width, the hero flush under the header; it sets its own inner width.
 * A skin written for 1.0 keeps the inset it was drawn with.
 */
export const WIDE_HOME = "1.1";

/** Whether the worn skin asks for the wide home sections (`WIDE_HOME`); false with none. */
export function useWideHome(): boolean {
  return useLoadedSkin((s) => s.skin !== null && fits(s.skin.skin.of.contract, WIDE_HOME));
}

/** Whether the main content of this screen keeps the shop's own text faces (a rules or bare screen, K-D1). */
export function isRulesScreen(view: DrawnView): boolean {
  return kindOf(view) !== "free";
}

/**
 * A screen's kind in the skin contract. The surface's gate is not one of the contract's screens (contract 1.2 is
 * released as it is): it is a rules screen, the shop's own, which no skin restyles.
 */
function kindOf(view: DrawnView): ReturnType<typeof screenKind> {
  return view === "gate" ? "rules" : screenKind(CONTRACT, kebab(view));
}

/** Give every slot below the loaded skin, for this screen. */
export function ShopSkin({ view, children }: { view: DrawnView; children: ReactNode }) {
  const { t, locale } = useI18n();
  const skin = useLoadedSkin((s) => s.skin);
  const newer = useLoadedSkin((s) => s.newer);
  // A newer skin is taken on the next screen, never in the middle of one (D16).
  useEffect(() => {
    if (newer) window.location.reload();
  }, [view]); // eslint-disable-line react-hooks/exhaustive-deps
  const runtime = useMemo<SkinRuntime | null>(
    () =>
      skin === null
        ? null
        : {
            skin: skin.skin,
            contract: CONTRACT,
            base: skin.config.base,
            language: locale,
            screen: kindOf(view),
            words: (slot) => (WORDS as Record<string, ((tt: typeof t) => Record<string, string>) | undefined>)[slot]?.(t) ?? {},
            renderLink,
            renderIcon,
            hosts: HOST_DRAWERS,
          },
    [skin, view, t, locale],
  );
  return (
    <SkinProvider runtime={runtime} viewKey={view}>
      {children}
    </SkinProvider>
  );
}

export { HOST_OFF };
