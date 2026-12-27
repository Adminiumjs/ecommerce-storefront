/**
 * S6 the checkout: one page in three steps (Contact → Delivery → Pay) beside
 * a sticky summary; then S7 the paying states and S8 the confirmation
 * (`CheckoutDone.tsx`), and the refusals in their dialog
 * (`CheckoutRefusal.tsx`).
 *
 * The state and its rules are `../checkout.ts`. Each delivery service offered
 * to the state is priced by its own dry run; the summary's figures, the Pay
 * button's amount and the total the order is sent at are the chosen one's.
 * A gift-cards-only order ships nothing: its steps are Contact → Pay.
 */
import { ContractButton } from "@adminiumjs/skin-kit/react";
import { ArrowRight, CircleAlert, Gift, User } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

import "../checkout.css";

import { countryName, postcodeDigits, postcodeExample, townLine } from "../../address.ts";
import { useI18n, type MessageKey } from "../../i18n/index.tsx";
import {
  asksState,
  chosenOffer,
  chosenQuote,
  closed,
  countryOf,
  goStep,
  needsSignIn,
  nextStep,
  offersFor,
  pickOffer,
  orderReady,
  placeOrder,
  prefillAddress,
  regionOf,
  regionsIn,
  requoteOffers,
  resumePay,
  serviceName,
  setAddress,
  emailOptionalFor,
  emailOptionalServices,
  emailOptionalSomewhere,
  setContact,
  setPhone,
  shippedCountries,
  stepsOf,
  stopPay,
  useCheckout,
  type FieldId,
  type StepId,
} from "../checkout.ts";
import { count, dayRange, dayShort, isZero, money } from "../format.ts";
import { Field, FieldError, LockIcon, Picture, PrintedWords, ShopLink, Spinner } from "../parts.tsx";
import type { Quote } from "../port.ts";
import { announce, giftNotSold, linePicture, NONE, openSignIn, orderableLines, orderHolds, orderKind, payMethod, switchedOff, useShop } from "../store.ts";
import { Mono, rich } from "../words.tsx";
import { CardBox, CodeBox, Totals } from "./Basket.tsx";
import { BringsLine, CheckoutPoints } from "./Points.tsx";
import { Confirmation, Paying } from "./CheckoutDone.tsx";
import { RefusalDialog } from "./CheckoutRefusal.tsx";
import { BeforeOrder, CheckoutStartLines } from "./CheckoutLegal.tsx";

const STEP_WORDS: Record<StepId, MessageKey> = { contact: "pay.step.contact", delivery: "pay.step.delivery", pay: "pay.step.pay" };

/** Each field's element id and its message when it is wrong. */
const FIELDS: Record<FieldId, { id: string; error: MessageKey }> = {
  email: { id: "co-email", error: "pay.email.bad" },
  name: { id: "co-name", error: "pay.name.bad" },
  shipName: { id: "co-ship-name", error: "pay.name.bad" },
  line1: { id: "co-line1", error: "pay.err.street" },
  city: { id: "co-city", error: "pay.err.city" },
  region: { id: "co-region", error: "pay.err.state" },
  zip: { id: "co-zip", error: "pay.err.zip" },
  phone: { id: "co-phone", error: "pay.err.phone" },
};

/** Two letters for the contact card: the customer's initials. */
function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : "")).toUpperCase();
}

/**
 * A field's message when it is wrong, in its country's words: a US address
 * asks for a state and a 5-digit ZIP; another asks for a region only where
 * it has them, and its postcode by the country's own example.
 */
function errorText(field: FieldId, t: ReturnType<typeof useI18n>["t"]): string {
  // Left out, where only some services go without it: the one chosen needs it.
  if (field === "email" && useCheckout.getState().email.trim() === "" && !emailOptionalFor(chosenOffer())) {
    const service = serviceName(chosenOffer());
    return service === null ? t("pay.email.bad") : t("pay.email.neededFor", { service });
  }
  const country = countryOf();
  if (country !== "US" && field === "region") return t("pay.err.region");
  if (country !== "US" && field === "zip") {
    const example = postcodeExample(country);
    return example === "" ? t("pay.err.postcodeAny") : t("pay.err.postcode", { example });
  }
  return t(FIELDS[field].error);
}

