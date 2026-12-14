/**
 * "How was it?": the page a review mail's link opens (`/review#<token>`), or a row the person holds. Its views:
 * loading, the form, thanks, already reviewed, a link that no longer works.
 *
 * As Bookings' page: the stars are a radio group whose arrow keys follow the page's direction, a star
 * pressed in the mail opens the form with it chosen (nothing is saved until it is sent: mail scanners follow
 * links), and everyone who sends a review, whatever the stars, gets the same "review us elsewhere" button. This
 * page adds an optional title, 2,000 characters of words, and the promise of what happens to it, from the settings
 * at the moment it is shown; the thanks then say what the engine did with it: on the site now, or waiting to be
 * checked (never why).
 *
 * Where a person must say so themselves before their review may be shown (a patient, `consent`), the page adds an
 * unticked "You may show my review" box and, once it is ticked, the name it shows with: the app's word ("A patient")
 * unless they pick their own.
 */
import { useEffect, useId, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";

import { fmtNumber, isolated, RvLink, tagOf, wholeName } from "./parts.tsx";
import type { RvOpen, RvPromise, RvSent, RvTaken, RvWords } from "./types.ts";

/** A review's words and title at most (the engine's `review` word). */
export const RV_BODY_MOST = 2000;
export const RV_TITLE_MOST = 80;

type View = "loading" | "form" | "thanks" | "already" | "expired";

/** A person's own say on whether their review may be shown: the business named in the box. */
export interface RvConsent {
  business: string;
}

export interface ReviewFormProps {
  /** What the link (or the row) says: null, or a throw, for one that no longer works. */
  load: () => Promise<RvOpen | null>;
  /**
   * Sends it, and answers what the engine said of it (`takenOf` reads its reply); nothing, and the thanks say
   * nothing of where it went. A throw carrying `code: "PUBLIC_WRITE_REJECTED"` is a web or e-mail address in the words.
   */
  send: (review: RvSent) => Promise<RvTaken | void>;
  words: RvWords;
  /** From the settings at the moment the page shows (`promiseOf`). */
  promise: RvPromise;
  /** The page's language, for the figures; with the app's numbering system where it keeps one (`latn`). */
  locale?: string;
  numbering?: string;
  /** Only where a person must say so themselves before it may be shown: the box and the name choice. */
  consent?: RvConsent;
  fallbackName: string;
  /** Where to write to have it taken down later; none, no line. */
  contactEmail: string | null;
  /** The business's page on a review site, offered to everyone after sending; none, no button. */
  elsewhere: string | null;
  /** Back to the app's front page. */
  homeHref: string;
  go?: ((href: string) => void) | undefined;
  /** A star chosen in the mail (1–5), or 0. */
  chosen?: number;
  /** Told when the "review us elsewhere" button is pressed. */
  onElsewhere?: () => void;
  /** The page's `<main>` id: what the app's own skip link points at (default `main`). */
  mainId?: string;
}

const isAddress = (error: unknown): boolean => (error as { code?: unknown } | null)?.code === "PUBLIC_WRITE_REJECTED";

function Form({ open, words, promise, fallbackName, contactEmail, chosen, locale, consent, onSend }: { open: RvOpen; words: RvWords; promise: RvPromise; fallbackName: string; contactEmail: string | null; chosen: number; locale: string; consent: RvConsent | undefined; onSend: (r: RvSent) => Promise<void> }) {
  const [stars, setStars] = useState(chosen);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [err, setErr] = useState<"stars" | "address" | "failed" | null>(null);
  const [busy, setBusy] = useState(false);
  const [mayShow, setMayShow] = useState(false);
  const [ownName, setOwnName] = useState(false);
  const id = useId();
  const hasName = open.shownName.trim() !== "";
  // With a person's own say, the name is theirs to pick, the app's word by default; else the one the engine shows.
  const shownAs = consent === undefined ? (hasName ? open.shownName : fallbackName) : mayShow && ownName && hasName ? open.shownName : fallbackName;
  // Not ticked: it stays with the team, whatever the settings say.
  const kept: RvPromise = consent !== undefined && !mayShow ? "private" : promise;
  // The name a promise names stays on one line: wrapped in its middle ("Agnes / P."), it reads as two.
  const said = { name: wholeName(shownAs) };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (stars === 0) {
      setErr("stars");
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const sent: RvSent = { stars, title: title.trim() === "" ? null : title.trim(), body: body.trim() === "" ? null : body.trim() };
      await onSend(consent === undefined ? sent : { ...sent, mayShow, showName: mayShow && ownName && hasName });
    } catch (error) {
      setErr(isAddress(error) ? "address" : "failed");
    } finally {
      setBusy(false);
    }
  };

  const keys = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (step === 0) return;
    e.preventDefault();
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl" && (e.key === "ArrowRight" || e.key === "ArrowLeft");
    const next = Math.min(5, Math.max(1, (stars || (step > 0 ? 0 : 6)) + (rtl ? -step : step)));
    setStars(next);
    setErr(null);
    e.currentTarget.querySelector<HTMLElement>(`[data-star="${String(next)}"]`)?.focus();
  };

  const what = open.detail === null || open.detail === "" ? open.about : `${open.about} · ${open.detail}`;
  return (
    <form noValidate onSubmit={(e) => void submit(e)} className="rv-form">
      <div>
        <h1 className="rv-h1">{words("form.title")}</h1>
        {what === "" ? null : (
          <p className="rv-muted rv-what">
            <bdi>{what}</bdi>
          </p>
        )}
      </div>
      <fieldset className="rv-fieldset">
        <legend className="rv-label">{words("form.rating")}</legend>
        <div role="radiogroup" aria-label={words("form.rating")} aria-describedby={err === "stars" ? "rv-err-stars" : undefined} className="rv-rate" onKeyDown={keys}>
          {[1, 2, 3, 4, 5].map((v) => (
            <button
              key={v}
              type="button"
              role="radio"
              data-star={v}
              aria-checked={v === stars}
              aria-label={words("form.star", { n: fmtNumber(locale, v) }, v)}
              tabIndex={v === stars || (stars === 0 && v === 1) ? 0 : -1}
              className={v <= stars ? "rv-rate-star rv-rate-star--on" : "rv-rate-star"}
              onClick={() => {
                setStars(v);
                setErr(null);
              }}
            >
              ★
            </button>
          ))}
        </div>
        {err === "stars" ? (
          <p id="rv-err-stars" className="rv-err">
            {words("form.errStars")}
          </p>
        ) : null}
      </fieldset>
      <div className="rv-field">
        <label htmlFor="rv-title" className="rv-label">
          {words("form.titleLabel")}
        </label>
        <input id="rv-title" className="rv-input" dir="auto" maxLength={RV_TITLE_MOST} value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div className="rv-field">
        <label htmlFor="rv-body" className="rv-label">
          {words("form.body")}
        </label>
        <textarea id="rv-body" className="rv-input rv-textarea" dir="auto" rows={5} maxLength={RV_BODY_MOST} value={body} aria-describedby={err === "address" ? "rv-err-address" : undefined} onChange={(e) => setBody(e.target.value)} />
        {err === "address" ? (
          <p id="rv-err-address" className="rv-err">
            {words("form.errAddress")}
          </p>
        ) : null}
      </div>
      {consent === undefined ? null : (
        <div className="rv-field">
          <label className="rv-choice">
            <input type="checkbox" checked={mayShow} aria-describedby={`${id}-not`} onChange={(e) => setMayShow(e.target.checked)} />
            <span>{words("form.mayShow", { business: isolated(consent.business) })}</span>
          </label>
          <p id={`${id}-not`} className="rv-subtle rv-small">
            {words("form.notTicked")}
          </p>
          {mayShow && hasName ? (
            <fieldset className="rv-names">
              <legend className="rv-label">{words("form.nameLegend")}</legend>
              <label className="rv-choice">
                <input type="radio" name={`${id}-name`} checked={!ownName} onChange={() => setOwnName(false)} />
                <bdi>{fallbackName}</bdi>
              </label>
              <label className="rv-choice">
                <input type="radio" name={`${id}-name`} checked={ownName} onChange={() => setOwnName(true)} />
                <bdi>{open.shownName}</bdi>
              </label>
            </fieldset>
          ) : null}
        </div>
      )}
      {/* A private review names who it is from once; one that may go up names it in its promise, never twice. */}
      {kept === "private" ? (
        <p className="rv-muted rv-small">
          {words("form.sentAs")} <bdi className="rv-strong">{shownAs}</bdi>
        </p>
      ) : null}
      <p className="rv-muted rv-small">{kept === "private" ? words("form.promisePrivate") : kept === "checked" ? words("form.promiseChecked", said) : words("form.promiseNow", said)}</p>
      {err === "failed" ? (
        <p role="alert" className="rv-err rv-err--box">
          {words("form.failed")}
        </p>
      ) : null}
      <button type="submit" className="rv-btn rv-btn--primary" disabled={busy}>
        {words("form.send")}
      </button>
      {contactEmail === null || contactEmail === "" ? null : <p className="rv-subtle rv-small">{words("form.takeDown", { email: isolated(contactEmail) })}</p>}
    </form>
  );
}

