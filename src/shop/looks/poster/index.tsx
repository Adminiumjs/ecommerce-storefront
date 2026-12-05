/**
 * POSTER: THE SKIN'S OWN DRAWING OF THE SHOP'S SLOTS, AS THE COMP DRAWS IT.
 *
 * Loud and printed: 2 px ink outlines, hard offset shadows a press pushes
 * into, a tomato second accent on stickers, colour-block tiles. Each drawing
 * is given exactly the slot's props (`../../skin/props.ts`), the same ones
 * Outfitter's is, and places the same hosts where the slot has them: the
 * menu, the categories' nav, the search, the account and the basket in the
 * header; the newsletter box, the language and the theme in the footer; the
 * pictures, the choices, the stock words and the rating on a product; Print
 * on a text page that carries its version's date. A host is the shop's own
 * control: Poster places it and restyles it (`poster.css`, CD43), never
 * draws one.
 *
 * Every class starts `po-`. Where a slot keeps the shop's own block (a
 * product's top keeps `nl-product` and `nl-buy`, so the page's layout and
 * its tests hold), Poster adds its class beside the shop's. The words a slot
 * is not given (the hero sticker's "New this season", a text page's "On
 * this page") are the shop's own strings, read as the shop reads them.
 */
import { ArrowRight, PackageCheck } from "lucide-react";
import type { ComponentType, ReactNode } from "react";

import { useI18n } from "../../../i18n/index.tsx";
import { CategoryIcon, Picture, StockTag } from "../../parts.tsx";
import { Mono } from "../../words.tsx";
import { Host } from "../../skin/hosts.tsx";
import { BENEFIT_ICONS, RichText, SkinLink } from "../../skin/northline.tsx";
import type { BenefitItem, CardItem, Rich, SlotId, SlotProps } from "../../skin/props.ts";
import { Slot } from "../../skin/slot.tsx";

/** An arrow after a link's words, turned round right to left. */
const Arrow = ({ size = 16 }: { size?: number }) => <ArrowRight size={size} aria-hidden="true" className="nl-flip" />;

function Header({ brand, pages }: SlotProps["header"]) {
  return (
    <header className="po-header">
      <div className="po-header-card">
        <Host id="menu" />
        <SkinLink to="home" className="po-brand">
          {/* The name beside it says whose it is, so the logo is not read out twice. */}
          {brand.logo !== null && <img src={brand.logo.url} alt="" className="po-brand-logo" />}
          <span className="po-brand-name">{brand.name}</span>
        </SkinLink>
        <Host id="nav" />
        {/* The owner's own pages after the shop's places, as the same chips. */}
        {pages.length > 0 && (
          <span className="po-pages">
            {pages.map((l) => (
              <SkinLink key={l.to} to={l.to} className="nl-nav-item po-page-link">
                {l.label}
              </SkinLink>
            ))}
          </span>
        )}
        <div className="po-header-tools">
          <Host id="search" />
          <Host id="account" />
          <Host id="basket" />
        </div>
      </div>
    </header>
  );
}

function Announcement({ text, link }: SlotProps["announcement"]) {
  return (
    <div className="po-announce" data-po-ring="accent">
      <p className="po-announce-row">
        <span>{text}</span>
        {link !== null && (
          <SkinLink to={link.to} className="po-announce-link">
            {link.label}
          </SkinLink>
        )}
      </p>
    </div>
  );
}

function Hero({ title, sub, logo, picture, cta, figure }: SlotProps["home.hero"]) {
  const { t } = useI18n();
  const fresh = t("shop.home.new");
  return (
    <section className="po-hero" aria-labelledby="po-hero-title">
      <div className="po-hero-text">
        <h1 id="po-hero-title" className="po-hero-title" dir="auto">
          {title}
        </h1>
        {sub !== null && (
          <p className="po-hero-sub" dir="auto">
            {sub}
          </p>
        )}
        <SkinLink to={cta.to} className="po-btn po-btn--accent po-btn--big">
          {cta.label}
          <Arrow size={19} />
        </SkinLink>
      </div>
      <div className="po-hero-side">
        {picture !== null ? (
          <div className="po-hero-pic">
            <img src={picture.url} alt={picture.alt} />
          </div>
        ) : logo !== null ? (
          // The shop's own logo on a plain block: its name is the heading beside it.
          <div className="po-hero-pic po-hero-pic--logo" aria-hidden="true">
            <img src={logo.url} alt="" />
          </div>
        ) : (
          <div className="po-hero-block" aria-hidden="true">
            <CategoryIcon name="store" size={96} />
          </div>
        )}
        {/* How many things are new, on a round sticker: one picture with its words. */}
        {figure !== null && (
          <span className="po-sticker po-hero-sticker" role="img" aria-label={`${figure} · ${fresh}`}>
            <Mono className="po-hero-sticker-n">{figure}</Mono>
            <span className="po-hero-sticker-w">{fresh}</span>
          </span>
        )}
      </div>
    </section>
  );
}