function useError(field: FieldId): string | null {
  const { t } = useI18n();
  const wrong = useCheckout((s) => s.errors[field] === true);
  useCheckout((s) => s.address.country);
  return wrong ? errorText(field, t) : null;
}

function Stepper({ steps, step }: { steps: StepId[]; step: StepId }) {
  const { t, locale } = useI18n();
  const at = steps.indexOf(step);
  return (
    <ol className="nl-co-stepper" aria-label={t("pay.steps")}>
      {steps.map((id, i) => {
        const done = i < at;
        return (
          <li key={id} className="nl-co-stepper-item">
            <button type="button" className="nl-co-step" aria-current={i === at ? "step" : undefined} disabled={i > at} onClick={() => goStep(id)}>
              <span className="nl-co-dot" aria-hidden="true">
                {done ? "✓" : count(i + 1, locale)}
              </span>
              {t(STEP_WORDS[id])}
              {done && <span className="nl-sr">, {t("pay.step.done")}</span>}
            </button>
            {i < steps.length - 1 && <span className="nl-co-sep" aria-hidden="true" />}
          </li>
        );
      })}
    </ol>
  );
}

function StepCard({ id, children }: { id: StepId; children: ReactNode }) {
  const { t } = useI18n();
  return (
    <section className="nl-co-card" aria-labelledby={`co-h-${id}`}>
      <h2 id={`co-h-${id}`} className="nl-co-h2" tabIndex={-1}>
        {t(STEP_WORDS[id])}
      </h2>
      {children}
    </section>
  );
}

function NextButton({ onNext }: { onNext: () => void }) {
  const { t } = useI18n();
  return (
    <button type="button" className="nl-btn nl-btn--accent nl-btn--lg nl-co-next" onClick={onNext}>
      {t("pay.continue")}
      <ArrowRight size={17} aria-hidden="true" className="nl-flip" />
    </button>
  );
}

function TransferSignIn() {
  const { t } = useI18n();
  return (
    <div className="nl-co-signin-card">
      <LockIcon size={16} />
      <div className="nl-grow">
        <div className="nl-strong">{t("pay.transferSignIn")}</div>
        <div className="nl-muted nl-small">{t("pay.transferSignInSub")}</div>
      </div>
      <button type="button" className="nl-btn nl-btn--accent" aria-haspopup="dialog" onClick={() => openSignIn()}>
        {t("pay.signIn")}
      </button>
    </div>
  );
}

