/**
 * The full reviews page: the app's average and star bars, then every published review, newest first, ten a
 * page, filtered by stars and by thing. Page numbers come from the totals, which are exact for every filter.
 *
 * When it shows: only once the app has a published review (until then the module draws nothing, and the app
 * links to no page). The filters show from ten reviews in the app; the thing filter only when two or more things
 * have reviews. A star choice with no review is disabled. The newest 1,000 are paged (the server's offset cap).
 */
import { useEffect, useMemo, useState } from "react";

import { averageOf, fmtNumber, Pager, ReviewCard, StarBars, Stars, tagOf } from "./parts.tsx";
import type { RvReview, RvSource, RvThing, RvTotals, RvWords } from "./types.ts";

/** Reviews a page, and the most pages the server's offset reaches. */
export const RV_PAGE_SIZE = 10;
export const RV_MOST_PAGES = 100;
/** The filters show from this many reviews in the app. */
export const RV_FILTERS_FROM = 10;

export interface ReviewsPageProps {
  source: RvSource;
  words: RvWords;
  locale: string;
  /** The app's numbering system where its screens keep one of their own (`latn`: Latin digits in Arabic). */
  numbering?: string;
  /** The app's things by key (its catalogue's names). A thing no longer there is left out of the filter. */
  things: readonly RvThing[];
  howChecked: string;
  fallbackName: string;
  business: string;
  /** A thing chosen from the start (a product's "See all"). */
  about?: string | null;
  /** The heading's level: the page's own title, or under the app's. */
  heading?: "h1" | "h2";
}

