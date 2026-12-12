/**
 * "HOW YOUR CONTRACT IS MADE" (legal-kit's `contractSteps`, kind `order`;
 * § 312i(1) Nr. 2 BGB with Art. 246c EGBGB): folded above the order button
 * and open on the terms page, from the shop's own facts only. Product
 * research, not legal advice.
 *
 * The facts: the checkout's own steps in the shopper's language (Contact,
 * Delivery, Pay; the press of "Order and pay" follows in the kit's words);
 * the shop keeps every order; its confirmation e-mail carries the terms the
 * order was placed under, said only while every order gets one (a shop that
 * lets a guest order with no e-mail address says nothing about the mail);
 * the shop's languages (its one language, or all eight); no code of conduct.
 */
import { contractSteps, isLocale, type ContractSteps, type Locale } from "@adminiumjs/legal-kit";

import type { TFunction } from "../i18n/index.tsx";
import { LOCALE_TAGS, type ShippedTag } from "../i18n/locales.ts";

export interface StepFacts {
  /** The shop's one language, or null for each shopper's own of the eight. */
  shopLanguage: ShippedTag | null;
  /** A guest may order with no e-mail address: then not every order gets a confirmation by e-mail. */
  emailOptional: boolean;
}

/** The steps in the shopper's language; in a language the server added (the kit ships none of it), in English. */
export function orderSteps(locale: string, t: TFunction, facts: StepFacts): ContractSteps {
  return contractSteps("order", isLocale(locale) ? locale : "en-US", {
    steps: [t("pay.step.contact"), t("pay.step.delivery"), t("pay.step.pay")],
    stored: true,
    ...(facts.emailOptional ? {} : { email: true }),
    languages: (facts.shopLanguage === null ? LOCALE_TAGS : [facts.shopLanguage]) as readonly Locale[],
    codes: [],
  });
}