function ContactStep({ onNext }: { onNext: () => void }) {
  const { t, locale } = useI18n();
  useShop((s) => s.base);
  // A guest may leave the address out where the shop or one of its services allows it (owner, 2026-12-01).
  const mayLeave = emailOptionalSomewhere();
  const services = emailOptionalServices();
  const customer = useShop((s) => s.customer);
  const shopName = useShop((s) => s.base?.settings.name ?? "");
  const email = useCheckout((s) => s.email);
  const name = useCheckout((s) => s.name);
  const news = useCheckout((s) => s.news);
  const noReviews = useCheckout((s) => s.noReviews);
  // Plan 91: the shop that asks for reviews says so here, and takes a no (LEG-5); a gift card's order is never asked.
  const asksReviews = useShop((s) => s.base?.settings.reviewsOn ?? false);
  const shopEmail = useShop((s) => s.base?.settings.email ?? "");
  const emailError = useError("email");
  const nameError = useError("name");
  const gift = orderKind() === "gift";
  const transferGuest = needsSignIn();
  // A signed-in customer already on the news list is not asked again (D4).
  // Only a signed-in customer is asked: a guest's typed address proves nothing, and nobody is signed up by another.
  const showTick = !transferGuest && customer !== null && !customer.news;
  return (
    <StepCard id="contact">
      {customer !== null ? (
        <div className="nl-co-identity">
          <span className="nl-co-initials" aria-hidden="true">
            {initials(customer.name || customer.email)}
          </span>
          <span className="nl-co-identity-text">{customer.name === "" ? customer.email : `${customer.name} · ${customer.email}`}</span>
        </div>
      ) : transferGuest ? (
        <TransferSignIn />
      ) : (
        <>
          {gift && <Field id="co-name" label={t("pay.name")} autoComplete="name" value={name} error={nameError} onChange={(e) => setContact({ name: e.target.value })} />}
          <Field
            id="co-email"
            type="email"
            label={t(mayLeave ? "pay.emailOptional" : "pay.email")}
            {...(mayLeave ? { hint: services.length === 0 ? t("pay.email.leaveHint") : t("pay.email.leaveHintWith", { services: new Intl.ListFormat(locale, { type: "disjunction" }).format(services) }) } : {})}
            autoComplete="email"
            value={email}
            error={emailError}
            onChange={(e) => setContact({ email: e.target.value })}
          />
          <button type="button" className="nl-co-signin" aria-haspopup="dialog" onClick={() => openSignIn()}>
            <User size={16} aria-hidden="true" />
            {t("pay.signInFaster")}
          </button>
        </>
      )}
      {showTick && (
        <div className="nl-co-news">
          <label className="nl-check nl-co-news-tick">
            <input type="checkbox" checked={news} aria-describedby="co-news-line" onChange={(e) => setContact({ news: e.target.checked })} />
            {t("pay.news.tick", { shop: shopName })}
          </label>
          <div id="co-news-line" className="nl-co-news-line">
            {t("pay.news.line")}
          </div>
        </div>
      )}
      {asksReviews && !gift && !transferGuest && (
        <div className="nl-co-news">
          <label className="nl-check nl-co-news-tick">
            <input type="checkbox" checked={noReviews} aria-describedby="co-reviews-line" onChange={(e) => setContact({ noReviews: e.target.checked })} />
            {t("pay.reviews.no")}
          </label>
          <div id="co-reviews-line" className="nl-co-news-line">
            {t("pay.reviews.line", { email: shopEmail })}
          </div>
        </div>
      )}
      {!transferGuest && <NextButton onNext={onNext} />}
    </StepCard>
  );
}

function Speeds() {
  const { t, locale } = useI18n();
  const regionId = useCheckout((s) => regionOf(s.address));
  const quotes = useCheckout((s) => s.quotes);
  const chosen = useCheckout((s) => chosenOffer(s)?.id ?? null);
  const currency = useShop((s) => s.config.currency);
  useShop((s) => s.base);
  const offers = offersFor(regionId);
  return (
    <fieldset className="nl-fieldset nl-co-speeds">
      <legend className="nl-co-legend">{t("pay.speed")}</legend>
      {regionId === "" ? (
        <p className="nl-muted nl-small">{t("pay.speed.pickState")}</p>
      ) : offers.length === 0 ? (
        <p className="nl-notice">{t("pay.speed.none")}</p>
      ) : (
        offers.map((offer) => {
          const said = quotes[String(offer.id)];
          const order = said?.quote?.order ?? null;
          const on = String(offer.id) === String(chosen);
          const days = order === null ? "" : offer.ownVan ? dayShort(order["est_van_day"], locale) : dayRange(order["est_from"], order["est_to"], locale);
          return (
            <label key={String(offer.id)} className={`nl-co-speed ${on ? "nl-co-speed--on" : ""}`}>
              <input type="radio" name="co-speed" checked={on} onChange={() => pickOffer(offer.id)} />
              <span className="nl-co-speed-text">
                <span className="nl-co-speed-name">{serviceName(offer)}</span>
                {offer.pickup ? (
                  offer.pickupNote !== null && <span className="nl-co-speed-when">{offer.pickupNote}</span>
                ) : (
                  days !== "" && <span className="nl-co-speed-when">{t(offer.ownVan ? "pay.speed.van" : "pay.speed.arrives", { days })}</span>
                )}
              </span>
              <span className="nl-co-speed-price">
                {order === null ? (
                  said?.state === "failed" ? (
                    "—"
                  ) : (
                    <>
                      <Spinner size={15} />
                      <span className="nl-sr">{t("pay.speed.pricing")}</span>
                    </>
                  )
                ) : isZero(order["shipping"]) ? (
                  t("shop.basket.free")
                ) : (
                  <Mono>{money(order["shipping"], currency, locale)}</Mono>
                )}
              </span>
            </label>
          );
        })
      )}
    </fieldset>
  );
}

