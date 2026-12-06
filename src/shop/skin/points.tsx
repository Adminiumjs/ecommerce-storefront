/**
 * THE SLOT POINTS: the shop's state, turned into each slot's props.
 *
 * This is the one place that reads the store for a slot. A slot is given
 * plain values (words, figures already formatted, route ids, pictures as
 * `{ url, alt }`) and never a product row, a setting row or the store, so
 * what a skin can show is exactly what is built here.
 */
import { richOf as kitRichOf } from "@adminiumjs/skin-kit";
import { type ReactNode } from "react";

import { useI18n, type TFunction } from "../../i18n/index.tsx";
import { count, isZero, money } from "../format.ts";
import { stockWords } from "../parts.tsx";
import type { Category, Product, ShopSettings, Variant } from "../port.ts";
import { homeOfferOf, isNew, NONE, useShop, type ShopState } from "../store.ts";
import { useOwnerPages } from "./kit.tsx";
import { CardTints } from "./northline.tsx";
import { usePriceNote } from "./price-note.ts";
import type { BenefitItem, CardItem, CategoryItem, FreeFrom, Image, Link, Rich, RouteId, TextSection } from "./props.ts";
import { categoryRoute, productRoute } from "./routes.ts";
import { Slot } from "./slot.tsx";
import { useLook } from "../Preferences.tsx";
import { useOwnerLook } from "../owner-look.ts";
import type { HomeSection } from "../theme.ts";

// ── building props ──────────────────────────────────────────────────────────

/** The shop's text as rich text: a paragraph for each run of lines between blank lines, its line breaks kept. */
/** Empty lists that keep their identity, so a slot's props do not change on every draw. */
const NO_SECTIONS: TextSection[] = [];

export function richOf(text: string | null): Rich {
  return kitRichOf(text, { lines: "keep" });
}

/** The shop's logo as a picture, named by the shop. */
function logoOf(settings: ShopSettings | null): Image {
  return settings?.logoUrl ? { url: settings.logoUrl, alt: settings.name } : null;
}

interface CardSource {
  currency: string | null;
  locale: string;
  t: TFunction;
  categories: readonly Category[];
  stock: ShopState["cardStock"];
  pictures: ShopState["cardPicture"];
  /** What a price holds (contract 1.4), the same on every card of the shop. */
  priceNote: string | null;
}

/** One product as a card shows it. `fresh` false keeps the "New" tag off (the Featured row's). */
export function cardItem(product: Product, from: CardSource, fresh = true): CardItem {
  const picture = from.pictures[String(product.id)] ?? null;
  const said = stockWords(from.stock[String(product.id)], from.t, from.locale);
  return {
    name: product.name,
    to: productRoute(product.slug),
    category: product.categoryName,
    price: money(product.price, from.currency, from.locale),
    isNew: fresh && isNew(product),
    picture: picture === null ? null : { url: picture.url, alt: picture.alt ?? product.name },
    icon: from.categories.find((c) => String(c.id) === String(product.categoryId))?.icon ?? "package",
    stock: said?.tone ?? null,
    stockLabel: said?.label ?? null,
    variants: product.variantsCount > 0 ? count(product.variantsCount, from.locale) : null,
    priceNote: from.priceNote,
  };
}

/** What `cardItem` reads, from the store, for a list of cards. */
function useCardSource(): CardSource {
  const { t, locale } = useI18n();
  return {
    t,
    locale,
    currency: useShop((s) => s.config.currency),
    categories: useShop((s) => s.base?.categories ?? NONE),
    stock: useShop((s) => s.cardStock),
    pictures: useShop((s) => s.cardPicture),
    priceNote: usePriceNote(),
  };
}

/** The home zone's "free shipping from" amount, as money in the shopper's language; null when its offer has none (or it is zero). */
function useFreeFrom(): FreeFrom {
  const { locale } = useI18n();
  const currency = useShop((s) => s.config.currency);
  const from = useShop((s) => homeOfferOf(s.base)?.offer.freeFrom ?? null);
  return from === null || isZero(from) ? null : money(from, currency, locale);
}

/** Northline's own stand-in tints for these products, by their cards' route ids. */
function useTints(products: readonly Product[]): ReadonlyMap<string, string | null> {
  const tints = useShop((s) => s.cardTint);
  return new Map(products.map((p) => [productRoute(p.slug), tints[String(p.id)] ?? null]));
}

/** Cards drawn under this point get Northline's tints for these products. */
function Tinted({ products, children }: { products: readonly Product[]; children: ReactNode }) {
  return <CardTints.Provider value={useTints(products)}>{children}</CardTints.Provider>;
}

// ── the points ──────────────────────────────────────────────────────────────

