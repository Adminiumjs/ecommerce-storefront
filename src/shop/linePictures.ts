/**
 * The photos of an order's lines: each piece in the colour it was bought in,
 * else its product's first. A line whose product is gone, or a shop that
 * answers no pictures, keeps the stand-in; the page never waits for them.
 */
import { useEffect, useState } from "react";

import type { Id, Picture, Row, Variant } from "./port.ts";
import { useShop } from "./store.ts";

/** Each line's photo by the line's id, from its product's pictures (in their order) and its variant's colour. */
export function picturesByLine(lines: readonly Row[], pictures: readonly Picture[], variants: readonly Variant[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of lines) {
    const its = pictures.filter((p) => String(p.productId) === String(line["product_id"]) && p.url !== null);
    const colour = variants.find((v) => String(v.id) === String(line["variant_id"]))?.colourId ?? null;
    const shown = (colour === null ? undefined : its.find((p) => String(p.colourId) === String(colour))) ?? its[0];
    if (shown?.url) out[String(line["id"])] = shown.url;
  }
  return out;
}

const ids = (lines: readonly Row[], column: string): Id[] => [...new Set(lines.map((l) => l[column] as Id | null | undefined).filter((v): v is Id => v !== null && v !== undefined))];

/** The photos of the lines on screen, once they are here; asked again only when the pieces change. */
export function useLinePictures(lines: readonly Row[]): Record<string, string> {
  const port = useShop((s) => s.port);
  const [held, setHeld] = useState<Record<string, string>>({});
  const key = lines.map((l) => `${String(l["id"])}:${String(l["product_id"])}:${String(l["variant_id"])}`).join("|");
  useEffect(() => {
    const products = ids(lines, "product_id");
    if (port === null || products.length === 0) return;
    let here = true;
    const variants = port.variantsByIds(ids(lines, "variant_id")).catch((): Variant[] => []);
    Promise.all([port.picturesOf(products), variants]).then(
      ([pictures, its]) => {
        if (here) setHeld(picturesByLine(lines, pictures, its));
      },
      // No pictures: the lines keep their stand-ins.
      () => undefined,
    );
    return () => {
      here = false;
    };
    // `key` says which lines these are; the array itself is new at every read.
  }, [port, key]);
  return held;
}