/** "We ship to the 50 states and DC." for a shop that ships in the US alone; else the countries it ships to, by name. */
function ShipsTo({ countries }: { countries: string[] }) {
  const { t, locale } = useI18n();
  if (countries.length === 0 || (countries.length === 1 && countries[0] === "US")) return <p className="nl-muted nl-small nl-co-flush">{t("pay.usOnly")}</p>;
  const names = new Intl.ListFormat(locale, { type: "conjunction" }).format(countries.map((c) => countryName(c, locale)));
  return <p className="nl-muted nl-small nl-co-flush">{t("pay.shipsTo", { countries: names })}</p>;
}

function DeliveryStep({ onNext }: { onNext: () => void }) {
  const { t, locale } = useI18n();
  const a = useCheckout((s) => s.address);
  const phone = useCheckout((s) => s.phone);
  const pickup = useCheckout((s) => chosenOffer(s)?.pickup === true);
  useShop((s) => s.base);
  const countries = shippedCountries();
  const country = countryOf(a);
  const us = country === "US";
  const regions = regionsIn(country);
  // Where a service is collected, not sent, the services come before the street: a pickup asks none.
  const collectable = offersFor(regionOf(a)).some((o) => o.pickup);
  const errors = { shipName: useError("shipName"), line1: useError("line1"), city: useError("city"), region: useError("region"), zip: useError("zip"), phone: useError("phone") };
  const regionField = asksState(country) && (
    <div className="nl-field">
      <label htmlFor="co-region" className="nl-label">
        {t(us ? "pay.state" : "pay.region")}
      </label>
      <select id="co-region" className="nl-input nl-co-select" autoComplete="shipping address-level1" value={a.regionId} aria-invalid={errors.region ? true : undefined} aria-describedby={errors.region ? "co-region-err" : undefined} onChange={(e) => setAddress({ regionId: e.target.value })}>
        <option value="">{t(us ? "pay.chooseState" : "pay.chooseRegion")}</option>
        {regions.map((r) => (
          <option key={String(r.id)} value={String(r.id)}>
            {r.name}
          </option>
        ))}
      </select>
      {errors.region !== null && <FieldError id="co-region-err">{errors.region}</FieldError>}
    </div>
  );
  const street = !pickup && (
    <>
      <Field id="co-line1" className="nl-co-wide" label={t("pay.line1")} autoComplete="shipping address-line1" value={a.line1} error={errors.line1} onChange={(e) => setAddress({ line1: e.target.value })} />
      <Field id="co-line2" label={t("pay.line2")} autoComplete="shipping address-line2" value={a.line2} onChange={(e) => setAddress({ line2: e.target.value })} />
      <Field id="co-city" label={t("pay.city")} autoComplete="shipping address-level2" value={a.city} error={errors.city} onChange={(e) => setAddress({ city: e.target.value })} />
    </>
  );
  const zip = !pickup && (
    <Field
      id="co-zip"
      label={t(us ? "pay.zip" : "pay.postcode")}
      inputMode={us || postcodeDigits(country) ? "numeric" : "text"}
      autoComplete="shipping postal-code"
      maxLength={10}
      value={a.zip}
      error={errors.zip}
      onChange={(e) => setAddress({ zip: e.target.value })}
    />
  );
  return (
    <StepCard id="delivery">
      <ShipsTo countries={countries} />
      <div className="nl-co-address">
        <Field id="co-ship-name" className="nl-co-wide" label={t("pay.shipName")} autoComplete="shipping name" value={a.shipName} error={errors.shipName} onChange={(e) => setAddress({ shipName: e.target.value })} />
        {countries.length > 1 && (
          <div className="nl-field nl-co-wide">
            <label htmlFor="co-country" className="nl-label">
              {t("pay.country")}
            </label>
            <select id="co-country" className="nl-input nl-co-select" autoComplete="shipping country" value={country} onChange={(e) => setAddress({ country: e.target.value })}>
              {countries.map((c) => (
                <option key={c} value={c}>
                  {countryName(c, locale)}
                </option>
              ))}
            </select>
          </div>
        )}
        {collectable ? regionField : street}
        {!collectable && regionField}
        {!collectable && zip}
      </div>
      {collectable && <Speeds />}
      {collectable && !pickup && (
        <div className="nl-co-address">
          {street}
          {zip}
        </div>
      )}
      <div className="nl-co-address">
        <Field
          id="co-phone"
          className="nl-co-wide"
          type="tel"
          label={t(pickup ? "pay.phone" : "pay.phoneOptional")}
          hint={t(pickup ? "pay.phone.hintPickup" : "pay.phone.hint")}
          autoComplete="tel"
          inputMode="tel"
          maxLength={32}
          value={phone}
          error={errors.phone}
          onChange={(e) => setPhone(e.target.value)}
        />
      </div>
      {!collectable && <Speeds />}
      <NextButton onNext={onNext} />
    </StepCard>
  );
}