/** The header; `freeFrom` (contract 1.1) lets a skin draw its own top line from the shop's shipping offer, on every page. */
export function HeaderSlot() {
  const settings = useShop((s) => s.base?.settings ?? null);
  const freeFrom = useFreeFrom();
  const theme = useLook();
  // The owner's live pages (contract 1.4), as the footer has them.
  const pages = useOwnerPages();
  // The line under the name (contract 1.4), the owner's own from the Skin pane; none by default.
  const { tagline } = useOwnerLook();
  return <Slot id="header" props={{ brand: { name: settings?.name ?? "", logo: logoOf(settings), tagline }, freeFrom, theme, pages }} />;
}

/**
 * The owner's line above the header (N6): drawn only while it is on and has words; off by default. Its link's words
 * are the owner's (the Skin pane), else the shop's own "More". The line sits in a landmark of its own, named, so it is
 * never content outside every landmark, whatever draws it (the slot's drawing stays a plain block).
 */
export function AnnouncementSlot() {
  const { t } = useI18n();
  const a = useOwnerLook().announcement;
  const freeFrom = useFreeFrom();
  if (a === null) return null;
  return (
    <aside className="nl-announce-region" aria-label={t("theme.announcement")}>
      <Slot id="announcement" props={{ text: a.text, link: a.link === null ? null : { label: a.link.label ?? t("shop.announcement.more"), to: a.link.to }, freeFrom }} />
    </aside>
  );
}

/** A product's card on a list, through the `product.card` slot. */
export function ProductCard({ product, showNew = true }: { product: Product; showNew?: boolean }) {
  const item = cardItem(product, useCardSource(), showNew);
  return (
    <Tinted products={[product]}>
      <Slot id="product.card" props={{ item }} />
    </Tinted>
  );
}

/** The owner's promises from Settings, each with its icon by position. */
function usePromises(): BenefitItem[] {
  const promises = useShop((s) => s.base?.settings.promises ?? NONE);
  return promises.map((label, i) => ({ label, icon: BENEFITS[i] ?? "package-check" }));
}

/**
 * A product's top (contract 1.1): its words and the chosen variant's price
 * and SKU. The pictures, choices, stock words and rating link are the shop's
 * hosts, placed by the slot.
 */
export function ProductInfoSlot({ product, variant, category }: { product: Product; variant: Variant | null; category: Category | null }) {
  const { locale } = useI18n();
  const currency = useShop((s) => s.config.currency);
  const promises = usePromises();
  const priceNote = usePriceNote();
  return (
    <Slot
      id="product.info"
      props={{
        name: product.name,
        category: category === null ? null : { label: category.name, to: categoryRoute(category.slug) },
        price: money(variant?.price ?? product.price, currency, locale),
        sku: variant?.sku ?? null,
        blurb: product.blurb,
        promises,
        priceNote,
      }}
    />
  );
}

/** A product's details, specs and shipping promises (contract 1.1). */
export function ProductDetailsSlot({ product, sku = null }: { product: Product; sku?: string | null }) {
  const promises = usePromises();
  return <Slot id="product.details" props={{ text: richOf(product.description ?? product.blurb), specs: product.specs.map(([label, value]) => ({ label, value })), promises, more: "help-shipping", sku }} />;
}

/** "Goes well with" (contract 1.1): its cards, as every list gives them. */
export function ProductRelatedSlot({ products }: { products: readonly Product[] }) {
  const source = useCardSource();
  if (products.length === 0) return null;
  return (
    <Tinted products={products}>
      <Slot id="product.related" props={{ items: products.map((p) => cardItem(p, source, false)) }} />
    </Tinted>
  );
}

/**
 * The home page's sections, in the owner's order (the Skin pane; the shop's own order by default): the hero, New
 * this season, Featured, the categories, a story, the promises. A hidden hero leaves the page its one heading, the
 * shop's name, read but not shown. The hero and story pictures are the owner's (the theme layer's).
 */
