/**
 * THE SHOP'S BUILT-IN SKINS, BY ID: plain data, no drawing and no sheet, so
 * the manifest, the desk and the shop read the same list.
 *
 * Outfitter is the shop's own: it keeps the id `northline` (its classes, its
 * tests and the baselines say so; plan 84 N5) and its shown name is the
 * app's, never the demo brand's. Soft, Editorial and Poster are the family
 * every shop app wears, with the same values; Field Kit is the Online Shop's
 * own, worn by no other app.
 */
export const SKIN_IDS = ["northline", "soft", "editorial", "poster", "fieldkit"] as const;
export type SkinId = (typeof SKIN_IDS)[number];

export const isSkinId = (value: unknown): value is SkinId => typeof value === "string" && (SKIN_IDS as readonly string[]).includes(value);

/** Each skin's name as the owner reads it, in English (the manifest's choice labels; the desk's words translate them). */
export const SKIN_NAMES: Readonly<Record<SkinId, string>> = {
  northline: "Outfitter",
  soft: "Soft",
  editorial: "Editorial",
  poster: "Poster",
  fieldkit: "Field Kit",
};