/** OS-L (§ 312j(3) BGB; product research, not legal advice): the button says only "Order and pay", however one pays. */
function payLabel(quote: Quote | null, t: ReturnType<typeof useI18n>["t"]): string {
  if (quote === null && payMethod() !== "transfer") return t("pay.step.pay");
  return t("legal.orderButton");
}

function PayStep() {
  const { t, locale } = useI18n();
  const s = useCheckout();
  const customer = useShop((x) => x.customer);
  const regions = useShop((x) => x.base?.regions ?? NONE);
  useShop((x) => x.basketQuote);
  const quote = chosenQuote(s);
  const offer = chosenOffer(s);
  const goods = orderKind() === "goods";
  const transferGuest = needsSignIn();
  const ready = orderReady(s);
  const codeNote = useShop((x) => x.codeNote);
  const cardNote = useShop((x) => x.cardNote);
  // The press found a code or a card typed and never used. Refused, its box says why: the shopper is taken there.
  const refusedBox = !s.typedOn ? null : codeNote !== null ? "code-in2" : cardNote !== null ? "gift-in2" : null;
  useEffect(() => {
    if (refusedBox === null) return;
    document.getElementById(refusedBox)?.focus();
    useCheckout.setState({ typedOn: false });
  }, [refusedBox]);
  // A gift card the basket sells that Offers won't make: said before the button, which waits (owner, 2026-12-01).
  const card = useShop((x) => x.card);
  const notSold = giftNotSold(quote, card);
  const a = s.address;
  const country = countryOf(a);
  const region = regions.find((r) => String(r.id) === regionOf(a));
  // The country is named only where the shop ships to more than one.
  const where = shippedCountries().length > 1 ? countryName(country, locale) : "";
  const rows: { key: StepId; label: MessageKey; value: string; to: StepId }[] = [{ key: "contact", label: "pay.review.contact", value: customer?.email ?? (s.email.trim() === "" ? t("pay.review.noEmail") : s.email.trim()), to: "contact" }];
  if (goods) {
    const town = townLine(country, { city: a.city, state: region?.code ?? null, postcode: a.zip });
    const phone = s.phone.trim();
    if (offer?.pickup === true) {
      rows.push({ key: "delivery", label: "pay.review.pickup", value: [a.shipName, phone].map((x) => x.trim()).filter(Boolean).join(", "), to: "delivery" });
      rows.push({ key: "pay", label: "pay.review.speed", value: [serviceName(offer), offer.pickupNote ?? ""].filter(Boolean).join(" · "), to: "delivery" });
    } else {
      rows.push({ key: "delivery", label: "pay.review.deliverTo", value: [a.shipName, a.line1, a.line2, town, where, phone].map((x) => x.trim()).filter(Boolean).join(", "), to: "delivery" });
      const van = offer?.ownVan === true;
      const days = quote === null ? "" : van ? dayShort(quote.order["est_van_day"], locale) : dayRange(quote.order["est_from"], quote.order["est_to"], locale);
      rows.push({ key: "pay", label: "pay.review.speed", value: [serviceName(offer), days === "" ? "" : t(van ? "pay.speed.van" : "pay.speed.arrives", { days })].filter(Boolean).join(" · "), to: "delivery" });
    }
  }
  // Nothing left to pay is said first, however the rest would have been paid: by the gift card, or by a code or a voucher.
  const covered = quote !== null && isZero(quote.payment?.due ?? quote.order["total"]);
  const note = covered ? t(quote.payment === null ? "pay.nothingToPay" : "pay.coveredWhere") : payMethod() === "transfer" ? t("pay.transferWhere") : t("pay.payWhere");
  return (
    <StepCard id="pay">
      <dl className="nl-co-review">
        {rows.map((r) => (
          <div key={r.key} className="nl-co-review-row">
            <dt>{t(r.label)}</dt>
            <dd>
              <span className="nl-co-review-value">{r.value}</span>
              <button type="button" className="nl-co-change" aria-label={t("pay.changeOf", { what: t(r.label) })} onClick={() => goStep(r.to)}>
                {t("pay.change")}
              </button>
            </dd>
          </div>
        ))}
      </dl>
      {transferGuest ? (
        <TransferSignIn />
      ) : (
        <>
          <BeforeOrder />
          {notSold && (
            <p className="nl-error nl-co-gift-refused" role="alert">
              <CircleAlert size={14} aria-hidden="true" />
              <span>{t(switchedOff(quote) ? "pay.ref.giftOff" : "pay.ref.giftNotSold")}</span>
            </p>
          )}
          {/* The contract button (CD32): the kit's, in the shop's own face and colours, never carrying the amount; its lock
              (a spinner while the order is checked) is the kit's decorative icon. Never natively disabled: it keeps its
              place in the tab order and says why it can't be pressed. */}
          <ContractButton
            type="button"
            className="nl-btn nl-btn--accent nl-btn--add nl-co-pay"
            busy={s.checking}
            unavailable={!ready || notSold}
            icon={s.checking ? <Spinner size={18} /> : <LockIcon size={17} />}
            onClick={() => void placeOrder()}
          >
            {s.checking ? t("pay.checking") : payLabel(quote, t)}
          </ContractButton>
          {/* One place for both lines: an empty status of its own would leave a gap under the first. */}
          <div>
            <p className="nl-co-paynote">{note}</p>
            <div role="status">{s.typedOn && ready && refusedBox === null && <p className="nl-co-paynote nl-co-typed">{t("pay.typedOn")}</p>}</div>
          </div>
          {s.failed && (
            <div role="alert">
              <FieldError id="co-pay-err">{t("shop.failed.short")}</FieldError>
            </div>
          )}
        </>
      )}
    </StepCard>
  );
}

