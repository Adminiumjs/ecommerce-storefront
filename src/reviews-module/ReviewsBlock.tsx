/**
 * A short reviews block: one thing's (a product, a room type, a show) or the app's, its average, the star bars, the
 * newest few, and the way to all of them. Nothing at all until there is a published review behind it: no
 * rating is ever shown without one.
 */
import { useEffect, useState } from "react";

import { averageOf, fmtNumber, ReviewCard, RvLink, StarBars, Stars, tagOf } from "./parts.tsx";
import type { RvReview, RvSource, RvTotals, RvWords } from "./types.ts";

export interface ReviewsBlockProps {
  source: RvSource;
  /** One thing's key, or null for the app's own reviews. */
  about: string | null;
  words: RvWords;
  locale: string;
  /** The app's numbering system where its screens keep one of their own (`latn`: Latin digits in Arabic). */
  numbering?: string;
  /** The one true line on how reviews are checked here (German unfair-competition law, UWG 5b(3)), in the app's words. */
  howChecked: string;
  /** What a review with no name to show says ("A customer"). */
  fallbackName: string;
  /** Who replies: the business's name. */
  business: string;
  /** The full reviews page, with this thing chosen where it has one. */
  allHref: string;
  go?: ((href: string) => void) | undefined;
  /** The block's anchor (`#reviews`) and the heading's id. */
  id?: string;
  /** How many reviews it lists. */
  newest?: number;
}

export function ReviewsBlock({ source, about, words, locale: page, numbering, howChecked, fallbackName, business, allHref, go, id = "reviews", newest = 3 }: ReviewsBlockProps) {
  const locale = tagOf(page, numbering);
  const [state, setState] = useState<{ totals: RvTotals; list: RvReview[] } | null>(null);
  useEffect(() => {
    let on = true;
    setState(null);
    void (async () => {
      const totals = await source.totals(about);
      if (totals === null || !on) return;
      const page = await source.page({ about, stars: null, limit: newest, offset: 0 });
      if (on) setState({ totals, list: page.list });
    })().catch(() => {
      // A read that fails shows no block: never a rating without the reviews behind it.
    });
    return () => {
      on = false;
    };
  }, [source, about, newest]);

  if (state === null) return null;
  const { totals, list } = state;
  const avg = averageOf(totals);
  return (
    <section id={id} className="rv rv-block" aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} className="rv-h2">
        {words("block.title")}
      </h2>
      <div className="rv-block-grid">
        <div className="rv-sum">
          <p className="rv-avg">
            <span className="rv-avg-n">{fmtNumber(locale, avg, 1)}</span>
            <Stars value={avg} words={words} locale={locale} size="lg" />
          </p>
          <p className="rv-muted">{words("block.count", { n: fmtNumber(locale, totals.count) }, totals.count)}</p>
          <StarBars totals={totals} words={words} locale={locale} />
          <p className="rv-subtle rv-small">{howChecked}</p>
        </div>
        <div className="rv-list">
          {list.map((review) => (
            <ReviewCard key={review.id} review={review} words={words} locale={locale} fallbackName={fallbackName} business={business} />
          ))}
          {totals.count > list.length ? (
            <RvLink href={allHref} go={go} className="rv-all">
              {words("block.seeAll", { n: fmtNumber(locale, totals.count) }, totals.count)}
            </RvLink>
          ) : null}
        </div>
      </div>
    </section>
  );
}
