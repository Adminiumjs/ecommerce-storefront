/**
 * SOFT: THE SKIN'S OWN DRAWING OF EVERY SLOT.
 *
 * Calm and round (drawn anew 2026-12-28): the categories, the shop's name in the middle and its icons on one line; a
 * hero that is a whole rounded photograph with its words on the page under it; every product on a pale tint of its
 * own; the categories as round photographs on pills; the story as the two halves of one block; the promises as three
 * short lines.
 *
 * Each drawing is given exactly its slot's props (`../../skin/props.ts`) and
 * places the shop's own controls as hosts, never redrawing one: the menu,
 * search, nav, account and basket in the header; the newsletter, language and
 * theme in the footer; the pictures, choices, stock words and rating on a
 * product's page. Their pop-ups draw at the app's root, outside every slot.
 *
 * On a phone (CD44, plan 83 CD6) the header keeps the name at 32 px: the
 * search and the categories live behind the menu button (the shop's sheet),
 * the account too, and the theme switch is in the footer, where the contract
 * places it, at every width. A long name wraps under its own width rather than
 * run under a button (P1 BN 19).
 */
import { PackageCheck } from "lucide-react";
import type { ComponentType, CSSProperties } from "react";

import { useI18n } from "../../../i18n/index.tsx";
import { CategoryIcon, Picture, StockTag } from "../../parts.tsx";
import { Mono } from "../../words.tsx";
import { Host } from "../../skin/hosts.tsx";
import { useNameBeside } from "../../skin/logo.ts";
import { across, BENEFIT_ICONS, RichText, SkinLink } from "../../skin/northline.tsx";
import type { BenefitItem, CardItem, Link, SlotId, SlotProps } from "../../skin/props.ts";
import { Slot } from "../../skin/slot.tsx";

function Header({ brand, pages }: SlotProps["header"]) {
  const nameBeside = useNameBeside(brand.logo);
  return (
    <header className="sf-header">
      <div className="sf-header-row">
        <div className="sf-header-start">
          <Host id="menu" />
          <Host id="search" />
        </div>
        <SkinLink to="home" className="sf-brand">
          {brand.logo !== null && <img className="sf-brand-logo" src={brand.logo.url} alt="" />}
          <span className="sf-brand-words">
            {/* A wide logo carries the name already: the name is then read, not shown twice. */}
            <span className={nameBeside ? "sf-brand-name" : "nl-sr sf-brand-name"} dir="auto">
              {brand.name}
            </span>
            {brand.tagline !== null && (
              <span className="sf-brand-tag" dir="auto">
                {brand.tagline}
              </span>
            )}
          </span>
        </SkinLink>
        <div className="sf-header-end">
          <span className="sf-header-account">
            <Host id="account" />
          </span>
          <Host id="basket" />
        </div>
        <div className="sf-header-nav">
          <Host id="nav" />
          {pages.length > 0 && (
            <span className="sf-header-pages">
              {pages.map((p) => (
                <SkinLink key={p.to} to={p.to} className="nl-nav-item sf-page-link">
                  {p.label}
                </SkinLink>
              ))}
            </span>
          )}
        </div>
      </div>
    </header>
  );
}

function Announcement({ text, link }: SlotProps["announcement"]) {
  return (
    <div className="sf-announce">
      <p className="sf-announce-row">
        <span dir="auto">{text}</span>
        {link !== null && (
          <SkinLink to={link.to} className="sf-announce-link">
            {link.label}
          </SkinLink>
        )}
      </p>
    </div>
  );
}

function Hero({ title, sub, picture, cta }: SlotProps["home.hero"]) {
  const words = (
    <div className="sf-hero-words">
      <h1 id="sf-hero-title" className="sf-hero-title" dir="auto">
        {title}
      </h1>
      <div className="sf-hero-side">
        {sub !== null && (
          <p className="sf-hero-sub" dir="auto">
            {sub}
          </p>
        )}
        <SkinLink to={cta.to} className="sf-pill sf-pill--accent sf-hero-cta">
          {cta.label}
        </SkinLink>
      </div>
    </div>
  );
  return (
    <section className={picture === null ? "sf-hero sf-hero--plain" : "sf-hero"} aria-labelledby="sf-hero-title">
      {picture !== null && (
        <div className="sf-hero-photo">
          <img className="sf-hero-picture" src={picture.url} alt={picture.alt} fetchPriority="high" />
        </div>
      )}
      {words}
    </section>
  );
}