function Summary() {
  const { t, locale } = useI18n();
  const s = useCheckout();
  const basketQuote = useShop((x) => x.basketQuote);
  const gifts = useShop((x) => x.gifts);
  const currency = useShop((x) => x.config.currency);
  useShop((x) => x.basket);
  useShop((x) => x.basketStock);
  const goods = orderKind() === "goods";
  const chosen = chosenQuote(s);
  const quote = goods ? (chosen ?? basketQuote?.quote ?? null) : (basketQuote?.quote ?? null);
  const withTax = !goods || chosen !== null;
  const offer = chosenOffer(s);
  const lines = orderableLines();
  const cards = useShop((x) => x.cardPicture);
  return (
    <aside className="nl-summary nl-co-summary" aria-labelledby="co-sum">
      <h2 id="co-sum" className="nl-h4">
        {t("shop.basket.summary")}
      </h2>
      {lines.map((line, i) => {
        const row = quote?.lines[i];
        const same = row !== undefined && String(row["variant_id"]) === String(line.variantId);
        return (
          <div key={line.key} className="nl-co-line">
            <span className="nl-co-line-pic">
              <Picture url={linePicture(line, cards)} icon={line.categoryIcon} size="thumb" />
            </span>
            <div className="nl-co-line-text">
              <div className="nl-strong">{same ? String(row["product_name"] ?? line.name) : line.name}</div>
              <div className="nl-muted nl-small">
                {line.label ?? ""} <Mono>× {count(line.qty, locale)}</Mono>
              </div>
              <PrintedWords words={line.words} />
            </div>
            <Mono className="nl-co-line-total">{same ? money(row["line"], currency, locale) : ""}</Mono>
          </div>
        );
      })}
      {gifts.map((g, i) => {
        const amount = quote?.gifts[i]?.["amount"] ?? g.amount;
        return (
          <div key={g.key} className="nl-co-line">
            <span className="nl-co-line-pic">
              <span className="nl-pic nl-pic--thumb nl-pic--gift">
                <Gift size={20} aria-hidden="true" />
              </span>
            </span>
            <div className="nl-co-line-text">
              <div className="nl-strong">{rich(t, "shop.basket.giftLine", { amount: <Mono>{money(amount, currency, locale)}</Mono>, to: g.toName.trim() === "" ? g.toEmail : g.toName })}</div>
            </div>
            <Mono className="nl-co-line-total">{money(amount, currency, locale)}</Mono>
          </div>
        );
      })}
      <div className="nl-summary-boxes">
        <CodeBox id="code-in2" />
        <CardBox id="gift-in2" />
        {goods && <CheckoutPoints net={Number(quote?.order["net"] ?? 0)} />}
      </div>
      <div className="nl-co-totals">
        <Totals quote={quote} withTax={withTax} {...(goods && offer !== null ? { serviceLabel: serviceName(offer) ?? "" } : {})} />
      </div>
      <BringsLine net={Number(quote?.order["net"] ?? 0)} />
    </aside>
  );
}

