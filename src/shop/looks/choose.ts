/**
 * WHICH BUILT-IN SKIN THE SHOP WEARS: the owner's choice (the settings row's
 * `skin`), or Outfitter. Apart from the drawings (`./index.ts`), so the slots
 * never read the build's flags.
 */
import { DEMO } from "../../surface.ts";
import { isSkinId, type SkinId } from "./ids.ts";

/** The address as the page opened: the demo's `?skin=` must outlive anything that rewrites it. */
const OPENED_WITH = typeof window === "undefined" ? "" : window.location.search;

/**
 * The built-in look a preview or throwaway server names in the served config (`look`, plan 86 K2), for this page
 * load only: held here and nowhere else (no setting, no storage), so the next load wears the owner's choice again.
 */
let served: SkinId | null = null;

/** Take the served config's `look`: one of the shop's own ids, or nothing (an unknown id, a non-string or "" is ignored). */
export function takeServedLook(value: unknown): void {
  served = isSkinId(value) ? value : null;
}

/** The served config's look for this page load, or null: it stands in for the owner's stored choice. */
export const servedLook = (): SkinId | null => served;

/**
 * The skin the shop wears: the owner's choice, or Outfitter. The demo also takes `?skin=<id>`, read as the page
 * opens, so the website and the visual run can show each. A hosted shop reads only `?skin=off`, the kit's, which
 * takes a skin package off; `off` is no built-in skin's id.
 */
export function skinOf(chosen: unknown, search: string = OPENED_WITH, demo: boolean = DEMO): SkinId {
  if (demo) {
    const asked = new URLSearchParams(search).get("skin");
    if (isSkinId(asked)) return asked;
  }
  return isSkinId(chosen) ? chosen : "northline";
}
