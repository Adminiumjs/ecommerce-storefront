/**
 * The shop's side of the reviews module (plan 91): its words, the product block, the full reviews page (`/reviews`)
 * and the review mail's page (`/review#<token>`).
 *
 * The module is the same in every app (`../reviews-module/`); what is the shop's is here: the words (written out key
 * by key, so the word files know where each is shown), which products the page's filter offers, and the shop's
 * switch: `reviews_public` off, no review shows anywhere on the shop, and the review page promises the review stays
 * with the shop. On, the page promises what `reviews_publish` says (read first, or on the site now), and the thanks
 * say what Adminium did with it.
 */
import { useCallback, useEffect, useMemo, useState } from "react";

import { useI18n } from "../i18n/index.tsx";
import type { MessageKey } from "../i18n/messages/index.ts";
import { promiseOf, ReviewForm, reviewLinkFromHash, ReviewsBlock, ReviewsPage, type RvKey, type RvSent, type RvThing, type RvWords } from "../reviews-module/index.ts";
import "../reviews-module/reviews.css";
import { hrefOf, type Place } from "./route.ts";
import { go, useShop } from "./store.ts";
import { isShopError, type ShopPort } from "./port.ts";

/** Each of the module's words, by the shop's key for it. */
export const RV_WORDS: Record<RvKey, MessageKey> = {
  "block.title": "shop.rv.block.title",
  "block.count": "shop.rv.block.count",
  "block.seeAll": "shop.rv.block.seeAll",
  "stars.label": "shop.rv.stars.label",
  "stars.count": "shop.rv.stars.count",
  "page.title": "shop.rv.page.title",
  "page.stars": "shop.rv.page.stars",
  "page.allStars": "shop.rv.page.allStars",
  "page.thing": "shop.rv.page.thing",
  "page.allThings": "shop.rv.page.allThings",
  "page.noMatch": "shop.rv.page.noMatch",
  "page.newer": "shop.rv.page.newer",
  "page.older": "shop.rv.page.older",
  "page.pages": "shop.rv.page.pages",
  "page.pageN": "shop.rv.page.pageN",
  "page.shown": "shop.rv.page.shown",
  "page.takenDown": "shop.rv.page.takenDown",
  "card.reply": "shop.rv.card.reply",
  "form.title": "shop.rv.form.title",
  "form.rating": "shop.rv.form.rating",
  "form.star": "shop.rv.form.star",
  "form.errStars": "shop.rv.form.errStars",
  "form.titleLabel": "shop.rv.form.titleLabel",
  "form.body": "shop.rv.form.body",
  "form.errAddress": "shop.rv.form.errAddress",
  "form.sentAs": "shop.rv.form.sentAs",
  "form.promisePrivate": "shop.rv.form.promisePrivate",
  "form.promiseChecked": "shop.rv.form.promiseChecked",
  "form.promiseNow": "shop.rv.form.promiseNow",
  "form.mayShow": "shop.rv.form.mayShow",
  "form.notTicked": "shop.rv.form.notTicked",
  "form.nameLegend": "shop.rv.form.nameLegend",
  "form.send": "shop.rv.form.send",
  "form.failed": "shop.rv.form.failed",
  "form.takeDown": "shop.rv.form.takeDown",
  "thanks.title": "shop.rv.thanks.title",
  "thanks.published": "shop.rv.thanks.published",
  "thanks.waiting": "shop.rv.thanks.waiting",
  "thanks.elsewhere": "shop.rv.thanks.elsewhere",
  "thanks.back": "shop.rv.thanks.back",
  "already.title": "shop.rv.already.title",
  "expired.title": "shop.rv.expired.title",
  loading: "shop.rv.loading",
};

/**
 * The module's words in the shop's own. (The module sets a customer's name and the shop's address apart from the
 * sentence around them itself: "Priya R." in an Arabic sentence keeps its full stop.)
 */
export function useRvWords(): RvWords {
  const { t } = useI18n();
  return useCallback<RvWords>((key, vars, count) => t(RV_WORDS[key], vars as Record<string, string | number> | undefined, count), [t]);
}

/** A link inside the shop: its router takes the click. */
function useGo(): (href: string) => void {
  return useCallback((href: string) => {
    const url = new URL(href, window.location.href);
    const about = url.searchParams.get("about");
    const place: Place = url.pathname.endsWith("/reviews") ? { view: "reviews", about } : { view: "home" };
    go(place);
  }, []);
}