/** Each card through the `product.card` slot, so the card the shop wears shows in every list. */
const cardsOf = (items: readonly CardItem[]) => items.map((item) => <Slot key={item.to} id="product.card" props={{ item }} />);

/** Rows that come out even on a wide screen (Outfitter's own count). */
const acrossOf = (n: number) => ({ "--nl-across": across(n) }) as CSSProperties;

function HomeNew({ items, t }: SlotProps["home.new"]) {
  return (
    <section aria-labelledby="sf-new" className="sf-part">
      <h2 id="sf-new" className="sf-h2">
        {t.title}
      </h2>
      <div className="sf-cards sf-cards--two" data-n={items.length} style={acrossOf(items.length)}>
        {cardsOf(items)}
      </div>
    </section>
  );
}

function HomeFeatured({ items, seeAll, t }: SlotProps["home.featured"]) {
  return (
    <section aria-labelledby="sf-feat" className="sf-part">
      <div className="sf-part-head">
        <h2 id="sf-feat" className="sf-h2">
          {t.title}
        </h2>
        <SkinLink to={seeAll} className="sf-more">
          {t.seeAll}
        </SkinLink>
      </div>
      <div className="sf-cards sf-cards--four" style={acrossOf(items.length)}>
        {cardsOf(items)}
      </div>
    </section>
  );
}

/** A count's words with its figure in the shop's mono face (P1 BN 11, CD8): "12 products", the 12 in mono. */
function CountWords({ count, label }: { count: string; label: string }) {
  const at = label.indexOf(count);
  if (at < 0) return <>{label}</>;
  return (
    <>
      {label.slice(0, at)}
      <Mono>{count}</Mono>
      {label.slice(at + count.length)}
    </>
  );
}

function HomeCategories({ items, t }: SlotProps["home.categories"]) {
  return (
    <section id="home-cats" aria-labelledby="sf-cats" className="sf-part">
      <h2 id="sf-cats" className="sf-h2">
        {t.title}
      </h2>
      <div className="sf-circles">
        {items.map((c) => (
          <SkinLink key={c.to} to={c.to} className="sf-circle">
            {/* Its photo or its icon is decoration: its name is beside it. */}
            <span className="sf-circle-pic" aria-hidden="true">
              {c.picture === null ? <CategoryIcon name={c.icon} size={30} /> : <img src={c.picture.url} alt="" loading="lazy" decoding="async" />}
            </span>
            <span className="sf-circle-name">{c.name}</span>
            <span className="sf-circle-count">
              <CountWords count={c.count} label={c.countLabel} />
            </span>
          </SkinLink>
        ))}
      </div>
    </section>
  );
}

const iconOf = (p: BenefitItem) => BENEFIT_ICONS[p.icon] ?? PackageCheck;

function HomeBenefits({ items, t }: SlotProps["home.benefits"]) {
  if (items.length === 0) return null;
  return (
    <section aria-label={t.title} className="sf-benefits">
      {items.map((p, i) => {
        const Icon = iconOf(p);
        return (
          <div key={i} className="sf-benefit">
            <span className="sf-benefit-icon" aria-hidden="true">
              <Icon size={22} strokeWidth={1.6} />
            </span>
            <span className="sf-benefit-label">{p.label}</span>
          </div>
        );
      })}
    </section>
  );
}

function HomeStory({ text, more, picture, t }: SlotProps["home.story"]) {
  if (text.length === 0) return null;
  return (
    <section id="home-story" aria-label={t.title} className={picture === null ? "sf-story sf-story--plain" : "sf-story"}>
      {picture !== null && (
        <div className="sf-story-pic">
          <img src={picture.url} alt={picture.alt} />
        </div>
      )}
      <div className="sf-story-body">
        <RichText value={text.slice(0, 2)} className="sf-story-text" dir="auto" />
        <SkinLink to={more} className="sf-pill sf-pill--line">
          {t.readMore}
        </SkinLink>
      </div>
    </section>
  );
}

