/**
 * The small pieces every reviews screen draws: stars, the star bars, one review, the pager.
 */
import type { MouseEvent, ReactNode } from "react";

import type { RvReview, RvTotals, RvWords } from "./types.ts";

/**
 * The language tag the module formats with: the page's, with the app's numbering system when it keeps one of its own
 * (`latn`: an app whose screens write Latin digits in Arabic). A tag that names one already keeps it.
 */
export const tagOf = (locale: string, numbering?: string | null): string => {
  if (numbering === undefined || numbering === null || numbering === "" || /-u-(?:.+-)?nu-/.test(locale)) return locale;
  try {
    return new Intl.Locale(locale, { numberingSystem: numbering }).toString();
  } catch {
    return locale;
  }
};

/** A name or an address set apart from the sentence around it (FSI … PDI): in Arabic, "Ava R." keeps its full stop. */
export const isolated = (value: string): string => `\u2068${value}\u2069`;

/** A name kept whole on one line (its spaces made no-break), set apart as {@link isolated}: "Agnes P." never breaks. */
export const wholeName = (value: string): string => isolated(value.replace(/ /g, "\u00A0"));

/** A number in the page's language (Arabic writes its own digits, unless the tag says otherwise). */
export const fmtNumber = (locale: string, n: number, digits = 0): string => {
  try {
    return new Intl.NumberFormat(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);
  } catch {
    return n.toFixed(digits);
  }
};

/** A review's day in the page's language; nothing for none. */
export const fmtDay = (locale: string, at: string | null): string => {
  if (at === null) return "";
  const d = new Date(at);
  if (Number.isNaN(d.getTime())) return "";
  try {
    return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(d);
  } catch {
    return d.toISOString().slice(0, 10);
  }
};

/** The average, to one decimal: what the totals' sum and count come to. */
export const averageOf = (totals: RvTotals): number => (totals.count === 0 ? 0 : totals.sum / totals.count);

/** Five stars, filled to `value` (halves rounded to the nearest whole), with the figure said once for a screen reader. */
export function Stars({ value, words, locale, size = "md" }: { value: number; words: RvWords; locale: string; size?: "sm" | "md" | "lg" }) {
  const whole = Math.round(value);
  return (
    <span className={`rv-stars rv-stars--${size}`} role="img" aria-label={words("stars.label", { n: fmtNumber(locale, value, Number.isInteger(value) ? 0 : 1) })}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} aria-hidden="true" className={n <= whole ? "rv-star rv-star--on" : "rv-star"}>
          ★
        </span>
      ))}
    </span>
  );
}

/** How many reviews gave each star, five first, as a share of all of them; a bar may be picked as a filter. */
export function StarBars({ totals, words, locale, picked, onPick }: { totals: RvTotals; words: RvWords; locale: string; picked?: number | null; onPick?: (stars: number) => void }) {
  return (
    <ul className="rv-bars">
      {totals.bars.map((n, i) => {
        const stars = 5 - i;
        const share = totals.count === 0 ? 0 : Math.round((n / totals.count) * 100);
        const label = words("stars.count", { n: fmtNumber(locale, stars) }, stars);
        const body = (
          <>
            <span className="rv-bar-label">{label}</span>
            <span className="rv-bar" aria-hidden="true">
              <span className="rv-bar-fill" style={{ inlineSize: `${String(share)}%` }} />
            </span>
            <span className="rv-bar-n">{fmtNumber(locale, n)}</span>
          </>
        );
        return (
          <li key={stars}>
            {onPick === undefined ? (
              <span className="rv-bar-row">{body}</span>
            ) : (
              <button type="button" className="rv-bar-row rv-bar-row--pick" aria-pressed={picked === stars} disabled={n === 0} onClick={() => onPick(stars)}>
                {body}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** One published review: its stars, title, words, who and when, what it is about, and the business's reply. */
export function ReviewCard({ review, words, locale, fallbackName, business, about, title = "h3" }: { review: RvReview; words: RvWords; locale: string; fallbackName: string; business: string; about?: string | null; /** The title's level: one under the heading the card sits beneath. */ title?: "h2" | "h3" }) {
  const day = fmtDay(locale, review.at);
  const Title = title;
  return (
    <article className="rv-card">
      <div className="rv-card-head">
        <Stars value={review.stars} words={words} locale={locale} size="sm" />
        {review.title === null ? null : (
          <Title className="rv-card-title" dir="auto">
            {review.title}
          </Title>
        )}
      </div>
      {review.body === null ? null : (
        <p className="rv-card-body" dir="auto">
          {review.body}
        </p>
      )}
      <p className="rv-card-foot">
        <bdi className="rv-card-name">{review.name ?? fallbackName}</bdi>
        {day === "" ? null : <span className="rv-card-day"> · {day}</span>}
        {about === undefined || about === null ? null : (
          <span className="rv-card-about">
            {" · "}
            <bdi>{about}</bdi>
          </span>
        )}
      </p>
      {review.reply === null ? null : (
        <div className="rv-reply">
          <p className="rv-reply-who">{words("card.reply", { business: isolated(business) })}</p>
          <p className="rv-reply-body" dir="auto">
            {review.reply}
          </p>
        </div>
      )}
    </article>
  );
}

/** A link the app's router may take over: plain `href` for a new tab, `go` for a click. */
export function RvLink({ href, go, className, children }: { href: string; go?: ((href: string) => void) | undefined; className?: string; children: ReactNode }) {
  const click = (e: MouseEvent<HTMLAnchorElement>) => {
    if (go === undefined || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    go(href);
  };
  return (
    <a href={href} className={className} onClick={click}>
      {children}
    </a>
  );
}

/**
 * The numbered pages, newest first: a window of them around the current one, and newer/older beside. Past the last
 * numbered page (`deep`, how many pages past it), "Older" and "Newer" go on one page at a time and no number is current.
 */
export function Pager({ page, pages, words, locale, onGo, deep = 0, older = false, onOlder, onNewer }: { page: number; pages: number; words: RvWords; locale: string; onGo: (page: number) => void; deep?: number; older?: boolean; onOlder?: () => void; onNewer?: () => void }) {
  if (pages <= 1 && !older) return null;
  const at = deep > 0 ? pages : page;
  const from = Math.max(1, Math.min(at - 2, pages - 4));
  const to = Math.min(pages, from + 4);
  const shown: number[] = [];
  for (let n = from; n <= to; n += 1) shown.push(n);
  return (
    <nav className="rv-pager" aria-label={words("page.pages")}>
      <button type="button" className="rv-pager-step" disabled={deep === 0 && page <= 1} onClick={() => (deep > 0 ? onNewer?.() : onGo(page - 1))}>
        <span className="rv-arrow rv-arrow--back" aria-hidden="true">
          ‹
        </span>
        {words("page.newer")}
      </button>
      <ol className="rv-pager-list">
        {shown.map((n) => (
          <li key={n}>
            <button type="button" className="rv-pager-n" aria-current={deep === 0 && n === page ? "page" : undefined} aria-label={words("page.pageN", { n: fmtNumber(locale, n) })} onClick={() => onGo(n)}>
              {fmtNumber(locale, n)}
            </button>
          </li>
        ))}
      </ol>
      <button type="button" className="rv-pager-step" disabled={!older && page >= pages} onClick={() => (page >= pages || deep > 0 ? onOlder?.() : onGo(page + 1))}>
        {words("page.older")}
        <span className="rv-arrow rv-arrow--on" aria-hidden="true">
          ›
        </span>
      </button>
    </nav>
  );
}