export function HomeSlots() {
  const { t, locale } = useI18n();
  const home = useShop((s) => s.home);
  const categories = useShop((s) => s.base?.categories ?? NONE);
  const settings = useShop((s) => s.base?.settings ?? null);
  const look = useOwnerLook();
  const source = useCardSource();
  const all: Link = { label: t("shop.nav.all"), to: "shop" };
  const cats: CategoryItem[] = categories.map((c) => ({ name: c.name, to: categoryRoute(c.slug), icon: c.icon ?? "package", count: count(c.count, locale), countLabel: t("shop.home.products", { n: count(c.count, locale) }, c.count), picture: c.pictureUrl === null ? null : { url: c.pictureUrl, alt: c.name } }));
  const benefits = usePromises();
  const drawn: Record<HomeSection, ReactNode> = {
    // The shop's own words from Settings; with none, its name alone. Never another shop's heading.
    hero: <Slot key="hero" id="home.hero" props={{ title: settings?.homeTitle ?? settings?.name ?? "", sub: settings?.homeSub ?? null, logo: logoOf(settings), picture: look.heroPicture, cta: all, figure: home.fresh.length > 0 ? count(home.fresh.length, locale) : null }} />,
    new:
      home.fresh.length > 0 ? (
        <Tinted key="new" products={home.fresh}>
          <Slot id="home.new" props={{ items: home.fresh.map((p) => cardItem(p, source)), seeAll: "new" }} />
        </Tinted>
      ) : null,
    featured:
      home.state === "busy" && home.featured.length === 0 ? (
        <FeaturedLoading key="featured" />
      ) : (
        <Tinted key="featured" products={home.featured}>
          <Slot id="home.featured" props={{ items: home.featured.map((p) => cardItem(p, source, false)), seeAll: "shop" }} />
        </Tinted>
      ),
    categories: <Slot key="categories" id="home.categories" props={{ items: cats }} />,
    story: <Slot key="story" id="home.story" props={{ text: richOf(settings?.about ?? null), more: "about", picture: look.storyPicture }} />,
    benefits: <Slot key="benefits" id="home.benefits" props={{ items: benefits }} />,
  };
  return (
    <>
      {look.sections.includes("hero") ? null : (
        <h1 key="name" className="nl-sr">
          {settings?.name ?? ""}
        </h1>
      )}
      {look.sections.map((section) => drawn[section])}
    </>
  );
}

/** The promises' icons by position: the first is about shipping, the second packing, the third returns. */
const BENEFITS = ["truck", "package-check", "rotate-ccw"];

/** Featured while it loads: the shop's own placeholder, not a slot's (a slot is given what is there). */
function FeaturedLoading() {
  const { t } = useI18n();
  return (
    <section aria-labelledby="h-feat" className="nl-section">
      <div className="nl-section-head">
        <h2 id="h-feat" className="nl-h2">
          {t("shop.home.featured")}
        </h2>
      </div>
      <div className="nl-grid" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="nl-skel nl-skel--card" />
        ))}
      </div>
    </section>
  );
}

const FOOTER_HELP: [RouteId, "shop.footer.shipping" | "shop.footer.sizes" | "shop.footer.contact" | "shop.footer.find"][] = [
  ["help-shipping", "shop.footer.shipping"],
  ["help-sizes", "shop.footer.sizes"],
  ["help-contact", "shop.footer.contact"],
  ["find", "shop.footer.find"],
];

/** The pages the legal host (`LegalBand.tsx`) links to, among the footer's help and about pages. */
const LEGAL_ROUTES: ReadonlySet<RouteId> = new Set<RouteId>(["help-shipping", "privacy", "terms"]);

export function FooterSlot() {
  const { t } = useI18n();
  const settings = useShop((s) => s.base?.settings ?? null);
  const categories = useShop((s) => s.base?.categories ?? NONE);
  const address = settings === null ? [] : [settings.addressLine1, settings.addressLine2, settings.city, [settings.stateCode, settings.zip].filter(Boolean).join(" ")].filter((p): p is string => typeof p === "string" && p !== "");
  const shop: Link[] = [{ label: t("shop.nav.all"), to: "shop" }, ...categories.map((c) => ({ label: c.name, to: categoryRoute(c.slug) })), { label: t("shop.nav.giftCards"), to: "gift-cards" }, { label: t("shop.footer.balance"), to: "gift-balance" }];
  const help: Link[] = FOOTER_HELP.map(([to, key]) => ({ label: t(key), to }));
  const about: Link[] = [
    { label: t("shop.footer.about"), to: "about" },
    { label: t("shop.footer.privacy"), to: "privacy" },
    { label: t("shop.footer.terms"), to: "terms" },
  ];
  const email = settings?.email ?? null;
  // The pages the legal host leaves out, for a footer that places it (1.2): it carries shipping, privacy and terms.
  const info = [...help, ...about].filter((l) => !LEGAL_ROUTES.has(l.to));
  const theme = useLook();
  const pages = useOwnerPages();
  // The owner's own (contract 1.4, the Skin pane): the line under the name, contact lines and links elsewhere; none by default.
  const { tagline, contact, links } = useOwnerLook();
  return <Slot id="footer" props={{ brand: { name: settings?.name ?? "", logo: logoOf(settings) }, address, email: email === null ? null : { label: email, to: `mailto:${email}` }, shop, help, about, info, theme, tagline, contact, links, pages }} />;
}

/** About: the shop's own words, through `page.text`. Privacy and Terms are the shop's own screens. */
export function AboutSlot({ title, text }: { title: string; text: string | null }) {
  return <Slot id="page.text" props={{ title, body: richOf(text), changed: null, sections: NO_SECTIONS, toc: false }} />;
}
