/**
 * The demo's made-up photos: one studio shot a product, a tile a category, a
 * hero and a story picture, all drawn by `scripts/demo-photos.mjs` (the
 * project's own, under its licence; nothing downloaded).
 *
 * Behind a flag (ruling Q6), so Outfitter, the shop's own look, stays as it
 * has always been drawn (its tinted stand-ins and its baselines). The address
 * is read once, as the page opens:
 *
 *   `photos=1`   photos on, whatever the skin;
 *   `photos=0`   photos off, whatever the skin;
 *   neither      on while the worn skin is not Outfitter (`skinOf`: the
 *                demo's `?skin=<id>`, else the settings row's `skin`).
 *
 * DEMO BUILD ONLY — the pictures are Vite assets of this module, and only the
 * demo's bundle imports it, so a real build carries none of them.
 */
import { skinOf } from "../shop/looks/choose.ts";

/** The address as the page opened: the flag must outlive anything that rewrites it. */
const OPENED_WITH = typeof window === "undefined" ? "" : window.location.search;

const FILES: Record<string, string> = import.meta.glob<string>("./photos/*.jpg", { query: "?url", import: "default", eager: true });

const fileUrl = (name: string): string | null => FILES[`./photos/${name}.jpg`] ?? null;

/** Whether the demo shows its photos, for the skin the owner chose (the settings row's `skin`) and the opening address. */
export function photosOn(chosen: unknown, search: string = OPENED_WITH): boolean {
  const asked = new URLSearchParams(search).get("photos");
  if (asked === "1") return true;
  if (asked === "0") return false;
  return skinOf(chosen, search, true) !== "northline";
}

/** A product's studio shot by its slug, or null for a product the generator has not drawn. */
export const productPhoto = (slug: string): string | null => fileUrl(slug);

/** A category's tile by its slug, or null. */
export const categoryPhoto = (slug: string): string | null => fileUrl(`category-${slug}`);

/** The wide picture for a skin's hero (16:9): the home page's hero picture while the photos show and the owner set none (`shop.ts`). */
export const DEMO_HERO: string | null = fileUrl("hero");

/** The portrait picture for a skin's story block (4:5): the story's picture while the photos show and the owner set none (`shop.ts`). */
export const DEMO_STORY: string | null = fileUrl("story");
