/**
 * A SLOT POINT: where the shop hands a part of its chrome to its look.
 *
 * The shop gives a slot its props (`props.ts`) and the slot's own words in
 * the shopper's language (`t`, filled here from the shop's i18n), and the
 * look draws it: the shop's own skin package when it wears one (`kit.tsx`),
 * through the skin kit's slot (`makeSlot`), with the shop's look as the
 * fallback; the built-in skin the shop wears (`../looks/`) where it redraws
 * the slot; Outfitter (`northline.tsx`, the shop's own) otherwise.
 *
 * The wrapper is `display: contents` (`.nl-slot`), so it draws no box and the
 * page lays out as it always did; it marks where a slot's DOM begins and
 * ends (`data-slot`), which is how a test proves that no host's pop-up is
 * drawn inside one.
 */
import { makeSlot } from "@adminiumjs/skin-kit/react";
import type { ComponentType } from "react";

import { useI18n, type TFunction } from "../../i18n/index.tsx";
import { skinFor } from "../looks/index.ts";
import { useWorn } from "../looks/worn.ts";
import { NORTHLINE } from "./northline.tsx";
import type { SlotId, SlotProps } from "./props.ts";

/** Each slot's own words, from the shop's messages. */
export const WORDS: { [K in SlotId]: (t: TFunction) => SlotProps[K]["t"] } = {
  header: (t) => ({ home: t("shop.home") }),
  announcement: () => ({}),
  "home.hero": () => ({}),
  "home.new": (t) => ({ title: t("shop.home.new"), seeAll: t("shop.home.seeAll") }),
  "home.featured": (t) => ({ title: t("shop.home.featured"), seeAll: t("shop.home.seeAll") }),
  "home.categories": (t) => ({ title: t("shop.home.categories") }),
  "home.benefits": (t) => ({ title: t("shop.home.promises") }),
  "home.story": (t) => ({ title: t("shop.story.title"), readMore: t("shop.story.readMore") }),
  "product.card": (t) => ({ new: t("shop.card.new") }),
  footer: (t) => ({ shop: t("shop.footer.shop"), help: t("shop.footer.help"), about: t("shop.footer.about"), getInTouch: t("shop.footer.getInTouch") }),
  "page.text": () => ({}),
  "product.info": () => ({}),
  "product.details": (t) => ({ details: t("shop.product.details"), specs: t("shop.product.specs"), shipping: t("shop.footer.shipping") }),
  "product.related": (t) => ({ title: t("shop.product.goes") }),
};

export type SlotInput<K extends SlotId> = Omit<SlotProps[K], "t">;

/** The worn built-in skin's drawing of a slot, where it draws one; Outfitter's otherwise. */
const useDrawing = <K extends SlotId>(id: K): ComponentType<SlotProps[K]> => {
  const worn = useWorn();
  return (skinFor(worn).drawings[id] ?? NORTHLINE[id]) as unknown as ComponentType<SlotProps[K]>;
};

/**
 * The shop's `Slot`, from the kit's `makeSlot`: a skin package's drawing of the slot when the shop wears one; the
 * worn built-in skin's otherwise, and wherever the kit refuses.
 */
export const Slot = makeSlot<SlotProps, TFunction>({
  className: "nl-slot",
  words: WORDS,
  useT: () => useI18n().t,
  useDrawing,
});
