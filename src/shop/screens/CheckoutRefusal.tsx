/**
 * A refused save, said in a centred alertdialog over the whole page (D2):
 * prices changed (each moved line "Was / Now", the totals of a new dry run),
 * sold while checking out (each line marked, "Order at" held until every one
 * is changed or removed, D3, then Adminium's total for what is left, F3), a
 * code that no longer applies, too many tries, or the shop closed. Nothing is
 * ordered until the shopper presses again; Escape and "Go back" close it and
 * focus returns to the Pay button.
 */
import { ContractButton } from "@adminiumjs/skin-kit/react";
import { CircleAlert, Tag } from "lucide-react";

import { useI18n } from "../../i18n/index.tsx";
import { closeRefusal, changeMarked, orderAtRefusal, refusalBlocked, refusalTotal, removeMarked, useCheckout, serviceName, chosenOffer, type Refusal } from "../checkout.ts";
import { count, money } from "../format.ts";
import { PrintedWords, ShopLink, Spinner, useDialog } from "../parts.tsx";
import { removeLine, useShop } from "../store.ts";
import { Mono, rich } from "../words.tsx";
import { Totals } from "./Basket.tsx";

function Title({ refusal }: { refusal: Refusal }) {
  const { t, locale } = useI18n();
  const currency = useShop((s) => s.config.currency);
  switch (refusal.kind) {
    case "prices":
      return <>{t("pay.ref.prices")}</>;
    case "stock":
      return <>{t("pay.ref.stock")}</>;
    case "code": {
      const total = refusalTotal(refusal);
      return total === null ? <>{t("pay.ref.codeCant")}</> : <>{rich(t, "pay.ref.code", { code: <Mono>{refusal.code}</Mono>, total: <Mono>{money(total, currency, locale)}</Mono> })}</>;
    }
    case "tooMany":
      return <>{t("pay.ref.tooMany")}</>;
    case "closed":
      return <>{t("pay.ref.closed")}</>;
    case "terms":
      return <>{t("pay.ref.terms")}</>;
    case "words":
      return <>{t("words.line.refused")}</>;
    case "giftNotSold":
      return <>{t("pay.ref.giftNotSold")}</>;
    case "giftOff":
      return <>{t("pay.ref.giftOff")}</>;
    case "limit":
      return <LimitWords />;
  }
}

/** The shop's own address to write to, where Settings gives one. */
function LimitWords() {
  const { t } = useI18n();
  const email = useShop((s) => s.base?.settings.email ?? null);
  return <>{email === null || email.trim() === "" ? t("pay.ref.limitNoMail") : t("pay.ref.limit", { email: email.trim() })}</>;
}

