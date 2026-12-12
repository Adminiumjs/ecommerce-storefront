/**
 * The shop's legal pages (plan 83, OS-L; P4 B and C): the legal notice, the
 * withdrawal information with the EU's model withdrawal form after it, and
 * "Cancel a contract" in its two steps and its one done page.
 *
 * Rules screens: the shop draws them itself, never a skin (CD5, O6). The
 * texts are the shop's own, from its settings; an empty one says the shop
 * has not written it yet (CD4). The model form is the statutory one
 * (legal-kit's `MODEL_FORM`).
 *
 * "Cancel a contract" looks nothing up (D9). Step 1 asks for the name, the
 * order number as typed, the whole order or some items (as typed, never a
 * list of the order's pieces) and an e-mail; step 2 repeats it with
 * "Confirm the cancellation"; the server stamps when it was received. Every
 * case gets the same done page, whatever was typed. The human check is
 * invisible (the engine's proof of work, solved before the write is sent);
 * its caps per address and per IP answer "Too many tries", one line on
 * step 2 (CD11).
 *
 * Product research, not legal advice (`workplan/83-research/D-outside.md`).
 */
import { kitSetIn, MODEL_FORM } from "@adminiumjs/legal-kit";
import { ArrowLeft, Check, Printer } from "lucide-react";
import { newClientKey } from "@adminiumjs/public-client";
import { useEffect, useRef, useState } from "react";

import "../legal.css";

import { useI18n, type TFunction } from "../../i18n/index.tsx";
import { documentLanguage } from "../door.ts";
import { dayLong, shopDay, shopTime } from "../format.ts";
import { Field, FieldError, looksLikeEmail, Spinner } from "../parts.tsx";
import { isShopError, type WithdrawalReceipt } from "../port.ts";
import { announce, useShop } from "../store.ts";
import { Mono, rich } from "../words.tsx";
import { ArrowLink, useShopAddress, useShopName } from "./PagesParts.tsx";
import { TextPage } from "./PagesHelp.tsx";

/** Print the page, or only its model form (`legal.css` keeps the rest off the paper). */
export function printPart(part: "page" | "form"): void {
  if (typeof window === "undefined" || typeof window.print !== "function") return;
  document.body.dataset["print"] = part;
  try {
    window.print();
  } catch {
    // a browser that prints nothing (a test's) says nothing
  } finally {
    delete document.body.dataset["print"];
  }
}

/** The Print button: the `print` host of `page.text` (contract 1.4) on a legal page, and the legal screens' own. */
export function PrintButton({ part = "page", label }: { part?: "page" | "form"; label: string }) {
  return (
    <button type="button" className="nl-btn nl-btn--quiet nl-btn--sm nl-legal-print" data-noprint="" onClick={() => printPart(part)}>
      <Printer size={15} aria-hidden="true" />
      {label}
    </button>
  );
}

export function LegalNoticeScreen() {
  const { t } = useI18n();
  const text = useShop((s) => s.base?.settings.legalNotice ?? null);
  return <TextPage view="legalNotice" text={text} empty="legal.notWritten" tools={<PrintButton label={t("legal.print")} />} />;
}

export function WithdrawalInfoScreen() {
  const { t } = useI18n();
  const text = useShop((s) => s.base?.settings.withdrawalInfo ?? null);
  return (
    <TextPage view="withdrawalInfo" text={text} empty="legal.notWritten" tools={<PrintButton label={t("legal.print")} />}>
      <ModelFormBlock />
    </TextPage>
  );
}

/**
 * The EU's model withdrawal form, as the shop's own block after its text: the business's name, address and e-mail
 * fill its first line. The business is the one Adminium keeps for this install (0.3.86: the owner's in Studio, else
 * the shop's settings), never another install's; the shop's own settings where Adminium names none.
 */