/** A product's card: its picture on a tint, its name, price and what it holds, its category, and its stock when low or out. */
function Card({ item, t }: SlotProps["product.card"]) {
  return (
    <SkinLink to={item.to} className="sf-card">
      <span className="sf-card-pic">
        {/* The card's name says what it is: its photo is decoration, so it is not read twice. */}
        <Picture url={item.picture?.url ?? null} icon={item.icon} />
        {item.isNew && <span className="sf-tag">{t.new}</span>}
      </span>
      <span className="sf-card-body">
        {item.category !== null && <span className="sf-card-cat">{item.category}</span>}
        <span className="sf-card-name">{item.name}</span>
        <span className="sf-card-price-row">
          <Mono className="sf-card-price">{item.price}</Mono>
          {item.priceNote !== null && <span className="sf-card-note">{item.priceNote}</span>}
        </span>
        {item.stock !== null && item.stock !== "in" && item.stockLabel !== null && (
          <span className="sf-card-chips">
            <StockTag tone={item.stock} label={item.stockLabel} small />
          </span>
        )}
      </span>
    </SkinLink>
  );
}

function FooterLinks({ id, title, links }: { id: string; title: string; links: readonly Link[] }) {
  if (links.length === 0) return null;
  return (
    <nav aria-labelledby={id} className="sf-footer-col">
      <h2 id={id} className="sf-footer-title">
        {title}
      </h2>
      {links.map((l) => (
        <SkinLink key={l.to} to={l.to} className="sf-footer-link">
          {l.label}
        </SkinLink>
      ))}
    </nav>
  );
}

/** Three soft columns on the deepest ground: the shop's own lines, its places, the newsletter; the language and theme under them. */
function Footer({ brand, address, email, shop, help, about, tagline, contact, links, pages, t }: SlotProps["footer"]) {
  return (
    <footer id="footer" className="sf-footer">
      <div className="sf-footer-row">
        <section aria-labelledby="sf-footer-brand" className="sf-footer-own">
          <h2 id="sf-footer-brand" className="sf-footer-name" dir="auto">
            {brand.name}
          </h2>
          {tagline !== null && (
            <p className="sf-footer-tagline" dir="auto">
              {tagline}
            </p>
          )}
          {(address.length > 0 || email !== null || contact.length > 0) && (
            <address className="sf-footer-address">
              {address.map((line, i) => (
                <span key={i}>{line}</span>
              ))}
              {email !== null && (
                <SkinLink to={email.to} className="sf-footer-mail">
                  {email.label}
                </SkinLink>
              )}
              {contact.map((c, i) =>
                c.to === null ? (
                  <span key={i}>{c.text}</span>
                ) : (
                  <SkinLink key={i} to={c.to} className="sf-footer-mail">
                    {c.text}
                  </SkinLink>
                ),
              )}
            </address>
          )}
          {links.length > 0 && (
            <ul className="sf-footer-own-links" aria-label={t.getInTouch}>
              {links.map((l) => (
                <li key={l.to}>
                  <SkinLink to={l.to} className="sf-footer-own-link">
                    {l.label}
                  </SkinLink>
                </li>
              ))}
            </ul>
          )}
        </section>
        <div className="sf-footer-places">
          <FooterLinks id="sf-footer-shop" title={t.shop} links={shop} />
          <div className="sf-footer-stack">
            <FooterLinks id="sf-footer-help" title={t.help} links={help} />
            <FooterLinks id="sf-footer-about" title={t.about} links={[...about, ...pages]} />
          </div>
        </div>
        <div className="sf-footer-news">
          <Host id="news" />
        </div>
      </div>
      <div className="sf-footer-prefs">
        <Host id="language" />
        <Host id="theme" />
      </div>
    </footer>
  );
}

