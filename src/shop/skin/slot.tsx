/**
 * A SLOT POINT: where the shop hands a part of its chrome to its look.
 *
 * The shop gives a slot its props (`props.ts`) and the slot's own words in
 * the shopper's language (`t`, filled here from the shop's i18n), and the
 * look draws it: the shop's own skin package when it wears one (`kit.tsx`),
 * with Northline as the fallback, and Northline otherwise.
 *
 * The wrapper is `display: contents` (`.nl-slot`), so it draws no box and the
 * page lays out as it always did; it marks where a slot's DOM begins and
 * ends (`data-slot`), which is how a test proves that no host's pop-up is
 * drawn inside one.
 */
import { SkinSlot } from "@adminiumjs/skin-kit/react";
import type { ComponentType } from "react";

import { useI18n, type TFunction } from "../../i18n/index.tsx";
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

export function Slot<K extends SlotId>({ id, props }: { id: K; props: SlotInput<K> }) {
  const { t } = useI18n();
  const Draw = NORTHLINE[id] as ComponentType<SlotProps[K]>;
  const all = { ...props, t: WORDS[id](t) } as SlotProps[K];
  return (
    <div className="nl-slot" data-slot={id}>
      {/* A skin package's drawing of the slot when the shop wears one; Northline otherwise, and wherever the kit refuses. */}
      <SkinSlot name={id} props={all as unknown as Record<string, unknown>} fallback={<Draw {...all} />} />
    </div>
  );
}