function Closed() {
  const { t } = useI18n();
  return (
    <section className="nl-co-card" aria-labelledby="co-closed">
      <h2 id="co-closed" className="nl-co-h2">
        {t("pay.closed")}
      </h2>
      <p className="nl-muted">{t("pay.closedSub")}</p>
      <ShopLink to={{ view: "basket" }} className="nl-btn nl-btn--quiet nl-co-next">
        {t("shop.checkout.backToBasket")}
      </ShopLink>
    </section>
  );
}

function EmptyCheckout() {
  const { t } = useI18n();
  return (
    <main id="main" className="nl-page nl-page--narrow nl-fade">
      <h1 className="nl-h1 nl-h1--spaced">{t("pay.title")}</h1>
      <div className="nl-empty">
        <h2 className="nl-empty-title">{t("shop.basket.emptyTitle")}</h2>
        <p>{t("shop.basket.emptySub")}</p>
        <ShopLink to={{ view: "shop" }} className="nl-btn nl-btn--accent">
          {t("shop.basket.start")}
        </ShopLink>
      </div>
    </main>
  );
}

/** Says what the page is doing in the one polite live region: checking, and each paying state. */
function useSaying(): void {
  const { t } = useI18n();
  const checking = useCheckout((s) => s.checking);
  const back = useCheckout((s) => s.back);
  const noEmail = useCheckout((s) => s.held?.noEmail === true);
  useEffect(() => {
    if (checking) announce(t("pay.checking"));
  }, [checking, t]);
  useEffect(() => {
    const words: Partial<Record<NonNullable<typeof back>, MessageKey>> = {
      handoff: "pay.handoff",
      checking: "pay.checkingPay",
      confirming: "pay.bank",
      failed: "pay.failed",
      notPaid: "pay.notPaid",
      paidCancelled: "pay.paidCancelled",
      startRefused: "pay.startRefused",
      paid: noEmail ? "pay.noEmailed" : "pay.emailed",
    };
    const key = back === null ? undefined : words[back];
    if (key !== undefined) announce(t(key));
  }, [back, t, noEmail]);
}