/** Each card through the `product.card` slot, so the same card shows in every list. */
const cardsOf = (items: CardItem[]) => items.map((item) => <Slot key={item.to} id="product.card" props={{ item }} />);

function HomeNew({ items, t }: SlotProps["home.new"]) {
  return (
    <section aria-labelledby="h-new" className="po-section">
      <h2 id="h-new" className="po-h2">
        {t.title}
      </h2>
      <div className="po-grid po-grid--two">{cardsOf(items)}</div>
    </section>
  );
}

function HomeFeatured({ items, seeAll, t }: SlotProps["home.featured"]) {
  return (
    <section aria-labelledby="h-feat" className="po-section">
      <div className="po-section-head">
        <h2 id="h-feat" className="po-h2">
          {t.title}
        </h2>
        <SkinLink to={seeAll} className="po-btn">
          {t.seeAll}
          <Arrow />
        </SkinLink>
      </div>
      <div className="po-grid po-grid--four">{cardsOf(items)}</div>
    </section>
  );
}

function HomeCategories({ items, t }: SlotProps["home.categories"]) {
  return (
    <section id="home-cats" aria-labelledby="h-cats" className="po-section">
      <h2 id="h-cats" className="po-h2">
        {t.title}
      </h2>
      <div className="po-grid po-grid--four po-cats">
        {items.map((c, i) => (
          // Colour blocks in turn, as Poster's block names them: the two warm grounds and the tomato.
          <SkinLink key={c.to} to={c.to} className={`po-cat po-cat--${String(i % 3)}`}>
            {c.picture !== null ? (
              <span className="po-cat-pic" aria-hidden="true">
                <img src={c.picture.url} alt="" loading="lazy" decoding="async" />
              </span>
            ) : (
              <span className="po-cat-icon" aria-hidden="true">
                <CategoryIcon name={c.icon} size={40} />
              </span>
            )}
            <span className="po-cat-text">
              <span className="po-cat-name">{c.name}</span>
              {/* Its count and its word, in the mono face as the comp prints it, in the shopper's own direction. */}
              <span className="po-cat-count">{c.countLabel}</span>
            </span>
          </SkinLink>
        ))}
      </div>
    </section>
  );
}

function HomeBenefits({ items, t }: SlotProps["home.benefits"]) {
  if (items.length === 0) return null;
  return (
    <section aria-label={t.title} className="po-benefits">
      {items.map((p, i) => {
        const Icon = BENEFIT_ICONS[p.icon] ?? PackageCheck;
        return (
          <div key={i} className="po-benefit">
            <span className="po-benefit-icon" aria-hidden="true">
              <Icon size={18} />
            </span>
            <span className="po-benefit-label">{p.label}</span>
          </div>
        );
      })}
    </section>
  );
}

/** The first paragraph of rich text, as plain words: the story's one big line. */
function firstWords(text: Rich): string {
  for (const block of text) if ("p" in block) return block.p.map((r) => r.text).join("").trim();
  return "";
}

function HomeStory({ text, more, picture, t }: SlotProps["home.story"]) {
  const words = firstWords(text);
  if (words === "") return null;
  return (
    <section aria-label={t.title} className={picture === null ? "po-story po-story--plain" : "po-story"} data-po-ring="accent">
      {picture !== null && (
        <div className="po-story-pic">
          <img src={picture.url} alt={picture.alt} loading="lazy" decoding="async" />
        </div>
      )}
      <div className="po-story-body">
        <p className="po-story-text" dir="auto">
          {words}
        </p>
        <SkinLink to={more} className="po-btn po-btn--on-accent">
          {t.readMore}
          <Arrow />
        </SkinLink>
      </div>
    </section>
  );
}

function Card({ item, t }: SlotProps["product.card"]) {
  return (
    <SkinLink to={item.to} className="po-card">
      <span className="po-card-pic">
        {/* The card's name says what it is: its photo is decoration, so it is not read twice. */}
        <Picture url={item.picture?.url ?? null} icon={item.icon} />
      </span>
      {item.isNew && <span className="po-sticker po-card-new">{t.new}</span>}
      <span className="po-card-body">
        {item.category !== null && <span className="po-card-cat">{item.category}</span>}
        <span className="po-card-name">{item.name}</span>
        <span className="po-card-row">
          <Mono className="po-card-price">{item.price}</Mono>
          {item.stock !== null && item.stockLabel !== null && <StockTag tone={item.stock} label={item.stockLabel} small />}
        </span>
        {item.priceNote !== null && <span className="po-card-note">{item.priceNote}</span>}
      </span>
    </SkinLink>
  );
}

