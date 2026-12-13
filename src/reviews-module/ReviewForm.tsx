/**
 * "How was it?": the page a review mail's link opens (`/review#<token>`), or a row the person holds. Its views:
 * loading, the form, thanks, already reviewed, a link that no longer works.
 *
 * From Bookings' page (G10): the stars are a radio group whose arrow keys follow the page's direction, a star
 * pressed in the mail opens the form with it chosen (nothing is saved until it is sent: mail scanners follow
 * links), and everyone who sends a review, whatever the stars, gets the same "review us elsewhere" button. Plan 91
 * adds an optional title, 2,000 characters of words, and the promise of what happens to it, from the settings.
 */
import { useEffect, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";

import { RvLink } from "./parts.tsx";
import type { RvOpen, RvPromise, RvSent, RvWords } from "./types.ts";

/** A review's words and title at most (the engine's `review` word). */
export const RV_BODY_MOST = 2000;
export const RV_TITLE_MOST = 80;

type View = "loading" | "form" | "thanks" | "already" | "expired";

export interface ReviewFormProps {
  /** What the link (or the row) says: null, or a throw, for one that no longer works. */
  load: () => Promise<RvOpen | null>;
  /** Sends it. A throw carrying `code: "PUBLIC_WRITE_REJECTED"` is a web or e-mail address in the words. */
  send: (review: RvSent) => Promise<void>;
  words: RvWords;
  promise: RvPromise;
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

function Form({ open, words, promise, fallbackName, contactEmail, chosen, onSend }: { open: RvOpen; words: RvWords; promise: RvPromise; fallbackName: string; contactEmail: string | null; chosen: number; onSend: (r: RvSent) => Promise<void> }) {
  const [stars, setStars] = useState(chosen);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [err, setErr] = useState<"stars" | "address" | "failed" | null>(null);
  const [busy, setBusy] = useState(false);
  const shownAs = open.shownName.trim() === "" ? fallbackName : open.shownName;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (stars === 0) {
      setErr("stars");
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      await onSend({ stars, title: title.trim() === "" ? null : title.trim(), body: body.trim() === "" ? null : body.trim() });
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
              aria-label={words("form.star", { n: v }, v)}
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
      <p className="rv-muted rv-small">
        {words("form.shownAs")} <bdi className="rv-strong">{shownAs}</bdi>
      </p>
      <p className="rv-muted rv-small">{promise === "private" ? words("form.promisePrivate") : words("form.promiseChecked", { name: shownAs })}</p>
      {err === "failed" ? (
        <p role="alert" className="rv-err rv-err--box">
          {words("form.failed")}
        </p>
      ) : null}
      <button type="submit" className="rv-btn rv-btn--primary" disabled={busy}>
        {words("form.send")}
      </button>
      {contactEmail === null || contactEmail === "" ? null : <p className="rv-subtle rv-small">{words("form.takeDown", { email: contactEmail })}</p>}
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

export function ReviewForm({ load, send, words, promise, fallbackName, contactEmail, elsewhere, homeHref, go, chosen = 0, onElsewhere, mainId = "main" }: ReviewFormProps) {
  const [view, setView] = useState<View>("loading");
  const [open, setOpen] = useState<RvOpen | null>(null);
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
          onSend={async (review) => {
            await send(review);
            setView("thanks");
          }}
        />
      ) : null}
      {view === "thanks" ? (
        <Status title={words("thanks.title")} homeHref={homeHref} go={go} words={words}>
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