export function ModelFormBlock() {
  const { t, locale, legal } = useI18n();
  // The kit's own form in its languages; in a language the server added, its English with the words written there.
  const form = kitSetIn(MODEL_FORM, "modelForm", locale, legal);
  const name = useShopName();
  const { address, email } = useShopAddress();
  const identity = useShop((s) => s.base?.legal?.identity ?? null);
  const parts = identity === null ? [name, address, email] : [identity.name, identity.address?.split("\n").join(", ") ?? null, identity.email];
  const trader = parts.filter((p) => p !== null && p !== "").join(", ");
  return (
    <section className="nl-panel nl-legal-form" data-model-form="" aria-labelledby="legal-form-h">
      <div className="nl-legal-form-head">
        <h2 id="legal-form-h" className="nl-h3">
          {form.title}
        </h2>
        <PrintButton part="form" label={t("legal.printForm")} />
      </div>
      {form.translation !== null && <p className="nl-legal-tag">{form.translation}</p>}
      <p className="nl-small nl-muted">{form.intro}</p>
      <p className="nl-strong nl-legal-to">{form.to.replace("{to}", trader)}</p>
      {form.lines.map((line, i) => (
        <div key={i} className="nl-legal-line">
          <span>{line}</span>
          <span className="nl-legal-rule" aria-hidden="true" />
        </div>
      ))}
      <p className="nl-small nl-muted">{form.note}</p>
    </section>
  );
}

// ── "Cancel a contract" ───────────────────────────────────────────────────

type Scope = "all" | "some";
interface Typed {
  name: string;
  order: string;
  scope: Scope;
  which: string;
  email: string;
}
type FieldName = "name" | "order" | "which" | "email";
type Errors = Partial<Record<FieldName, string>>;

/** The `withdrawals` columns' lengths. */
const MAX = { name: 80, order: 40, which: 200, email: 254 } as const;
const FIELD_ID: Record<FieldName, string> = { name: "wd-name", order: "wd-order", which: "wd-which", email: "wd-email" };
/** The column Adminium names in a refusal, as the form's field. */
const FIELD_OF: Record<string, FieldName | undefined> = { name: "name", order_ref: "order", which: "which", email: "email" };
/**
 * What Adminium's plain-text rule refuses in what is typed (`plainText` on the columns): no `/ # @ < > = %`, no web
 * address, and no more digits than the column takes (so a receipt to any address never carries a phone number).
 * Said on the field before step 2, rather than as a refusal after it.
 */
