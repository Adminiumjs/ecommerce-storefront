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
