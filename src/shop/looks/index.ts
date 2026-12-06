/**
 * THE BUILT-IN SKINS: the shop's own (Outfitter), and the four a shop may
 * wear instead (the settings row's `skin`): Soft, Editorial and Poster, the
 * family every shop app wears, and Field Kit, the Online Shop's own.
 *
 * A built-in skin is ours, compiled into the page: its tokens and faces in a
 * stylesheet of its own, scoped to `:root[data-skin="<id>"]` and loaded only
 * while it is worn, and its own drawing of the slots it redraws. Every skin
 * draws the same screens with the same behaviour; a slot a skin does not draw
 * is Outfitter's.
 *
 * Which drawing a slot gets, in order: an install's own skin package (the
 * kit, `../skin/kit.tsx`), then the chosen built-in skin's, then Outfitter's.
 *
 * What no skin moves: the contract button ("Order and pay": its face, its
 * corners and its words are the shop's, `@adminiumjs/skin-kit`'s
 * `ContractButton`), the figures and totals on a rules screen, the legal band
 * and the shop's controls (they keep the page's markup, faces and order; a
 * skin's tokens colour them as they colour the page). A built-in skin may
 * restyle the shop's own blocks on any screen, rules screens too (plan 84
 * CD43), if the controls, names, order and keyboard path stay the shop's and
 * what it adds is decoration hidden from assistive tech; a skin package may
 * not.
 */
import { useEffect, useLayoutEffect, type ComponentType } from "react";

import type { SlotId, SlotProps } from "../skin/props.ts";
import { EDITORIAL } from "./editorial/index.tsx";
import { FIELDKIT } from "./fieldkit/index.tsx";
import { isSkinId, SKIN_IDS, SKIN_NAMES, type SkinId } from "./ids.ts";
import { POSTER } from "./poster/index.tsx";
import { SOFT } from "./soft/index.tsx";

export { isSkinId, SKIN_IDS, SKIN_NAMES, type SkinId };
export { skinOf } from "./choose.ts";
export { useWorn, WornSkin } from "./worn.ts";

export interface BuiltInSkin {
  /** Its own drawing of a slot, where its layout is not Outfitter's. */
  drawings: { [K in SlotId]?: ComponentType<SlotProps[K]> };
  /** Its stylesheet (tokens, faces, rules), loaded while it is worn. Outfitter's is the page's own sheet. */
  sheet?: () => Promise<unknown>;
}

const SKINS: Record<SkinId, BuiltInSkin> = {
  northline: { drawings: {} },
  soft: { drawings: SOFT, sheet: () => import("./soft/soft.css") },
  editorial: { drawings: EDITORIAL, sheet: () => import("./editorial/editorial.css") },
  poster: { drawings: POSTER, sheet: () => import("./poster/poster.css") },
  fieldkit: { drawings: FIELDKIT, sheet: () => import("./fieldkit/fieldkit.css") },
};

export function skinFor(id: SkinId): BuiltInSkin {
  return SKINS[id];
}

/** Name the skin on the page (its tokens and rules hang on it) and load its sheet. Resolves once the sheet is in. */
export async function wearSkin(id: SkinId): Promise<void> {
  if (typeof document === "undefined") return;
  if (id === "northline") delete document.documentElement.dataset["skin"];
  else document.documentElement.dataset["skin"] = id;
  await SKINS[id].sheet?.();
}

const useBeforePaint = typeof document === "undefined" ? useEffect : useLayoutEffect;

/**
 * Wear a skin while the shop's pages are drawn, and take it off when they go (the demo draws the desk on the same
 * page, which no skin reaches).
 */
export function useWornSkin(id: SkinId): void {
  useBeforePaint(() => {
    if (id === "northline") {
      delete document.documentElement.dataset["skin"];
      return undefined;
    }
    void wearSkin(id);
    return () => {
      if (document.documentElement.dataset["skin"] === id) delete document.documentElement.dataset["skin"];
    };
  }, [id]);
}
