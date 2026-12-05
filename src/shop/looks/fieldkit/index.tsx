/**
 * FIELD KIT: THE SKIN'S OWN DRAWING OF THE SHOP'S SLOTS, AS THE COMP DRAWS IT.
 *
 * The Online Shop's own skin, worn by no other app: an outfitter's kit room.
 * Product cards are gear tags (the picture on top, a punched hole, the name in
 * wide capitals, the price in mono, stock as a stencilled word, "New" a hi-vis
 * strip across the tag's corner); categories a kit list; the hero a full-bleed
 * picture with its heading on a solid block, contour lines only on its plain
 * margin; the specs a sewn-in care label; the promises three stitched patches;
 * the footer the lining of a jacket. The spec is the comp
 * (`NorthlineFieldKit.dc.html`, its `lkFk` blocks and `valsLook`); there is no
 * Maker source.
 *
 * Each drawing is given exactly the slot's props (`../../skin/props.ts`), the
 * same ones Outfitter's is, and places the same hosts where the slot has them:
 * the menu, the categories' nav, the search, the account and the basket in the
 * header; the newsletter box, the language and the theme in the footer; the
 * pictures, the choices, the stock words and the rating on a product; Print on
 * a text page that carries its version's date. A host is the shop's own
 * control: Field Kit places it and restyles it (`fieldkit.css`, CD43), never
 * draws one.
 *
 * Every class starts `fk-`. Where a slot keeps the shop's own block (a
 * product's top keeps `nl-product` and `nl-buy`, so the page's layout and its
 * tests hold), Field Kit adds its class beside the shop's. What Field Kit adds
 * (the stitching, the punched hole, the kit-list box, the contour lines, the
 * mark) is decoration, hidden from assistive tech. The words a slot is not
 * given (a text page's "On this page") are the shop's own strings, read as the
 * shop reads them.
 *
 * THE SPEC SYMBOLS (comp check BN 13). The comp keys a symbol to each spec by
 * its English name (`SPEC_ICON`). A spec's name is the owner's, typed in any
 * language, and contract 1.4 gives no kind to key by: so every row of the care
 * label carries the same generic tag symbol, and none depends on a word.
 */
import { ArrowRight, Mountain, PackageCheck, Tag as SpecSymbol } from "lucide-react";
import { createElement, type ComponentType, type ReactNode } from "react";

import { useI18n } from "../../../i18n/index.tsx";
import { CategoryIcon, Picture } from "../../parts.tsx";
import { Mono } from "../../words.tsx";
import { Host } from "../../skin/hosts.tsx";
import { BENEFIT_ICONS, RichText, SkinLink } from "../../skin/northline.tsx";
import type { BenefitItem, CardItem, Image, Rich, SlotId, SlotProps } from "../../skin/props.ts";
import { Slot } from "../../skin/slot.tsx";

/** An arrow after a link's words, turned round right to left. */
const Arrow = ({ size = 16 }: { size?: number }) => <ArrowRight size={size} aria-hidden="true" className="nl-flip" />;

/** The stitched (dashed) inner border of a tag, a label or a patch: decoration. */
const Stitch = () => <span className="fk-stitch" aria-hidden="true" />;

/** The shop's own logo in a small square, beside its name (which is read): decoration. */
function Mark({ logo, className }: { logo: Image; className: string }) {
  if (logo === null) return null;
  return (
    <span className={className} aria-hidden="true">
      <img src={logo.url} alt="" />
    </span>
  );
}

/**
 * Contour lines, drawn once: three rings of wobbling loops, as the comp's `contour()` makes them. Stroked in the
 * colour of their box (`--border-strong`), never behind words.
 */
const CONTOUR: ReactNode = (() => {
  const paths: ReactNode[] = [];
  const centres: [number, number, number][] = [
    [96, 178, 9],
    [318, 64, 8],
    [250, 250, 4],
  ];
  centres.forEach(([cx, cy, rings], ci) => {
    for (let k = 1; k <= rings; k++) {
      const r = k * 17;
      let d = "";
      for (let i = 0; i <= 56; i++) {
        const a = (i / 56) * Math.PI * 2;
        const rr = r * (1 + 0.13 * Math.sin(3 * a + k * 0.5 + ci) + 0.07 * Math.sin(5 * a - k * 0.3));
        d += `${i === 0 ? "M" : "L"}${(cx + rr * Math.cos(a)).toFixed(1)} ${(cy + rr * 0.72 * Math.sin(a)).toFixed(1)}`;
      }
      paths.push(createElement("path", { key: `${String(ci)}-${String(k)}`, d: `${d}Z` }));
    }
  });
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice" width="100%" height="100%" fill="none" stroke="currentColor" strokeWidth={1} aria-hidden="true" focusable="false">
      {paths}
    </svg>
  );
})();