function Rows({ refusal }: { refusal: Refusal }) {
  const { t, locale } = useI18n();
  const currency = useShop((s) => s.config.currency);
  const basket = useShop((s) => s.basket);
  if (refusal.kind === "prices") {
    return (
      <>
        {refusal.moved.map((m) => (
          <div key={m.key} className="nl-co-ref-row">
            <div className="nl-co-ref-what">
              <div className="nl-strong">{m.name}</div>
              {m.label !== "" && <div className="nl-muted nl-small">{m.label}</div>}
            </div>
            <div className="nl-co-ref-price">
              <div>
                {t("pay.ref.was")} <Mono className="nl-co-was">{money(m.was, currency, locale)}</Mono>
              </div>
              <div className="nl-co-ref-now">
                {t("pay.ref.now")} <Mono>{money(m.now, currency, locale)}</Mono>
              </div>
            </div>
          </div>
        ))}
      </>
    );
  }
  if (refusal.kind === "code") {
    return (
      <div className="nl-co-ref-row">
        <Tag size={16} aria-hidden="true" className="nl-muted" />
        <div className="nl-co-ref-what">
          <Mono className="nl-strong">{refusal.code}</Mono>
          <div className="nl-co-ref-msg">{t("pay.ref.codeCant")}</div>
        </div>
      </div>
    );
  }
  if (refusal.kind === "words") {
    const line = basket.find((l) => l.key === refusal.key);
    if (line === undefined) return null;
    return (
      <div className="nl-co-ref-row">
        <div className="nl-co-ref-what">
          <div className="nl-strong">{line.name}</div>
          {line.label ? <div className="nl-muted nl-small">{line.label}</div> : null}
          <PrintedWords words={line.words} />
        </div>
        <div className="nl-co-ref-acts">
          <ShopLink to={{ view: "product", slug: line.slug }} className="nl-btn nl-btn--quiet nl-btn--sm" onClick={closeRefusal}>
            {t("words.line.change")}
          </ShopLink>
          <button
            type="button"
            className="nl-btn nl-btn--quiet nl-btn--sm nl-co-remove"
            aria-label={line.words ? t("words.basket.removeOf", { name: line.name, words: line.words }) : `${t("pay.ref.removeIt")} · ${line.name}`}
            onClick={() => {
              removeLine(line.key);
              closeRefusal();
            }}
          >
            {t("pay.ref.removeIt")}
          </button>
        </div>
      </div>
    );
  }
  if (refusal.kind !== "stock") return null;
  return (
    <>
      {refusal.marks.map((mark) => {
        const line = basket.find((l) => l.key === mark.key);
        if (line === undefined) return null;
        const msg = mark.kind === "out" ? t("pay.ref.soldOut") : mark.kind === "left" && mark.left !== null ? t("pay.ref.left", { n: count(mark.left, locale) }, mark.left) : t("pay.ref.fewer");
        return (
          <div key={mark.key} className="nl-co-ref-row">
            <div className="nl-co-ref-what">
              <div className="nl-strong">{line.name}</div>
              <div className="nl-muted nl-small">
                {line.label ?? ""}
                {line.label ? " · " : ""}
                <Mono>× {count(line.qty, locale)}</Mono>
              </div>
              <PrintedWords words={line.words} />
              <div className="nl-co-ref-msg">{msg}</div>
            </div>
            <div className="nl-co-ref-acts">
              {mark.kind !== "out" && (
                <button type="button" className="nl-btn nl-btn--quiet nl-btn--sm" disabled={refusal.busy} aria-label={[t("pay.ref.changeIt"), line.name, line.words ? `“${line.words}”` : null].filter(Boolean).join(" · ")} onClick={() => void changeMarked(mark.key)}>
                  {t("pay.ref.changeIt")}
                </button>
              )}
              <button type="button" className="nl-btn nl-btn--quiet nl-btn--sm nl-co-remove" disabled={refusal.busy} aria-label={[t("pay.ref.removeIt"), line.name, line.words ? `“${line.words}”` : null].filter(Boolean).join(" · ")} onClick={() => void removeMarked(mark.key)}>
                {t("pay.ref.removeIt")}
              </button>
            </div>
          </div>
        );
      })}
    </>
  );
}

export function RefusalDialog() {
  const { t } = useI18n();
  const refusal = useCheckout((s) => s.refusal);
  const offerName = useCheckout((s) => serviceName(chosenOffer(s)));
  const ref = useDialog(refusal !== null, closeRefusal);
  if (refusal === null) return null;
  const canOrder = refusal.kind === "prices" || refusal.kind === "stock" || refusal.kind === "code";
  const quote = refusal.kind === "prices" || refusal.kind === "stock" || refusal.kind === "code" ? refusal.quote : null;
  const blocked = refusalBlocked(refusal);
  const busy = refusal.kind === "stock" && refusal.busy;
  return (
    <div className="nl-scrim nl-scrim--center" onClick={closeRefusal}>
      <div ref={ref} role="alertdialog" aria-modal="true" aria-labelledby="co-ref-title" aria-describedby={canOrder ? "co-ref-note" : undefined} className="nl-dialog nl-co-ref" onClick={(e) => e.stopPropagation()}>
        <div className="nl-co-ref-head">
          <span className="nl-co-ref-icon" aria-hidden="true">
            <CircleAlert size={20} />
          </span>
          <h2 id="co-ref-title" className="nl-co-ref-title">
            <Title refusal={refusal} />
          </h2>
        </div>
        <div className="nl-co-ref-body" aria-busy={busy}>
          <Rows refusal={refusal} />
          {canOrder && quote !== null && <Totals quote={quote} withTax {...(offerName === null ? {} : { serviceLabel: offerName })} />}
          {busy && <Spinner size={18} />}
          {canOrder && (
            <p id="co-ref-note" className="nl-subtle nl-small nl-co-ref-note">
              {t("pay.ref.nothingYet")}
            </p>
          )}
        </div>
        <div className="nl-co-ref-foot">
          <button type="button" className="nl-btn nl-btn--quiet nl-co-ref-back" data-autofocus onClick={closeRefusal}>
            {t("pay.ref.goBack")}
          </button>
          {canOrder && (
            // The press again after a price moved, a piece sold out or a code ended is a contract button too (CD32): the
            // order button's own words, the new total above it (§ 312j(3) BGB; product research, not legal advice).
            <ContractButton type="button" className="nl-btn nl-btn--accent nl-co-ref-order" unavailable={blocked} onClick={() => void orderAtRefusal()}>
              {t("legal.orderButton")}
            </ContractButton>
          )}
        </div>
      </div>
    </div>
  );
}
