/**
 * The demo's pictures: the sample's own (`seeds/photos`), as a shop has them
 * once the sample is added. Made for this shop; no real person, place or
 * brand is in them.
 *
 * They show whatever the skin. The address turns them off, read once as the
 * page opens: `photos=0` shows the shop as it is before its owner has added a
 * picture (tinted stand-ins, a hero of words only).
 *
 * DEMO BUILD ONLY — the pictures are Vite assets of this module, and only the
 * demo's bundle imports it, so a real build carries none of them.
 */

/** The address as the page opened: the flag must outlive anything that rewrites it. */
const OPENED_WITH = typeof window === "undefined" ? "" : window.location.search;

const FILES: Record<string, string> = import.meta.glob<string>("../../seeds/photos/*.{jpg,png}", { query: "?url", import: "default", eager: true });

/** Whether the demo shows its pictures, for the address it opened with. */
export const photosOn = (search: string = OPENED_WITH): boolean => new URLSearchParams(search).get("photos") !== "0";

/** One of the sample's pictures by its name in `seeds/photos`, or null for none. */
export const photoUrl = (name: string): string | null => FILES[`../../seeds/photos/${name}.jpg`] ?? FILES[`../../seeds/photos/${name}.png`] ?? null;

/** A picture the sample's rows name (`photo:<name>`): its address. */
export function assetUrl(label: string): string {
  const url = photoUrl(label.replace(/^photo:/, ""));
  if (url === null) throw new Error(`the sample names "${label}", and seeds/photos has no such picture`);
  return url;
}