function Status({ title, homeHref, go, words, children }: { title: string; homeHref: string; go?: ((href: string) => void) | undefined; words: RvWords; children?: ReactNode }) {
  return (
    <div role="status" className="rv-status">
      <h1 className="rv-h1">{title}</h1>
      {children}
      <RvLink href={homeHref} go={go} className="rv-btn">
        {words("thanks.back")}
      </RvLink>
    </div>
  );
}

export function ReviewForm({ load, send, words, promise, locale = "en-US", numbering, consent, fallbackName, contactEmail, elsewhere, homeHref, go, chosen = 0, onElsewhere, mainId = "main" }: ReviewFormProps) {
  const [view, setView] = useState<View>("loading");
  const [open, setOpen] = useState<RvOpen | null>(null);
  const [went, setWent] = useState<RvTaken["state"]>(null);
  const [stays, setStays] = useState(false);
  useEffect(() => {
    let on = true;
    load()
      .then((state) => {
        if (!on) return;
        if (state === null) return setView("expired");
        setOpen(state);
        setView(state.reviewedAt !== null ? "already" : state.open ? "form" : "expired");
      })
      .catch(() => on && setView("expired"));
    return () => {
      on = false;
    };
  }, [load]);

  return (
    <main id={mainId} className="rv rv-review">
      {view === "loading" ? (
        <p role="status" className="rv-muted">
          {words("loading")}
        </p>
      ) : null}
      {view === "form" && open !== null ? (
        <Form
          open={open}
          words={words}
          promise={promise}
          fallbackName={fallbackName}
          contactEmail={contactEmail}
          chosen={Math.min(5, Math.max(0, Math.round(chosen)))}
          locale={tagOf(locale, numbering)}
          consent={consent}
          onSend={async (review) => {
            const taken = await send(review);
            setWent(taken === undefined ? null : taken.state);
            // Kept with the team (the site shows none, or no tick): it waits, but is never going up.
            setStays(promise === "private" || (consent !== undefined && review.mayShow !== true));
            setView("thanks");
          }}
        />
      ) : null}
      {view === "thanks" ? (
        <Status title={words("thanks.title")} homeHref={homeHref} go={go} words={words}>
          {went === "published" ? <p className="rv-muted">{words("thanks.published")}</p> : null}
          {went === "waiting" && !stays ? <p className="rv-muted">{words("thanks.waiting")}</p> : null}
          {elsewhere === null || elsewhere === "" ? null : (
            <a className="rv-btn rv-btn--primary" href={elsewhere} target="_blank" rel="noopener noreferrer" onClick={onElsewhere}>
              {words("thanks.elsewhere")}
            </a>
          )}
        </Status>
      ) : null}
      {view === "already" ? <Status title={words("already.title")} homeHref={homeHref} go={go} words={words} /> : null}
      {view === "expired" ? <Status title={words("expired.title")} homeHref={homeHref} go={go} words={words} /> : null}
    </main>
  );
}

/** The review mail's link: its token and a chosen star, from the fragment (`#<token>&star=4`), never the path. */
export function reviewLinkFromHash(hash: string): { token: string | null; star: number } {
  const [token = ""] = hash.replace(/^#/, "").split("&");
  const found = /(?:^#?|&)star=([1-5])(?:&|$)/.exec(hash);
  return { token: /^[A-Za-z0-9_.-]{40,1600}$/.test(token) ? token : null, star: found === null ? 0 : Number(found[1]) };
}