function Header({ brand, pages }: SlotProps["header"]) {
  return (
    <header className="fk-header">
      <div className="fk-header-row">
        <Host id="menu" />
        <SkinLink to="home" className="fk-brand">
          <Mark logo={brand.logo} className="fk-brand-mark" />
          <span className="fk-brand-text">
            <span className="fk-brand-name">{brand.name}</span>
            {brand.tagline !== null && <span className="fk-brand-tagline">{brand.tagline}</span>}
          </span>
        </SkinLink>
        <div className="fk-header-tools">
          <Host id="search" />
          <Host id="account" />
          <Host id="basket" />
        </div>
      </div>
      {/* The second row on a wide screen: the shop's categories, then the owner's own pages, under a stitched rule. */}
      <div className="fk-header-nav">
        <div className="fk-header-nav-row">
          <Host id="nav" />
          {pages.length > 0 && (
            <span className="fk-pages">
              {pages.map((l) => (
                <SkinLink key={l.to} to={l.to} className="nl-nav-item fk-page-link">
                  {l.label}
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
    // A hi-vis strip: the focus ring inside it is the near-black of its words, with the yellow round it.
    <div className="fk-announce" data-fk-ring="accent-2">
      <p className="fk-announce-row">
        <span>{text}</span>
        {link !== null && (
          <SkinLink to={link.to} className="fk-announce-link">
            {link.label}
          </SkinLink>
        )}
      </p>
    </div>
  );
}

function Hero({ title, sub, logo, picture, cta }: SlotProps["home.hero"]) {
  return (
    <section className="fk-hero" aria-labelledby="fk-hero-title">
      <div className="fk-hero-pic">
        {picture !== null ? (
          <img src={picture.url} alt={picture.alt} />
        ) : (
          // No picture: the plain margin takes the contour lines, and a mountain marks the place.
          <>
            <span className="fk-contour" aria-hidden="true">
              {CONTOUR}
            </span>
            <span className="fk-hero-glyph" aria-hidden="true">
              <Mountain size={96} strokeWidth={1.5} />
            </span>
          </>
        )}
      </div>
      {/* The plain margin beside the heading block: contour lines, never behind words. */}
      <span className="fk-contour fk-hero-margin" aria-hidden="true">
        {CONTOUR}
      </span>
      <div className="fk-hero-inner">
        <div className="fk-hero-block">
          <Stitch />
          <Mark logo={logo} className="fk-hero-logo" />
          <h1 id="fk-hero-title" className="fk-hero-title" dir="auto">
            {title}
          </h1>
          {sub !== null && (
            <p className="fk-hero-sub" dir="auto">
              {sub}
            </p>
          )}
          <SkinLink to={cta.to} className="fk-btn fk-btn--accent fk-btn--big">
            {cta.label}
            <Arrow size={18} />
          </SkinLink>
        </div>
      </div>
    </section>
  );
}

/** Each card through the `product.card` slot, so the same gear tag shows in every list. */
const cardsOf = (items: CardItem[]) => items.map((item) => <Slot key={item.to} id="product.card" props={{ item }} />);

/** A row of gear tags under a heading ruled off in ink, with "See all". */
function CardRow({ id, items, seeAll, t }: SlotProps["home.new"] & { id: string }) {
  return (
    <section aria-labelledby={id} className="fk-section">
      <div className="fk-section-head">
        <h2 id={id} className="fk-h2">
          {t.title}
        </h2>
        <SkinLink to={seeAll} className="fk-btn">
          {t.seeAll}
          <Arrow size={15} />
        </SkinLink>
      </div>
      <div className="fk-grid">{cardsOf(items)}</div>
    </section>
  );
}

function HomeNew(props: SlotProps["home.new"]) {
  return <CardRow {...props} id="h-new" />;
}

function HomeFeatured(props: SlotProps["home.featured"]) {
  return <CardRow {...props} id="h-feat" />;
}

/** The categories as a kit list: a tick box, a picture or an icon, the name, the count in mono, a rule. */
function HomeCategories({ items, t }: SlotProps["home.categories"]) {
  return (
    <section id="home-cats" aria-labelledby="h-cats" className="fk-section">
      <div className="fk-section-head fk-section-head--flush">
        <h2 id="h-cats" className="fk-h2">
          {t.title}
        </h2>
      </div>
      <ul className="fk-kit">
        {items.map((c) => (
          <li key={c.to} className="fk-kit-row">
            <SkinLink to={c.to} className="fk-kit-link">
              <span className="fk-kit-box" aria-hidden="true" />
              {c.picture !== null ? (
                <span className="fk-kit-pic" aria-hidden="true">
                  <img src={c.picture.url} alt="" loading="lazy" decoding="async" />
                </span>
              ) : (
                <span className="fk-kit-icon" aria-hidden="true">
                  <CategoryIcon name={c.icon} size={24} />
                </span>
              )}
              <span className="fk-kit-name">{c.name}</span>
              <span className="fk-kit-count">{c.countLabel}</span>
              <span className="fk-kit-arrow" aria-hidden="true">
                <Arrow size={15} />
              </span>
            </SkinLink>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The owner's promises as three stitched patches, each with its icon in a square. */
function HomeBenefits({ items, t }: SlotProps["home.benefits"]) {
  if (items.length === 0) return null;
  return (
    <section aria-label={t.title} className="fk-patches">
      {items.map((p, i) => {
        const Icon = BENEFIT_ICONS[p.icon] ?? PackageCheck;
        return (
          <div key={i} className="fk-patch">
            <Stitch />
            <span className="fk-patch-icon" aria-hidden="true">
              <Icon size={20} />
            </span>
            <span className="fk-patch-label">{p.label}</span>
          </div>
        );
      })}
    </section>
  );
}

/** The story's first paragraph: its one line under the eyebrow, with "Read more" for the rest. */
function firstParagraph(text: Rich): Rich {
  const first = text.find((block) => "p" in block && block.p.some((r) => r.text.trim() !== ""));
  return first === undefined ? [] : [first];
}

function HomeStory({ text, more, picture, t }: SlotProps["home.story"]) {
  const lead = firstParagraph(text);
  if (lead.length === 0) return null;
  return (
    <section aria-label={t.title} className={picture === null ? "fk-story fk-story--plain" : "fk-story"}>
      {picture !== null && (
        <div className="fk-story-pic">
          <img src={picture.url} alt={picture.alt} loading="lazy" decoding="async" />
        </div>
      )}
      <div className="fk-story-body">
        <Stitch />
        {/* The eyebrow repeats the section's name, which its label already reads. */}
        <span className="fk-eyebrow" aria-hidden="true">
          {t.title}
        </span>
        <RichText value={lead} className="fk-story-text" dir="auto" />
        <SkinLink to={more} className="fk-btn fk-btn--big">
          {t.readMore}
          <Arrow />
        </SkinLink>
      </div>
    </section>
  );
}

/** A product as a gear tag: the picture on top, the hole, its category, its name in capitals, the price, the stock word. */
function Card({ item, t }: SlotProps["product.card"]) {
  return (
    <SkinLink to={item.to} className="fk-card">
      <span className="fk-card-pic">
        {/* The card's name says what it is: its photo is decoration, so it is not read twice. */}
        <Picture url={item.picture?.url ?? null} icon={item.icon} />
      </span>
      {item.isNew && <span className="fk-card-new">{t.new}</span>}
      <span className="fk-card-body">
        <Stitch />
        <span className="fk-card-cat">
          <span className="fk-card-hole" aria-hidden="true" />
          {item.category !== null && <span className="fk-card-cat-name">{item.category}</span>}
        </span>
        <span className="fk-card-name">{item.name}</span>
        <span className="fk-card-row">
          <Mono className="fk-card-price">{item.price}</Mono>
          {item.stock !== null && item.stockLabel !== null && <span className={`fk-stock fk-stock--${item.stock}`}>{item.stockLabel}</span>}
        </span>
        {item.priceNote !== null && <span className="fk-card-note">{item.priceNote}</span>}
      </span>
    </SkinLink>
  );
}

function FooterLinks({ id, title, links }: { id: string; title: string; links: SlotProps["footer"]["shop"] }) {
  if (links.length === 0) return null;
  return (
    <nav aria-labelledby={id} className="fk-footer-col">
      <h2 id={id} className="fk-footer-h">
        {title}
      </h2>
      {links.map((l) => (
        <SkinLink key={l.to} to={l.to} className="fk-footer-link">
          {l.label}
        </SkinLink>
      ))}
    </nav>
  );
}

/** The footer as the inside of a jacket: the care label (the shop's name, its address and contact in mono), the link lists, the newsletter. */
function Footer({ brand, address, email, shop, help, about, tagline, contact, links, pages, t }: SlotProps["footer"]) {
  return (
    <footer id="footer" className="fk-footer">
      <div className="fk-footer-grid">
        <section aria-labelledby="fk-f-label" className="fk-label fk-footer-label">
          <Stitch />
          <h2 id="fk-f-label" className="fk-footer-name">
            {brand.name || t.getInTouch}
          </h2>
          {tagline !== null && <p className="fk-footer-tagline">{tagline}</p>}
          {(address.length > 0 || email !== null || contact.length > 0) && (
            <address className="fk-footer-address">
              {address.map((line, i) => (
                <span key={i} className="fk-footer-line">
                  {line}
                </span>
              ))}
              {email !== null && (
                <SkinLink to={email.to} className="fk-footer-line fk-footer-mail">
                  {email.label}
                </SkinLink>
              )}
              {contact.map((c, i) =>
                c.to === null ? (
                  <span key={i} className="fk-footer-line">
                    {c.text}
                  </span>
                ) : (
                  <SkinLink key={i} to={c.to} className="fk-footer-line fk-footer-mail">
                    {c.text}
                  </SkinLink>
                ),
              )}
            </address>
          )}
          {links.length > 0 && (
            <ul className="fk-footer-own">
              {links.map((l) => (
                <li key={l.to}>
                  <SkinLink to={l.to} className="fk-btn fk-btn--small">
                    {l.label}
                  </SkinLink>
                </li>
              ))}
            </ul>
          )}
        </section>
        <div className="fk-footer-navs">
          <FooterLinks id="fk-f-shop" title={t.shop} links={shop} />
          <div className="fk-footer-stack">
            <FooterLinks id="fk-f-help" title={t.help} links={help} />
            {/* The owner's own pages under About, as the comp's About list carries the landing page. */}
            <FooterLinks id="fk-f-about" title={t.about} links={[...about, ...pages]} />
          </div>
        </div>
        <div className="fk-footer-news">
          <Host id="news" />
        </div>
      </div>
      <div className="fk-footer-prefs">
        <Host id="language" />
        <Host id="theme" />
      </div>
    </footer>
  );
}

/** The owner's promises as a line or a ruled list of small items, each with its icon. */
function SmallPromises({ items, list }: { items: BenefitItem[]; list: boolean }) {
  if (items.length === 0) return null;
  const Tag = list ? "ul" : "div";
  const Item = list ? "li" : "span";
  return (
    <Tag className={list ? "nl-promise-list fk-promise-list" : "nl-promise-inline"}>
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

/** A product's top: the shop's pictures beside its name in capitals, price, words and the shop's own choices. */
function ProductInfo({ name, category, price, sku, blurb, promises, priceNote }: SlotProps["product.info"]) {
  return (
    <div className="nl-product fk-product">
      <Host id="gallery" />
      <div className="nl-buy fk-buy">
        <div>
          <div className="nl-buy-meta">
            <span className="nl-buy-cat fk-buy-cat">{category?.label}</span>
            {sku !== null && <Mono className="nl-subtle nl-small fk-sku">{sku}</Mono>}
          </div>
          <h1 className="nl-product-title fk-product-title">{name}</h1>
        </div>
        <div className="nl-buy-price">
          <Mono className="nl-price-big">{price}</Mono>
          <Host id="stock" />
        </div>
        {priceNote !== null && (
          <SkinLink to="help-shipping" className="fk-price-note">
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

/** A product's details and shipping promises beside its specs as a sewn-in care label: ruled rows, a symbol with each name. */
function ProductDetails({ text, specs, promises, more, sku, t }: SlotProps["product.details"]) {
  return (
    <div id="details" className="fk-details">
      <section aria-labelledby="h-details" className="fk-details-part">
        <h2 id="h-details" className="fk-h3">
          {t.details}
        </h2>
        <RichText value={text} className="nl-prose fk-prose" dir="auto" />
        <h3 className="fk-h4">{t.shipping}</h3>
        <SmallPromises items={promises} list />
        <SkinLink to={more} className="fk-btn">
          {t.shipping}
          <Arrow size={15} />
        </SkinLink>
      </section>
      {specs.length > 0 && (
        <section aria-labelledby="h-specs" className="fk-details-part">
          <h2 id="h-specs" className="fk-h3">
            {t.specs}
          </h2>
          <div className="fk-label fk-care">
            <Stitch />
            {/* The label's printed header: the variant's code, where the page gives it. Decoration: the code is on the page above. */}
            {sku !== null && (
              <div className="fk-care-head" aria-hidden="true">
                <Mono className="fk-care-sku">{sku}</Mono>
              </div>
            )}
            <table className="fk-care-table">
              <tbody>
                {specs.map((s, i) => (
                  <tr key={i}>
                    <th scope="row" dir="auto">
                      <span className="fk-care-name">
                        <SpecSymbol size={16} aria-hidden="true" />
                        {s.label}
                      </span>
                    </th>
                    <td dir="auto">
                      <Mono>{s.value}</Mono>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

/** "Goes well with": Field Kit's own gear tags. */
function ProductRelated({ items, t }: SlotProps["product.related"]) {
  if (items.length === 0) return null;
  return (
    <section id="goes" aria-labelledby="h-goes" className="fk-section fk-section--goes">
      <div className="fk-section-head">
        <h2 id="h-goes" className="fk-h2 fk-h2--small">
          {t.title}
        </h2>
      </div>
      <div className="fk-grid">{cardsOf(items)}</div>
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

function Prose({ value }: { value: Rich }): ReactNode {
  return <RichText value={value} className="nl-prose fk-prose" />;
}

/**
 * A page of text in the shop's own layout (the comp gives Field Kit Outfitter's legal page, in Field Kit's tokens):
 * "On this page" beside it where the page says one fits, its title, the day it changed and Print, its parts on one
 * sheet. A page without parts (About) is its title and its words.
 */
function PageText({ title, body, changed, sections, toc }: SlotProps["page.text"]) {
  const { t } = useI18n();
  const id = (i: number) => `fk-part-${String(i + 1)}`;
  const contents = toc && sections.length > 0;
  return (
    <div className={contents ? "fk-text fk-text--toc" : "fk-text"}>
      {contents && (
        <nav aria-labelledby="fk-toc-h" className="fk-toc" data-noprint="">
          <h2 id="fk-toc-h" className="fk-toc-h">
            {t("shop.page.contents")}
          </h2>
          <ol className="fk-toc-list">
            {sections.map((s, i) => (
              <li key={i}>
                <a
                  href={`#${id(i)}`}
                  className="fk-toc-link"
                  onClick={(e) => {
                    e.preventDefault();
                    goToPart(id(i));
                  }}
                >
                  <Mono className="fk-toc-n">{String(i + 1).padStart(2, "0")}</Mono>
                  {s.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>
      )}
      <article className="fk-text-body">
        <div className="fk-text-head">
          <div className="fk-text-titles">
            <h1 className="fk-text-title">{title}</h1>
            {changed !== null && <div className="fk-text-changed">{changed}</div>}
          </div>
          {/* A page that carries its version's date is a legal one: it prints. */}
          {changed !== null && <Host id="print" />}
        </div>
        {sections.length === 0 ? (
          <Prose value={body} />
        ) : (
          <div className="fk-text-sheet">
            {sections.map((s, i) => (
              <section key={i} id={id(i)} tabIndex={-1} aria-labelledby={`${id(i)}-h`} className="fk-part">
                <h2 id={`${id(i)}-h`} className="fk-part-h">
                  {s.title}
                </h2>
                <Prose value={s.body} />
              </section>
            ))}
          </div>
        )}
      </article>
    </div>
  );
}

/** Field Kit, slot by slot: every one of the fourteen, as the comp draws each. */
export const FIELDKIT: { [K in SlotId]: ComponentType<SlotProps[K]> } = {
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
