/**
 * The demo's pictures are the sample's own, shown whatever the skin, and `photos=0` turns them off.
 */
import { readdirSync, statSync } from "node:fs";

import { describe, expect, it } from "vitest";

import WORLD from "../sample/northline-data.json";
import { SKIN_IDS } from "../shop/looks/ids.ts";
import { assetUrl, photosOn, photoUrl } from "./photos.ts";
import { DemoShop } from "./shop.ts";
import { DemoWorld } from "./world.ts";

const fresh = (skin?: string) => {
  const world = new DemoWorld();
  if (skin !== undefined) world.update("settings", world.settings().id, { skin });
  return new DemoShop(world);
};

const PHOTOS = new URL("../../seeds/photos/", import.meta.url);

const productIds = async (shop: DemoShop) => (await shop.products({ limit: 100 })).products.map((p) => p.id);

describe("the demo's picture flag", () => {
  it("shows the pictures, but never with photos=0", () => {
    for (const address of ["", "?skin=northline", "?skin=soft", "?photos=1", "?photos=yes"]) expect(photosOn(address), address).toBe(true);
    for (const address of ["?photos=0", "?skin=soft&photos=0"]) expect(photosOn(address), address).toBe(false);
  });
});

describe("the demo's pictures", () => {
  it("are the sample's own files, each small, and a label with no file says so", () => {
    const files = readdirSync(PHOTOS);
    expect(files.length).toBeGreaterThan(WORLD.PRODUCTS.length);
    for (const name of files) {
      expect(photoUrl(name.replace(/\.(jpg|png)$/, "")), name).not.toBeNull();
      expect(statSync(new URL(name, PHOTOS)).size, name).toBeLessThanOrEqual(420 * 1024);
    }
    expect(photoUrl("no-such")).toBeNull();
    expect(() => assetUrl("photo:no-such")).toThrow(/no such picture/);
  });

  it("are there whatever the skin: a hero, a story, one a category", async () => {
    for (const skin of [undefined, ...SKIN_IDS]) {
      const base = await fresh(skin).base();
      expect(base.settings.heroPictureUrl).toBe(photoUrl("hero"));
      expect(base.settings.storyPictureUrl).toBe(photoUrl("story"));
      for (const c of base.categories) expect(c.pictureUrl, c.slug).toBe(photoUrl(`category-${c.slug}`));
    }
  });

  it("show a product in every colour it is sold in, the first colour first", async () => {
    const shop = fresh();
    for (const p of WORLD.PRODUCTS) {
      const product = (await shop.productBySlug(p.id))!;
      const { pictures, options } = await shop.detail(product.id);
      const colours = options.filter((o) => o.kind === "colour");
      if (colours.length === 0) {
        expect(pictures[0], p.id).toMatchObject({ colourId: null, url: photoUrl(p.id), alt: p.name });
        continue;
      }
      expect(String(pictures[0]!.colourId), p.id).toBe(String(colours[0]!.id));
      for (const c of colours) expect(pictures.some((x) => String(x.colourId) === String(c.id)), `${p.id} ${c.label}`).toBe(true);
    }
    const all = await shop.picturesOf(await productIds(shop));
    expect(all.every((x) => x.url !== null && x.alt !== "")).toBe(true);
  });
});