export function CheckoutScreen() {
  const { t } = useI18n();
  const stage = useCheckout((s) => s.stage);
  const held = useCheckout((s) => s.held);
  const step = useCheckout((s) => s.step);
  const empty = useShop((s) => s.basket.length + s.gifts.length === 0);
  const clientKey = useShop((s) => s.clientKey);
  const signedIn = useShop((s) => s.customer?.email ?? null);
  const online = useShop((s) => s.offer.online);
  const loading = useShop((s) => s.loading);
  // A code or a gift card the basket's own dry run took off changes the order without a new basket key.
  const codes = useShop((s) => s.codes);
  const card = useShop((s) => s.card);
  // A line Inventory just called sold out leaves the order too.
  const holds = useShop(() => orderHolds());
  useShop((s) => s.basketQuote);
  useShop((s) => s.basketStock);
  const moved = useRef(false);
  useSaying();

  // Every change to the order (its lines, codes, gift card), the sign-in or the way to pay prices each service again.
  useEffect(() => {
    if (stage === "form") void requoteOffers();
  }, [clientKey, codes, card, holds, signedIn, online, loading, stage]);

  // Signed in (before or on this page), the last order's address fills what is still empty.
  useEffect(() => {
    if (signedIn !== null) prefillAddress();
  }, [signedIn]);

  // A new step starts at its heading, so a screen reader hears where it is.
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    document.getElementById(`co-h-${step}`)?.focus();
    window.scrollTo?.(0, 0);
  }, [step]);

  if (stage === "done" && held !== null) return <Confirmation held={held} />;
  if (stage === "paying") return <Paying />;
  if (empty) return <EmptyCheckout />;

  const steps = stepsOf(orderKind());
  const current = steps.includes(step) ? step : steps[0]!;
  const onNext = () => {
    const wrong = nextStep();
    if (wrong === null) {
      moved.current = true;
      return;
    }
    announce(errorText(wrong, t));
    const focus = () => document.getElementById(FIELDS[wrong].id)?.focus();
    // A field on a step the page has just gone back to is drawn after this: focused then.
    if (document.getElementById(FIELDS[wrong].id) === null) setTimeout(focus, 0);
    else focus();
  };
  const shut = closed();
  return (
    <main id="main" className="nl-page nl-page--narrow nl-fade">
      <h1 className="nl-h1 nl-co-title">{t("pay.title")}</h1>
      {!shut && <CheckoutStartLines />}
      <Stepper steps={steps} step={current} />
      <div className="nl-co-grid">
        <div className="nl-co-main">{shut ? <Closed /> : current === "contact" ? <ContactStep onNext={onNext} /> : current === "delivery" ? <DeliveryStep onNext={onNext} /> : <PayStep />}</div>
        <Summary />
      </div>
      <RefusalDialog />
    </main>
  );
}

/** Back from the pay page on the order's address: the paying states, then the confirmation. Shown when `heldCheckout()`. */
export function PayReturn() {
  const stage = useCheckout((s) => s.stage);
  const held = useCheckout((s) => s.held);
  useSaying();
  useEffect(() => {
    void resumePay();
    return () => stopPay();
  }, []);
  if (held === null) return null;
  if (stage === "done") return <Confirmation held={held} />;
  return <Paying />;
}