/** The shop's door: the screens are drawn only once it is there. */
const usePort = (): ShopPort => useShop((s) => s.port)!;

/** The products on sale, by name, for the reviews page's filter: at most this many pages of them. */
const MOST_PRODUCT_PAGES = 10;

/** Whether the shop shows its reviews: its switch, on a row that has it. */
export const useReviewsShown = (): boolean => useShop((s) => s.base?.settings.reviewsPublic ?? true);

/** A product's reviews on its page (`#reviews`): nothing until it has a published one, nothing while reviews are hidden. */
export function ProductReviews({ productId }: { productId: string }) {
  const { t, locale } = useI18n();
  const words = useRvWords();
  const shown = useReviewsShown();
  const business = useShop((s) => s.base?.settings.name ?? "");
  const port = usePort();
  const source = useMemo(() => port.reviewSource(), [port]);
  const goTo = useGo();
  if (!shown) return null;
  return (
    <ReviewsBlock
      source={source}
      about={productId}
      words={words}
      locale={locale}
      howChecked={t("shop.product.reviewsNote")}
      fallbackName={t("shop.product.aCustomer")}
      business={business}
      allHref={hrefOf({ view: "reviews", about: productId })}
      go={goTo}
    />
  );
}

/** `/reviews`: every published review, the products' filter offering what the shop sells now. */
export function ReviewsScreen() {
  const { t, locale } = useI18n();
  const words = useRvWords();
  const shown = useReviewsShown();
  const business = useShop((s) => s.base?.settings.name ?? "");
  const about = useShop((s) => s.place.about ?? null);
  const port = usePort();
  const source = useMemo(() => port.reviewSource(), [port]);
  const [things, setThings] = useState<RvThing[]>([]);
  useEffect(() => {
    let on = true;
    void (async () => {
      const out: RvThing[] = [];
      let cursor: string | null = null;
      for (let i = 0; i < MOST_PRODUCT_PAGES; i += 1) {
        const page = await port.products({ sort: "name", ...(cursor === null ? {} : { cursor }) });
        out.push(...page.products.map((p) => ({ key: String(p.id), name: p.name })));
        cursor = page.next;
        if (cursor === null) break;
      }
      if (on) setThings(out);
    })().catch(() => {
      // No names, no product filter: the reviews still show.
    });
    return () => {
      on = false;
    };
  }, [port]);
  return (
    <main id="main" className="nl-page">
      {shown ? (
        <ReviewsPage source={source} words={words} locale={locale} things={things} howChecked={t("shop.product.reviewsNote")} fallbackName={t("shop.product.aCustomer")} business={business} about={about} />
      ) : null}
    </main>
  );
}

/** `/review#<token>&star=4`: the review mail's link. Nothing is saved until the review is sent (mail scanners follow links). */
export function ReviewLinkScreen() {
  const { t, locale } = useI18n();
  const words = useRvWords();
  const shown = useReviewsShown();
  const settings = useShop((s) => s.base?.settings ?? null);
  const { token, star } = useMemo(() => reviewLinkFromHash(typeof window === "undefined" ? "" : window.location.hash), []);
  const port = usePort();
  const load = useCallback(async () => (token === null ? null : port.readReviewLink(token)), [port, token]);
  const send = useCallback(
    async (review: RvSent) => {
      if (token === null) throw new Error("no link");
      try {
        // What Adminium did with it: the thanks say on the site now, or waiting.
        return await port.sendReviewLink(token, review);
      } catch (error) {
        // The module reads a refusal by its code (an address in the words: `PUBLIC_WRITE_REJECTED`).
        throw isShopError(error) ? Object.assign(new Error(error.message), { code: error.refused.code }) : error;
      }
    },
    [port, token],
  );
  // The page's own width and gutters: the form alone would take the width its words need, edge to edge on a phone.
  return (
    <div className="nl-page nl-rv-link">
      <ReviewForm
        load={load}
        send={send}
        words={words}
        promise={promiseOf(shown, settings?.reviewsPublish)}
        locale={locale}
        fallbackName={t("shop.product.aCustomer")}
        contactEmail={settings?.email ?? null}
        elsewhere={settings?.reviewLink ?? null}
        homeHref={hrefOf({ view: "home" })}
        go={() => go({ view: "home" })}
        chosen={star}
      />
    </div>
  );
}