function FooterLinks({ id, title, links }: { id: string; title: string; links: SlotProps["footer"]["shop"] }) {
  if (links.length === 0) return null;
  return (
    <nav aria-labelledby={id} className="po-footer-col">
      <h2 id={id} className="po-footer-h">
        {title}
      </h2>
      {links.map((l) => (
        <SkinLink key={l.to} to={l.to} className="po-footer-link">
          {l.label}
        </SkinLink>
      ))}
    </nav>
  );
}

function Footer({ brand, address, email, shop, help, about, contact, links, pages, t }: SlotProps["footer"]) {
  const reach = address.length > 0 || email !== null || contact.length > 0 || links.length > 0;
  return (
    <footer id="footer" className="po-footer">
      <div className="po-footer-grid">
        {reach && (
          <section aria-labelledby="po-f-reach" className="po-footer-reach">
            <h2 id="po-f-reach" className="po-footer-h po-footer-h--big">
              {t.getInTouch}
            </h2>
            <address className="po-footer-address">
              {address.map((line, i) => (
                <span key={i}>{line}</span>
              ))}
              {email !== null && (
                <SkinLink to={email.to} className="po-footer-mail">
                  {email.label}
                </SkinLink>
              )}
              {contact.map((c, i) =>
                c.to === null ? (
                  <span key={i}>{c.text}</span>
                ) : (
                  <SkinLink key={i} to={c.to} className="po-footer-mail">
                    {c.text}
                  </SkinLink>
                ),
              )}
            </address>
            {links.length > 0 && (
              <ul className="po-footer-own">
                {links.map((l) => (
                  <li key={l.to}>
                    <SkinLink to={l.to} className="po-btn">
                      {l.label}
                    </SkinLink>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
        <div className="po-footer-navs">
          <FooterLinks id="po-f-shop" title={t.shop} links={shop} />
          <div className="po-footer-stack">
            <FooterLinks id="po-f-help" title={t.help} links={help} />
            {/* The owner's own pages under About, as the comp's "About" column carries the landing page. */}
            <FooterLinks id="po-f-about" title={t.about} links={[...about, ...pages]} />
          </div>
        </div>
        <div className="po-footer-news">
          <Host id="news" />
        </div>
      </div>
      <div className="po-footer-prefs">
        <Host id="language" />
        <Host id="theme" />
      </div>
      {/* The shop's name, printed huge: said already, so not read out again. */}
      <p className="po-footer-name" aria-hidden="true" dir="auto">
        {brand.name}
      </p>
    </footer>
  );
}

/** The owner's promises as a line or a list of small items, each with its icon. */
function SmallPromises({ items, list }: { items: BenefitItem[]; list: boolean }) {
  if (items.length === 0) return null;
  const Tag = list ? "ul" : "div";
  const Item = list ? "li" : "span";
  return (
    <Tag className={list ? "nl-promise-list po-promise-list" : "nl-promise-inline"}>
      {items.map((p, i) => {
        const Icon = BENEFIT_ICONS[p.icon] ?? PackageCheck;
        return (
          <Item key={i} className="nl-promise-small">
            <Icon size={15} aria-hidden="true" />
            {p.label}
          </Item>
        );
      })}
    </Tag>
  );
}

/** A product's top: the shop's pictures beside an outlined card of its name, price, words and the shop's own choices. */
function ProductInfo({ name, category, price, sku, blurb, promises, priceNote }: SlotProps["product.info"]) {
  return (
    <div className="nl-product po-product">
      <Host id="gallery" />
      <div className="nl-buy po-buy">
        <div>
          <div className="nl-buy-meta">
            <span className="nl-buy-cat po-buy-cat">{category?.label}</span>
            {sku !== null && <Mono className="nl-subtle nl-small">{sku}</Mono>}
          </div>
          <h1 className="nl-product-title po-product-title">{name}</h1>
        </div>
        <div className="nl-buy-price">
          <Mono className="nl-price-big">{price}</Mono>
          <Host id="stock" />
        </div>
        {priceNote !== null && (
          <SkinLink to="help-shipping" className="po-price-note">
            {priceNote}
          </SkinLink>
        )}
        <Host id="rating" />
        {blurb !== null && (
          <p dir="auto" className="nl-blurb">
            {blurb}
          </p>
        )}
        <Host id="buy" />
        {promises.length > 0 && (
          <div className="nl-buy-promises">
            <SmallPromises items={promises} list={false} />
          </div>
        )}
      </div>
    </div>
  );
}

/** A product's details, its specs and the shipping promises, each in an outlined panel. */
function ProductDetails({ text, specs, promises, more, t }: SlotProps["product.details"]) {
  return (
    <div id="details" className="po-details">
      <section aria-labelledby="h-details" className="po-panel">
        <h2 id="h-details" className="po-h3">
          {t.details}
        </h2>
        <RichText value={text} className="nl-prose" dir="auto" />
      </section>
      {specs.length > 0 && (
        <section aria-labelledby="h-specs" className="po-panel">
          <h2 id="h-specs" className="po-h3">
            {t.specs}
          </h2>
          <dl className="po-specs">
            {specs.map((s, i) => (
              <div key={i} className="po-spec">
                <dt>{s.label}</dt>
                <dd>
                  <Mono>{s.value}</Mono>
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      <section aria-labelledby="h-ship" className="po-panel">
        <h2 id="h-ship" className="po-h3">
          {t.shipping}
        </h2>
        <SmallPromises items={promises} list />
        <SkinLink to={more} className="po-text-link">
          {t.shipping}
          <Arrow size={15} />
        </SkinLink>
      </section>
    </div>
  );
}

/** "Goes well with": Poster's own cards. */
function ProductRelated({ items, t }: SlotProps["product.related"]) {
  if (items.length === 0) return null;
  return (
    <section id="goes" aria-labelledby="h-goes" className="po-section po-section--goes">
      <h2 id="h-goes" className="po-h2 po-h2--small">
        {t.title}
      </h2>
      <div className="po-grid po-grid--four">{cardsOf(items)}</div>
    </section>
  );
}

/** Moves to a part of the page and gives its heading the focus, without touching the address. */
function goToPart(id: string): void {
  const part = document.getElementById(id);
  if (part === null) return;
  part.scrollIntoView?.({ block: "start" });
  part.focus({ preventScroll: true });
}

/**
 * A page of text as an outlined sheet: its title, the day it changed and Print over its parts, "On this page" beside
 * it as an outlined card where the page says one fits.
 */
function PageText({ title, body, changed, sections, toc }: SlotProps["page.text"]) {
  const { t } = useI18n();
  const id = (i: number) => `po-part-${String(i + 1)}`;
  const contents = toc && sections.length > 0;
  return (
    <div className={contents ? "po-text po-text--toc" : "po-text"}>
      {contents && (
        <nav aria-labelledby="po-toc-h" className="po-panel po-toc" data-noprint="">
          <h2 id="po-toc-h" className="po-toc-h">
            {t("shop.page.contents")}
          </h2>
          <ol className="po-toc-list">
            {sections.map((s, i) => (
              <li key={i}>
                <a
                  href={`#${id(i)}`}
                  className="po-toc-link"
                  onClick={(e) => {
                    e.preventDefault();
                    goToPart(id(i));
                  }}
                >
                  <Mono className="po-toc-n">{String(i + 1)}</Mono>
                  {s.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>
      )}
      <article className="po-panel po-text-body">
        <div className="po-text-head">
          <h1 className="po-text-title">{title}</h1>
          {changed !== null && (
            <div className="po-text-meta">
              <span className="po-text-changed">{changed}</span>
              {/* A page that carries its version's date is a legal one: it prints. */}
              <Host id="print" />
            </div>
          )}
        </div>
        {sections.length === 0 ? (
          <Prose value={body} />
        ) : (
          sections.map((s, i) => (
            <section key={i} id={id(i)} tabIndex={-1} aria-labelledby={`${id(i)}-h`} className="po-part">
              <h2 id={`${id(i)}-h`} className="po-part-h">
                {s.title}
              </h2>
              <Prose value={s.body} />
            </section>
          ))
        )}
      </article>
    </div>
  );
}

function Prose({ value }: { value: Rich }): ReactNode {
  return <RichText value={value} className="nl-prose po-prose" />;
}

/** Poster, slot by slot: every one of the fourteen, as the comp draws each. */
export const POSTER: { [K in SlotId]: ComponentType<SlotProps[K]> } = {
  header: Header,
  announcement: Announcement,
  "home.hero": Hero,
  "home.new": HomeNew,
  "home.featured": HomeFeatured,
  "home.categories": HomeCategories,
  "home.benefits": HomeBenefits,
  "home.story": HomeStory,
  "product.card": Card,
  footer: Footer,
  "page.text": PageText,
  "product.info": ProductInfo,
  "product.details": ProductDetails,
  "product.related": ProductRelated,
};
