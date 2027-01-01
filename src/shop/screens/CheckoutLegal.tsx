/**
 * The checkout's legal lines (plan 83, OS-L; P4 D and E). Product research,
 * not legal advice (`workplan/83-research/D-outside.md`).
 *
 *   - At its start (§ 312j(1) BGB): where the shop delivers and how one can
 *     pay, from the regions it ships to and the ways it takes money now.
 *   - Directly above the order button (§ 312j(2)): the order's main points
 *     (what, how many, the delivery, the total), the legal-guarantee box while
 *     the EU parts are on (labelled as a translation where the language is not
 *     an official EU one) with the EU's own notice in it, and the links to the terms, privacy and withdrawal
 *     pages. No acceptance tick: the button is the acceptance (CD2).
 *   - The button's own words (§ 312j(3)): "zahlungspflichtig bestellen",
 *     "Order and pay" (`legal.orderButton`), whatever the way to pay.
 *
 * Every figure is the dry run's or the basket's, as Adminium priced it.
 */
import { GUARANTEE, kitSetIn } from "@adminiumjs/legal-kit";
import { CreditCard, Truck } from "lucide-react";
import { useId } from "react";

import "../legal.css";

import { useI18n } from "../../i18n/index.tsx";
import { chosenOffer, chosenQuote, serviceName, useCheckout } from "../checkout.ts";
import { count, money } from "../format.ts";
import { GuaranteeNotice } from "../GuaranteeNotice.tsx";
import { PrintedWords } from "../parts.tsx";
import type { Quote, Region } from "../port.ts";
import { orderSteps } from "../contract-steps.ts";
import { hrefOf } from "../route.ts";
import { orderableLines, orderKind, useShop } from "../store.ts";
import { Mono, rich } from "../words.tsx";
import { LegalBlocks } from "./PagesHelp.tsx";

/** The country a region is in: its own where the shop keeps one (OS-EU), else the US every region was. */
const countryOf = (region: Region): string => {
  const own = (region as Region & { country?: unknown }).country;
  return typeof own === "string" && /^[A-Z]{2}$/.test(own) ? own : "US";
};