const NOT_PLAIN = /[/#@<>=%]|:\/\/|www\./i;
const DIGITS = { name: 0, order: 8, which: 6 } as const;
const digitsIn = (s: string) => (s.match(/\p{Nd}/gu) ?? []).length;
/** One line, as the column keeps it: a new line typed in the box is a space. */
const oneLine = (s: string) => s.replace(/\s+/g, " ").trim();

function plainError(value: string, field: "name" | "order" | "which", t: TFunction): string | undefined {
  if (NOT_PLAIN.test(value)) return t("legal.wd.err.plain");
  if (digitsIn(value) > DIGITS[field]) return t("legal.wd.err.digits");
  return undefined;
}

function errorsOf(v: Typed, t: TFunction): Errors {
  const e: Errors = {};
  if (v.name.trim() === "") e.name = t("legal.wd.err.name");
  else if (plainError(v.name, "name", t) !== undefined) e.name = plainError(v.name, "name", t);
  if (v.order.trim() === "") e.order = t("legal.wd.err.order");
  else if (plainError(v.order, "order", t) !== undefined) e.order = plainError(v.order, "order", t);
  if (v.scope === "some" && v.which.trim() === "") e.which = t("legal.wd.err.which");
  else if (v.scope === "some" && plainError(v.which, "which", t) !== undefined) e.which = plainError(v.which, "which", t);
  if (!looksLikeEmail(v.email)) e.email = t("legal.wd.err.email");
  return e;
}

/** "Tuesday 18 August 2026 · 7:05": when Adminium received it, on the shop's clock, with its year (a receipt is kept). */
function useReceivedAt(at: string | null): string {
  const { locale } = useI18n();
  const timezone = useShop((s) => s.config.timezone);
  if (at === null) return "";
  const day = shopDay(at, timezone);
  if (day === null) return "";
  return `${dayLong(day, locale)} ${day.slice(0, 4)} · ${shopTime(at, timezone, locale)}`;
}

/** What was declared, as typed: the rows step 2 and the done page repeat. */
function Declared({ v, extra = [] }: { v: Typed; extra?: { key: string; label: string; value: string; mono?: boolean }[] }) {
  const { t } = useI18n();
  const rows = [
    ...extra,
    { key: "name", label: t("legal.wd.k.name"), value: v.name.trim() },
    { key: "order", label: t("legal.wd.k.order"), value: v.order.trim(), mono: true },
    { key: "scope", label: t("legal.wd.k.cancelling"), value: v.scope === "some" ? t("legal.wd.someOf", { which: oneLine(v.which) }) : t("legal.wd.all") },
    { key: "email", label: t("legal.wd.k.receipt"), value: v.email.trim() },
  ];
  return (
    <dl className="nl-legal-facts">
      {rows.map((r) => (
        <div key={r.key} className="nl-legal-fact">
          <dt>{r.label}</dt>
          <dd dir="auto" className={r.mono === true ? "nl-mono" : undefined}>
            {r.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function WithdrawScreen() {
  const { t } = useI18n();
  const customer = useShop((s) => s.customer);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [v, setV] = useState<Typed>({ name: customer?.name ?? "", order: "", scope: "all", which: "", email: customer?.email ?? "" });
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<"tooMany" | "failed" | null>(null);
  const [receipt, setReceipt] = useState<WithdrawalReceipt | null>(null);
  const key = useRef<string | null>(null);
  const focusNext = useRef<string | null>(null);
  const received = useReceivedAt(receipt?.receivedAt ?? null);

  // Each step starts at its heading, and a wrong field takes the focus.
  useEffect(() => {
    if (focusNext.current === null) return;
    document.getElementById(focusNext.current)?.focus();
    focusNext.current = null;
  });

  /** A change is a new attempt: the next send gets a new retry key. */
  const edit = (field: FieldName | "scope", next: Partial<Typed>) => {
    setV({ ...v, ...next });
    key.current = null;
    if (field !== "scope" && errors[field] !== undefined) setErrors({ ...errors, [field]: undefined });
  };

  const next = () => {
    const found = errorsOf(v, t);
    setErrors(found);
    const first = (["name", "order", "which", "email"] as const).find((k) => found[k] !== undefined);
    if (first !== undefined) {
      focusNext.current = FIELD_ID[first];
      announce(found[first]!);
      return;
    }
    setRefusal(null);
    setStep(2);
    focusNext.current = "wd-h";
  };

  const confirm = async () => {
    const port = useShop.getState().port;
    if (port === null || busy) return;
    key.current ??= newClientKey();
    setBusy(true);
    setRefusal(null);
    try {
      const made = await port.withdraw(
        {
          name: v.name.trim(),
          order_ref: v.order.trim(),
          scope: v.scope,
          ...(v.scope === "some" ? { which: oneLine(v.which) } : {}),
          email: v.email.trim(),
          language: documentLanguage(),
        },
        key.current,
      );
      key.current = null;
      setReceipt(made);
      setStep(3);
      focusNext.current = "wd-h";
      announce(t("legal.wd.done"));
    } catch (error) {
      // The rate limit (429), or the caps per address and per IP (`PUBLIC_LIMIT_REACHED`): both are "too many tries".
      const tooMany = isShopError(error) && (error.refused.status === 429 || error.refused.retryAfter !== null || error.refused.code === "PUBLIC_LIMIT_REACHED");
      // A field Adminium refused (its plain-text rule, a malformed address): back to step 1, said on that field.
      const field = isShopError(error) && !tooMany ? FIELD_OF[error.refused.column ?? ""] : undefined;
      if (field !== undefined) {
        const said = t(field === "email" ? "legal.wd.err.email" : "legal.wd.err.plain");
        setErrors({ [field]: said });
        setStep(1);
        focusNext.current = FIELD_ID[field];
        announce(said);
        return;
      }
      setRefusal(tooMany ? "tooMany" : "failed");
      announce(t(tooMany ? "legal.wd.tooMany" : "pages.failed"));
    } finally {
      setBusy(false);
    }
  };

  if (step === 3 && receipt !== null) {
    return (
      <main id="main" className="nl-page nl-page--narrow nl-legal-wd nl-fade">
        <section className="nl-panel nl-legal-done" role="status" aria-labelledby="wd-h">
          <span className="nl-done nl-done--icon" aria-hidden="true">
            <Check size={26} />
          </span>
          <h1 id="wd-h" className="nl-h1" tabIndex={-1}>
            {t("legal.wd.done")}
          </h1>
          <p className="nl-legal-lead">{rich(t, "legal.wd.doneBody", { when: <Mono>{received}</Mono>, email: <strong dir="auto">{v.email.trim()}</strong> })}</p>
          <Declared
            v={v}
            extra={[
              { key: "reference", label: t("legal.wd.k.reference"), value: receipt.number ?? "", mono: true },
              { key: "received", label: t("legal.wd.k.received"), value: received, mono: true },
            ]}
          />
          <div className="nl-legal-actions" data-noprint="">
            <PrintButton label={t("legal.wd.print")} />
            <ArrowLink to={{ view: "home" }}>{t("pages.back")}</ArrowLink>
          </div>
        </section>
      </main>
    );
  }

  if (step === 2) {
    return (
      <main id="main" className="nl-page nl-page--narrow nl-legal-wd nl-fade">
        <p className="nl-legal-step nl-mono">{t("legal.wd.step2")}</p>
        <h1 id="wd-h" className="nl-h1" tabIndex={-1}>
          {t("legal.wd.check")}
        </h1>
        <p className="nl-legal-lead">{t("legal.wd.checkLead")}</p>
        <section className="nl-panel nl-legal-card" aria-labelledby="wd-h">
          <Declared v={v} />
          {refusal !== null && (
            <div role="alert">
              <FieldError id="wd-err">{t(refusal === "tooMany" ? "legal.wd.tooMany" : "pages.failed")}</FieldError>
            </div>
          )}
          <div className="nl-legal-actions">
            <button type="button" className="nl-btn nl-btn--accent nl-btn--lg nl-legal-go" aria-busy={busy} onClick={() => void confirm()}>
              {busy && <Spinner />}
              {t("legal.wd.confirm")}
            </button>
            <button
              type="button"
              className="nl-btn nl-btn--quiet nl-btn--lg"
              onClick={() => {
                setRefusal(null);
                setStep(1);
                focusNext.current = "wd-h";
              }}
            >
              <ArrowLeft size={15} aria-hidden="true" className="nl-flip" />
              {t("legal.wd.back")}
            </button>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main id="main" className="nl-page nl-page--narrow nl-legal-wd nl-fade">
      <p className="nl-legal-step nl-mono">{t("legal.wd.step1")}</p>
      <h1 id="wd-h" className="nl-h1" tabIndex={-1}>
        {t("legal.wd.title")}
      </h1>
      <p className="nl-legal-lead">{t("legal.wd.lead")}</p>
      <form
        noValidate
        className="nl-panel nl-legal-card"
        aria-labelledby="wd-h"
        onSubmit={(e) => {
          e.preventDefault();
          next();
        }}
      >
        <Field id="wd-name" label={t("legal.wd.name")} autoComplete="name" maxLength={MAX.name} value={v.name} error={errors.name ?? null} onChange={(e) => edit("name", { name: e.target.value })} />
        <Field id="wd-order" label={t("legal.wd.order")} autoComplete="off" spellCheck={false} maxLength={MAX.order} className="nl-field--mono nl-legal-short" value={v.order} error={errors.order ?? null} onChange={(e) => edit("order", { order: e.target.value })} />
        <fieldset className="nl-legal-scope">
          <legend className="nl-label">{t("legal.wd.what")}</legend>
          {(["all", "some"] as const).map((scope) => (
            <label key={scope} className="nl-legal-choice" data-on={v.scope === scope ? "" : undefined}>
              <input type="radio" name="wd-scope" value={scope} checked={v.scope === scope} onChange={() => edit("scope", { scope })} />
              <span>{t(scope === "all" ? "legal.wd.all" : "legal.wd.some")}</span>
            </label>
          ))}
          {v.scope === "some" && (
            <div className="nl-field">
              <label htmlFor="wd-which" className="nl-label">
                {t("legal.wd.which")}
              </label>
              <textarea
                id="wd-which"
                className="nl-textarea"
                dir="auto"
                rows={2}
                maxLength={MAX.which}
                value={v.which}
                aria-invalid={errors.which === undefined ? undefined : true}
                aria-describedby={["wd-which-hint", errors.which === undefined ? null : "wd-which-err"].filter(Boolean).join(" ")}
                onChange={(e) => edit("which", { which: e.target.value })}
              />
              <div id="wd-which-hint" className="nl-hint">
                {t("legal.wd.whichHint")}
              </div>
              {errors.which !== undefined && <FieldError id="wd-which-err">{errors.which}</FieldError>}
            </div>
          )}
        </fieldset>
        <Field id="wd-email" type="email" inputMode="email" label={t("legal.wd.email")} autoComplete="email" maxLength={MAX.email} value={v.email} error={errors.email ?? null} onChange={(e) => edit("email", { email: e.target.value })} />
        <button type="submit" className="nl-btn nl-btn--accent nl-btn--lg nl-legal-go">
          {t("legal.wd.next")}
        </button>
      </form>
    </main>
  );
}
