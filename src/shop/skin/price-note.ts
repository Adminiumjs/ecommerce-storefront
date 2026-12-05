/**
 * What a price holds (contract 1.4), for a skin that draws it under the price: "incl. VAT, plus delivery" while
 * the shop's prices include VAT; null while tax is added at the checkout.
 */
import { useI18n } from "../../i18n/index.tsx";
import { useShop } from "../store.ts";

export function usePriceNote(): string | null {
  const { t } = useI18n();
  const included = useShop((s) => s.base?.settings.taxMode === "included");
  return included ? t("shop.price.vatNote") : null;
}