/** A country's name in the reader's language ("Germany", "Deutschland"); its code where the browser has none. */
function countryName(code: string, locale: string): string {
  try {
    return new Intl.DisplayNames([locale], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

/** "We ship to the 50 states and DC.", or the countries the shop's regions are in, by name. */
export function deliveryLine(regions: readonly Region[], t: ReturnType<typeof useI18n>["t"], locale: string): string {
  const countries = [...new Set(regions.map(countryOf))];
  if (countries.length === 0 || (countries.length === 1 && countries[0] === "US")) return t("pay.usOnly");
  const names = countries.map((c) => countryName(c, locale)).sort((a, b) => a.localeCompare(b, locale));
  let list = names.join(", ");
  try {
    list = new Intl.ListFormat(locale, { type: "conjunction" }).format(names);
  } catch {
    // the comma list stands
  }
  return t("legal.co.countries", { countries: list });
}

/** P4 D: where the shop delivers and how one can pay, at the start of the checkout. */
export function CheckoutStartLines() {
  const { t, locale } = useI18n();
  const regions = useShop((s) => s.base?.regions);
  const online = useShop((s) => s.offer.online);
  const transfer = useShop((s) => s.base?.settings.transferOn === true);
  const gifts = useShop((s) => s.port?.features().offers === true);
  const goods = useShop((s) => s.basket.length > 0);
  const ways = [online ? t("legal.co.payOnline") : transfer ? t("legal.co.payTransfer") : t("legal.co.payNone"), ...(gifts && (online || transfer) ? [t("legal.co.payGift")] : [])];
  return (
    <div className="nl-co-legal-start" data-legal="start">
      {goods && (
        <p>
          <Truck size={16} aria-hidden="true" />
          <span>
            <strong>{t("legal.co.delivers")}</strong> <span className="nl-co-legal-say">{deliveryLine(regions ?? [], t, locale)}</span>
          </span>
        </p>
      )}
      <p>
        <CreditCard size={16} aria-hidden="true" />
        <span>
          <strong>{t("legal.co.pays")}</strong> <span className="nl-co-legal-say">{ways.join(" ")}</span>
        </span>
      </p>
    </div>
  );
}

/** The order's main points: each line and how many, the delivery, the total, as the dry run priced them. */
function MainPoints({ quote }: { quote: Quote | null }) {
  const { t, locale } = useI18n();
  const s = useCheckout();
  const currency = useShop((x) => x.config.currency);
  const gifts = useShop((x) => x.gifts);
  useShop((x) => x.basket);
  const goods = orderKind() === "goods";
  const lines = orderableLines();
  const offer = goods ? chosenOffer(s) : null;
  const euOn = useShop((x) => x.base?.settings.euOn === true);
  return (
    <section className="nl-co-points" aria-labelledby="co-points-h">
      <h3 id="co-points-h">{t("legal.co.points")}</h3>
      <ul>
        {lines.map((line, i) => {
          const row = quote?.lines[i];
          const same = row !== undefined && String(row["variant_id"]) === String(line.variantId);
          const name = [same ? String(row["product_name"] ?? line.name) : line.name, line.label].filter(Boolean).join(" · ");
          return (
            <li key={line.key}>
              <span>
                {rich(t, "legal.co.line", { name, qty: <Mono>{count(line.qty, locale)}</Mono> })}
                {/* The words are a main point of a piece made with them, and so is what that means for sending it back. */}
                <PrintedWords words={line.words} />
                {line.words ? <span className="nl-co-points-note">{t(euOn ? "words.noteEu" : "words.note")}</span> : null}
              </span>
              <Mono>{same ? money(row["line"], currency, locale) : ""}</Mono>
            </li>
          );
        })}
        {gifts.map((g, i) => (
          <li key={g.key}>
            <span>{rich(t, "shop.basket.giftLine", { amount: <Mono>{money(quote?.gifts[i]?.["amount"] ?? g.amount, currency, locale)}</Mono>, to: g.toName.trim() === "" ? g.toEmail : g.toName })}</span>
          </li>
        ))}
        {goods && quote !== null && (
          <li>
            <span>{[t("legal.co.delivery"), serviceName(offer)].filter(Boolean).join(" · ")}</span>
            <Mono>{money(quote.order["shipping"], currency, locale)}</Mono>
          </li>
        )}
        {quote !== null && (
          <li className="nl-co-points-total">
            <span>{t("legal.co.total")}</span>
            <Mono>{money(quote.order["total"], currency, locale)}</Mono>
          </li>
        )}
      </ul>
    </section>
  );
}

/**
 * The legal-guarantee box, while the EU parts are on (legal-kit's `GUARANTEE` has its words and why): the kit's own
 * in its languages, else its English with the words written on the server laid over it (`kitSetIn`).
 */
export function GuaranteeBox() {
  const { locale, legal } = useI18n();
  const g = kitSetIn(GUARANTEE, "guarantee", locale, legal);
  return (
    <div className="nl-co-guarantee" role="note" aria-labelledby="co-guarantee-h" data-legal="guarantee">
      <span className="nl-co-guarantee-mark" aria-hidden="true">
        EU
      </span>
      <div className="nl-co-guarantee-body">
        {g.translation !== null && <span className="nl-legal-tag">{g.translation}</span>}
        <h3 id="co-guarantee-h">{g.title}</h3>
        {g.paras.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
        {/* The EU's own notice, which the words above don't replace. */}
        <GuaranteeNotice picture />
      </div>
    </div>
  );
}

/** "How your contract is made" in the shopper's language, from the shop's own facts. */
function useOrderSteps() {
  const { t, locale } = useI18n();
  const shopLanguage = useShop((x) => x.base?.settings.shopLanguage ?? null);
  const emailOptional = useShop((x) => x.base?.settings.emailOptional === true);
  return orderSteps(locale, t, { shopLanguage, emailOptional });
}

/** "How your contract is made", open: on the terms page, after the shop's own terms. */
export function ContractStepsBlock() {
  const steps = useOrderSteps();
  const id = useId();
  return (
    <section className="nl-made" data-legal="contract-steps" aria-labelledby={id}>
      <h2 id={id} className="nl-h3 nl-legal-h">
        {steps.title}
      </h2>
      <LegalBlocks blocks={steps.blocks} />
    </section>
  );
}

/** The same above the order button, folded to its title until the shopper opens it. */
export function ContractStepsFold() {
  const steps = useOrderSteps();
  return (
    <details className="nl-made nl-made--fold" data-legal="contract-steps">
      <summary className="nl-made-sum">{steps.title}</summary>
      <LegalBlocks blocks={steps.blocks} />
    </details>
  );
}

/** P4 E: what stands directly above the order button. */
export function BeforeOrder() {
  const { t } = useI18n();
  const s = useCheckout();
  const euOn = useShop((x) => x.base?.settings.euOn === true);
  useShop((x) => x.basketQuote);
  const quote = orderKind() === "goods" ? chosenQuote(s) : (chosenQuote(s) ?? useShop.getState().basketQuote?.quote ?? null);
  // In a new tab: the order in progress stays as it is.
  const link = (view: "terms" | "privacy" | "withdrawalInfo", key: "legal.co.terms" | "legal.co.privacy" | "legal.co.withdrawal") => (
    <a href={hrefOf({ view })} target="_blank" rel="noopener">
      {t(key)}
    </a>
  );
  return (
    <div className="nl-co-before" data-legal="before-order">
      <MainPoints quote={quote} />
      {euOn && <GuaranteeBox />}
      <ContractStepsFold />
      <p className="nl-co-accept">
        {euOn
          ? rich(t, "legal.co.acceptEu", { terms: link("terms", "legal.co.terms"), privacy: link("privacy", "legal.co.privacy"), withdrawal: link("withdrawalInfo", "legal.co.withdrawal") })
          : rich(t, "legal.co.accept", { terms: link("terms", "legal.co.terms"), privacy: link("privacy", "legal.co.privacy") })}
      </p>
    </div>
  );
}