export function ReviewsPage({ source, words, locale: tag, numbering, things, howChecked, fallbackName, business, about: first = null, heading = "h1" }: ReviewsPageProps) {
  const locale = tagOf(tag, numbering);
  const [app, setApp] = useState<RvTotals | null | undefined>(undefined);
  const [byThing, setByThing] = useState<Map<string, RvTotals>>(new Map());
  const [about, setAbout] = useState<string | null>(first);
  const [stars, setStars] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  // Past the numbered pages: how each page after page 100 was read (the engine's cursor), oldest last.
  const [deep, setDeep] = useState<{ after: string; skip: number }[]>([]);
  const [list, setList] = useState<RvReview[] | null>(null);
  const [next, setNext] = useState<string | null>(null);

  useEffect(() => {
    let on = true;
    void Promise.all([source.totals(null), source.things()])
      .then(([totals, map]) => {
        if (!on) return;
        setApp(totals);
        setByThing(map);
      })
      .catch(() => on && setApp(null));
    return () => {
      on = false;
    };
  }, [source]);

  // The things a filter may offer: the catalogue's, with a review each.
  const offered = useMemo(() => things.filter((thing) => byThing.has(thing.key)), [things, byThing]);
  const names = useMemo(() => new Map(things.map((thing) => [thing.key, thing.name])), [things]);
  const scope = about === null ? (app ?? null) : (byThing.get(about) ?? null);
  const matching = scope === null ? 0 : stars === null ? scope.count : (scope.bars[5 - stars] ?? 0);
  const pages = Math.min(RV_MOST_PAGES, Math.ceil(matching / RV_PAGE_SIZE));

  useEffect(() => {
    if (app === undefined || app === null) return;
    let on = true;
    setList(null);
    const at = deep.at(-1);
    source
      .page({ about, stars, limit: RV_PAGE_SIZE, offset: at === undefined ? (page - 1) * RV_PAGE_SIZE : at.skip, after: at === undefined ? null : at.after })
      .then((p) => {
        if (!on) return;
        setList(p.list);
        setNext(p.next);
      })
      .catch(() => on && setList([]));
    return () => {
      on = false;
    };
  }, [source, app, about, stars, page, deep]);

  if (app === undefined || app === null) return null;
  const Heading = heading;
  const avg = averageOf(app);
  const filters = app.count >= RV_FILTERS_FROM;
  const reset = () => {
    setPage(1);
    setDeep([]);
  };
  // More reviews than the numbered pages reach: from the last one, older pages go on one at a time.
  const beyond = matching > RV_MOST_PAGES * RV_PAGE_SIZE;
  const full = (list ?? []).length === RV_PAGE_SIZE;
  const older = beyond && full && (deep.length > 0 ? next !== null : page === RV_MOST_PAGES);
  return (
    <section className="rv rv-page" aria-labelledby="rv-page-h">
      <Heading id="rv-page-h" className="rv-h1">
        {words("page.title")}
      </Heading>
      <div className="rv-page-grid">
        <div className="rv-sum">
          <p className="rv-avg">
            <span className="rv-avg-n">{fmtNumber(locale, avg, 1)}</span>
            <Stars value={avg} words={words} locale={locale} size="lg" />
          </p>
          <p className="rv-muted">{words("block.count", { n: fmtNumber(locale, app.count) }, app.count)}</p>
          <StarBars totals={app} words={words} locale={locale} />
          <p className="rv-subtle rv-small">{howChecked}</p>
          <p className="rv-subtle rv-small">{words("page.takenDown")}</p>
        </div>
        <div className="rv-list">
          {filters ? (
            <div className="rv-filters">
              <label className="rv-field">
                <span className="rv-label">{words("page.stars")}</span>
                <select
                  className="rv-select"
                  value={stars === null ? "" : String(stars)}
                  onChange={(e) => {
                    setStars(e.target.value === "" ? null : Number(e.target.value));
                    reset();
                  }}
                >
                  <option value="">{words("page.allStars")}</option>
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={String(n)} disabled={(scope?.bars[5 - n] ?? 0) === 0}>
                      {words("stars.count", { n: fmtNumber(locale, n) }, n)}
                    </option>
                  ))}
                </select>
              </label>
              {offered.length >= 2 ? (
                <label className="rv-field">
                  <span className="rv-label">{words("page.thing")}</span>
                  <select
                    className="rv-select"
                    value={about ?? ""}
                    onChange={(e) => {
                      setAbout(e.target.value === "" ? null : e.target.value);
                      setStars(null);
                      reset();
                    }}
                  >
                    <option value="">{words("page.allThings")}</option>
                    {offered.map((thing) => (
                      <option key={thing.key} value={thing.key}>
                        {thing.name}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
            </div>
          ) : null}
          {/* One thing chosen (a product's "See all") with no filter on screen to undo it: the way back to all of them. */}
          {about !== null && !(filters && offered.length >= 2) ? (
            <button
              type="button"
              className="rv-clear"
              onClick={() => {
                setAbout(null);
                setStars(null);
                reset();
              }}
            >
              {words("page.allThings")}
            </button>
          ) : null}
          {/* The count under the average says how many there are; this one says only what a filter leaves. */}
          <p className="rv-muted rv-small" role="status">
            {matching === 0 ? words("page.noMatch") : stars === null && about === null ? "" : words("page.shown", { n: fmtNumber(locale, matching) }, matching)}
          </p>
          {list === null ? <div className="rv-skel" /> : null}
          {(list ?? []).map((review) => (
            <ReviewCard
              key={review.id}
              review={review}
              words={words}
              locale={locale}
              fallbackName={fallbackName}
              business={business}
              title={heading === "h1" ? "h2" : "h3"}
              about={about === null && offered.length >= 2 && review.about !== null ? (names.get(review.about) ?? null) : null}
            />
          ))}
          <Pager
            page={page}
            pages={pages}
            words={words}
            locale={locale}
            deep={deep.length}
            older={older}
            onGo={(n) => {
              setDeep([]);
              setPage(Math.min(Math.max(1, n), pages));
            }}
            onOlder={() => {
              // From page 100, read on from the newest past the numbered pages; after that, from the page's own cursor.
              if (deep.length === 0) setDeep([{ after: "", skip: RV_MOST_PAGES * RV_PAGE_SIZE }]);
              else if (next !== null) setDeep([...deep, { after: next, skip: 0 }]);
            }}
            onNewer={() => setDeep(deep.slice(0, -1))}
          />
        </div>
      </div>
    </section>
  );
}