/** A product's top: its pictures beside its name, price, words and the shop's own choices. */
function ProductInfo({ name, category, price, sku, blurb, promises, priceNote }: SlotProps["product.info"]) {
  return (
    <div className="nl-product sf-product">
      <Host id="gallery" />
      <div className="nl-buy sf-info">
        <div>
          <div className="nl-buy-meta">
            {category !== null && <span className="sf-info-cat">{category.label}</span>}
            {sku !== null && <Mono className="sf-info-sku">{sku}</Mono>}
          </div>
          <h1 className="sf-info-title">{name}</h1>
        </div>
        <div className="nl-buy-price">
          <Mono className="sf-info-price">{price}</Mono>
          <Host id="stock" />
        </div>
        {priceNote !== null && (
          <SkinLink to="help-shipping" className="sf-info-note">
            {priceNote}
          </SkinLink>
        )}
        <Host id="rating" />
        {blurb !== null && (
          <p dir="auto" className="sf-info-blurb">
            {blurb}
          </p>
        )}
        <Host id="buy" />
        {promises.length > 0 && (
          <ul className="sf-info-promises">
            {promises.map((p, i) => {
              const Icon = iconOf(p);
              return (
                <li key={i}>
                  <Icon size={16} aria-hidden="true" />
                  {p.label}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

/** A product's details, its specs and the shipping promises: three soft panels. */
function ProductDetails({ text, specs, promises, more, t }: SlotProps["product.details"]) {
  return (
    <div id="details" className="sf-details">
      <section aria-labelledby="h-details" className="sf-panel">
        <h2 id="h-details" className="sf-h3">
          {t.details}
        </h2>
        <RichText value={text} className="sf-prose" dir="auto" />
      </section>
      {specs.length > 0 && (
        <section aria-labelledby="h-specs" className="sf-panel">
          <h2 id="h-specs" className="sf-h3">
            {t.specs}
          </h2>
          <dl className="sf-specs">
            {specs.map((s, i) => (
              <div key={i} className="sf-spec">
                <dt>{s.label}</dt>
                <dd>
                  <Mono>{s.value}</Mono>
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      <section aria-labelledby="h-ship" className="sf-panel">
        <h2 id="h-ship" className="sf-h3">
          {t.shipping}
        </h2>
        {promises.length > 0 && (
          <ul className="sf-ship-list">
            {promises.map((p, i) => {
              const Icon = iconOf(p);
              return (
                <li key={i}>
                  <Icon size={16} aria-hidden="true" />
                  {p.label}
                </li>
              );
            })}
          </ul>
        )}
        <SkinLink to={more} className="sf-text-link">
          {t.shipping}
        </SkinLink>
      </section>
    </div>
  );
}

/** "Goes well with": Soft's own cards, two to a row on a phone, four on a wide screen. */
function ProductRelated({ items, t }: SlotProps["product.related"]) {
  if (items.length === 0) return null;
  return (
    <section id="goes" aria-labelledby="h-goes" className="sf-part">
      <h2 id="h-goes" className="sf-h2">
        {t.title}
      </h2>
      <div className="sf-cards sf-cards--four" style={acrossOf(items.length)}>
        {cardsOf(items)}
      </div>
    </section>
  );
}

/** A page of text on one rounded sheet, its sections listed beside it where they fit (`toc`). */
function PageText({ title, body, changed, sections, toc }: SlotProps["page.text"]) {
  const { t } = useI18n();
  const listed = toc && sections.length > 0;
  return (
    <div className="sf-doc">
      {listed && (
        <nav aria-labelledby="sf-doc-toc" className="sf-doc-toc" data-noprint="">
          <h2 id="sf-doc-toc" className="sf-doc-toc-title">
            {t("shop.page.contents")}
          </h2>
          <ol className="sf-doc-toc-list">
            {sections.map((s, i) => (
              <li key={i}>
                <a className="sf-doc-toc-link" href={`#sf-part-${String(i + 1)}`}>
                  <Mono className="sf-doc-toc-n">{String(i + 1).padStart(2, "0")}</Mono>
                  {s.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>
      )}
      <article className="sf-doc-sheet">
        <div className="sf-doc-head">
          <h1 className="sf-doc-title">{title}</h1>
          {changed !== null && <p className="sf-doc-changed">{changed}</p>}
        </div>
        {sections.length === 0 ? (
          <RichText value={body} className="sf-prose sf-prose--page" />
        ) : (
          sections.map((s, i) => (
            <section key={i} id={`sf-part-${String(i + 1)}`} tabIndex={-1} aria-labelledby={`sf-part-h-${String(i + 1)}`} className="sf-doc-part">
              <h2 id={`sf-part-h-${String(i + 1)}`} className="sf-doc-part-title">
                {s.title}
              </h2>
              <RichText value={s.body} className="sf-prose sf-prose--page" />
            </section>
          ))
        )}
      </article>
    </div>
  );
}

/** Soft, slot by slot: every slot the look draws. */
export const SOFT: { [K in SlotId]?: ComponentType<SlotProps[K]> } = {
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
