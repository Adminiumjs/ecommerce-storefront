/**
 * The demo's made-up photos and their flag: `photos=1` on, `photos=0` off,
 * neither on for every skin but Outfitter. With no address at all (as the
 * visual run opens Outfitter) the shop sees no picture anywhere, so
 * Outfitter's baselines cannot move.
 */
import { existsSync, statSync } from "node:fs";

import { describe, expect, it } from "vitest";

import WORLD from "../sample/northline-data.json";
import { SKIN_IDS } from "../shop/looks/ids.ts";
import { categoryPhoto, DEMO_HERO, DEMO_STORY, photosOn, productPhoto } from "./photos.ts";
import { DemoShop } from "./shop.ts";
import { DemoWorld } from "./world.ts";

const fresh = (skin?: string) => {
  const world = new DemoWorld();
  if (skin !== undefined) world.update("settings", world.settings().id, { skin });
  return new DemoShop(world);
};

const productIds = async (shop: DemoShop) => (await shop.products({ limit: 100 })).products.map((p) => p.id);

describe("the demo's photo flag", () => {
  it("shows the photos with photos=1 and never with photos=0, whatever the skin", () => {
    for (const skin of SKIN_IDS) {
      expect(photosOn(null, `?skin=${skin}&photos=1`)).toBe(true);
      expect(photosOn(skin, "?photos=1")).toBe(true);
      expect(photosOn(null, `?skin=${skin}&photos=0`)).toBe(false);
      expect(photosOn(skin, "?photos=0")).toBe(false);
    }
  });

  it("with neither, shows them for every skin but Outfitter", () => {
    expect(photosOn(null, "")).toBe(false);
    expect(photosOn(null, "?skin=northline")).toBe(false);
    expect(photosOn("northline", "")).toBe(false);
    for (const skin of SKIN_IDS.filter((s) => s !== "northline")) {
      expect(photosOn(null, `?skin=${skin}`)).toBe(true);
      expect(photosOn(skin, "")).toBe(true);
    }
    // The address's skin is worn over the owner's choice, as `skinOf` has it.
    expect(photosOn("soft", "?skin=northline")).toBe(false);
    // Any other word is no flag.
    expect(photosOn(null, "?photos=yes")).toBe(false);
    expect(photosOn("soft", "?photos=yes")).toBe(true);
  });
});

describe("the demo's photos", () => {
  it("has a picture for every product and category, a hero and a story, each small", () => {
    const urls = [...WORLD.PRODUCTS.map((p) => productPhoto(p.id)), ...WORLD.CATEGORIES.map((c) => categoryPhoto(c.id)), DEMO_HERO, DEMO_STORY];
    expect(urls.every((u) => u !== null)).toBe(true);
    expect(new Set(urls).size).toBe(urls.length);
    for (const name of [...WORLD.PRODUCTS.map((p) => p.id), ...WORLD.CATEGORIES.map((c) => `category-${c.id}`), "hero", "story"]) {
      const file = new URL(`./photos/${name}.jpg`, import.meta.url);
      expect(existsSync(file), name).toBe(true);
      expect(statSync(file).size, name).toBeLessThanOrEqual(90 * 1024);
    }
  });

  it("are not there for Outfitter with no address: no picture, no category tile", async () => {
    const shop = fresh();
    const ids = await productIds(shop);
    expect(ids.length).toBe(WORLD.PRODUCTS.length);
    expect(await shop.picturesOf(ids)).toEqual([]);
    expect((await shop.detail(ids[0]!)).pictures).toEqual([]);
    expect((await shop.base()).categories.every((c) => c.pictureUrl === null)).toBe(true);
  });

  it("are one a product, named as it is, while a skin other than Outfitter is worn", async () => {
    const shop = fresh("soft");
    const ids = await productIds(shop);
    const pictures = await shop.picturesOf(ids);
    expect(pictures).toHaveLength(ids.length);
    for (const p of WORLD.PRODUCTS) {
      const product = await shop.productBySlug(p.id);
      const own = pictures.filter((x) => String(x.productId) === String(product!.id));
      expect(own, p.id).toHaveLength(1);
      expect(own[0]).toMatchObject({ colourId: null, url: productPhoto(p.id), alt: p.name });
    }
    expect((await shop.detail(ids[0]!)).pictures).toHaveLength(1);
    const categories = (await shop.base()).categories;
    expect(categories).toHaveLength(WORLD.CATEGORIES.length);
    for (const c of categories) expect(c.pictureUrl).toBe(categoryPhoto(c.slug));
  });

  it("stay off when the owner chose Outfitter", async () => {
    const shop = fresh("northline");
    expect(await shop.picturesOf(await productIds(shop))).toEqual([]);
  });
});
