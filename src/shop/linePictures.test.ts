import { describe, expect, it } from "vitest";

import { picturesByLine } from "./linePictures.ts";
import type { Picture, Variant } from "./port.ts";

const pic = (id: number, productId: number, colourId: number | null, url: string | null): Picture => ({ id, productId, colourId, url, alt: null });
const variant = (id: number, colourId: number | null) => ({ id, colourId }) as unknown as Variant;

describe("an order's photos", () => {
  const pictures = [pic(1, 10, 1, "/red.jpg"), pic(2, 10, 2, "/blue.jpg"), pic(3, 11, null, "/mug.jpg"), pic(4, 12, null, null)];

  it("shows each piece in the colour it was bought in", () => {
    expect(picturesByLine([{ id: 1, product_id: 10, variant_id: 7 }, { id: 2, product_id: 10, variant_id: 8 }], pictures, [variant(7, 1), variant(8, 2)])).toEqual({ 1: "/red.jpg", 2: "/blue.jpg" });
  });

  it("falls back to the product's first photo when the variant is gone or its colour has none", () => {
    expect(picturesByLine([{ id: 1, product_id: 10, variant_id: 99 }, { id: 2, product_id: 10, variant_id: 9 }, { id: 3, product_id: 11, variant_id: 5 }], pictures, [variant(9, 3)])).toEqual({ 1: "/red.jpg", 2: "/red.jpg", 3: "/mug.jpg" });
  });

  it("leaves the stand-in for a product gone, or with no photo", () => {
    expect(picturesByLine([{ id: 1, product_id: null, variant_id: null }, { id: 2, product_id: 12, variant_id: 1 }], pictures, [])).toEqual({});
  });
});
