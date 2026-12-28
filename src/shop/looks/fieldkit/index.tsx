/**
 * FIELD KIT: THE SKIN'S OWN DRAWING OF THE SHOP'S SLOTS.
 *
 * The Online Shop's own skin, worn by no other app: a technical catalogue (drawn anew 2026-12-28). A dark band for the
 * header; the hero a photograph edge to edge with its words in a ruled strip under it; products as cells of a sheet
 * that share their edges; Featured as a price list, a line each; the categories four cells; the specs a ruled table
 * under the variant's code; the footer three ruled columns.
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
 * tests hold), Field Kit adds its class beside the shop's. The words a slot is not
 * given (a text page's "On this page") are the shop's own strings, read as the
 * shop reads them.
 */
import { PackageCheck } from "lucide-react";
import type { ComponentType, CSSProperties, ReactNode } from "react";

import { useI18n } from "../../../i18n/index.tsx";
import { CategoryIcon, Picture } from "../../parts.tsx";
import { Mono } from "../../words.tsx";
import { Host } from "../../skin/hosts.tsx";
import { useNameBeside } from "../../skin/logo.ts";
import { across, BENEFIT_ICONS, RichText, SkinLink } from "../../skin/northline.tsx";
import type { BenefitItem, CardItem, Image, Rich, SlotId, SlotProps } from "../../skin/props.ts";
import { Slot } from "../../skin/slot.tsx";

/** The shop's own logo beside its name (which is read): decoration. */
function Mark({ logo, className }: { logo: Image; className: string }) {
  if (logo === null) return null;
  return (
    <span className={className} aria-hidden="true">
      <img src={logo.url} alt="" />
    </span>
  );
}

function Header({ brand, pages }: SlotProps["header"]) {
  const nameBeside = useNameBeside(brand.logo);
  return (
    <header className="fk-header">
      <div className="fk-header-row" data-fk-ring="band">
        <Host id="menu" />
        <SkinLink to="home" className="fk-brand">
          <Mark logo={brand.logo} className="fk-brand-mark" />
          <span className="fk-brand-text">
            <span className={nameBeside ? "fk-brand-name" : "nl-sr"}>{brand.name}</span>
            {brand.tagline !== null && <span className="fk-brand-tagline">{brand.tagline}</span>}
          </span>
        </SkinLink>
        <div className="fk-header-tools">
          <Host id="search" />
          <Host id="account" />
          <Host id="basket" />
        </div>
      </div>
      {/* The second row on a wide screen: the shop's categories, then the owner's own pages. */}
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
    // A hi-vis strip: the focus ring inside it is the near-black of its words, with the orange round it.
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

function Hero({ title, sub, picture, cta }: SlotProps["home.hero"]) {
  return (
    <section className="fk-hero" aria-labelledby="fk-hero-title">
      {picture !== null && (
        <div className="fk-hero-pic">
          <img src={picture.url} alt={picture.alt} />
        </div>
      )}
      <div className="fk-hero-strip">
        <div className="fk-hero-block">
          <h1 id="fk-hero-title" className="fk-hero-title" dir="auto">
            {title}
          </h1>
          <div className="fk-hero-side">
            {sub !== null && (
              <p className="fk-hero-sub" dir="auto">
                {sub}
              </p>
            )}
            <SkinLink to={cta.to} className="fk-btn fk-btn--accent">
              {cta.label}
            </SkinLink>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Rows that come out even on a wide screen (Outfitter's own count). */
const acrossOf = (n: number) => ({ "--nl-across": across(n) }) as CSSProperties;

/** Each card through the `product.card` slot, so the same cell shows in every list. */
const cardsOf = (items: CardItem[]) => items.map((item) => <Slot key={item.to} id="product.card" props={{ item }} />);

/** Products under a heading with "See all": as cells, or as the lines of a price list. */
function CardRow({ id, as, items, seeAll, t }: SlotProps["home.new"] & { id: string; as: string }) {
  return (
    <section aria-labelledby={id} className="fk-section">
      <div className="fk-section-head">
        <h2 id={id} className="fk-h2">
          {t.title}
        </h2>
        <SkinLink to={seeAll} className="fk-more">
          {t.seeAll}
        </SkinLink>
      </div>
      <div className={`fk-grid ${as}`} data-n={items.length} style={acrossOf(items.length)}>
        {cardsOf(items)}
      </div>
    </section>
  );
}

function HomeNew(props: SlotProps["home.new"]) {
  return <CardRow {...props} id="h-new" as="fk-grid--pair" />;
}

function HomeFeatured(props: SlotProps["home.featured"]) {
  return <CardRow {...props} id="h-feat" as="fk-lines" />;
}

/** The categories as cells: a picture or an icon, the name and the count. */
function HomeCategories({ items, t }: SlotProps["home.categories"]) {
  return (
    <section id="home-cats" aria-labelledby="h-cats" className="fk-section">
      <div className="fk-section-head">
        <h2 id="h-cats" className="fk-h2">
          {t.title}
        </h2>
      </div>
      <ul className="fk-kit" style={acrossOf(items.length)}>
        {items.map((c) => (
          <li key={c.to} className="fk-kit-row">
            <SkinLink to={c.to} className="fk-kit-link">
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
            </SkinLink>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The owner's promises as a ruled row, each with its icon. */
function HomeBenefits({ items, t }: SlotProps["home.benefits"]) {
  if (items.length === 0) return null;
  return (
    <section aria-label={t.title} className="fk-patches">
      {items.map((p, i) => {
        const Icon = BENEFIT_ICONS[p.icon] ?? PackageCheck;
        return (
          <div key={i} className="fk-patch">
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

/** The story's first paragraph, with "Read more" for the rest. */
function firstParagraph(text: Rich): Rich {
  const first = text.find((block) => "p" in block && block.p.some((r) => r.text.trim() !== ""));
  return first === undefined ? [] : [first];
}

function HomeStory({ text, more, picture, t }: SlotProps["home.story"]) {
  const lead = firstParagraph(text);
  if (lead.length === 0) return null;
  return (
    <section aria-label={t.title} className={picture === null ? "fk-story fk-story--plain" : "fk-story"} data-fk-ring="band">
      {picture !== null && (
        <div className="fk-story-pic">
          <img src={picture.url} alt={picture.alt} loading="lazy" decoding="async" />
        </div>
      )}
      <div className="fk-story-body">
        <RichText value={lead} className="fk-story-text" dir="auto" />
        <SkinLink to={more} className="fk-btn">
          {t.readMore}
        </SkinLink>
      </div>
    </section>
  );
}

/** A product as a cell: its picture, its name and price on one line, its category, and its stock when low or out. */
function Card({ item, t }: SlotProps["product.card"]) {
  return (
    <SkinLink to={item.to} className="fk-card">
      <span className="fk-card-pic">
        {/* The card's name says what it is: its photo is decoration, so it is not read twice. */}
        <Picture url={item.picture?.url ?? null} icon={item.icon} />
      </span>
      {item.isNew && <span className="fk-card-new">{t.new}</span>}
      <span className="fk-card-body">
        <span className="fk-card-name">{item.name}</span>
        <Mono className="fk-card-price">{item.price}</Mono>
        {item.category !== null && <span className="fk-card-cat">{item.category}</span>}
        {item.priceNote !== null && <span className="fk-card-note">{item.priceNote}</span>}
        {item.stock !== null && item.stock !== "in" && item.stockLabel !== null && <span className={`fk-stock fk-stock--${item.stock}`}>{item.stockLabel}</span>}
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

/** The footer in three ruled columns: the shop's name, address and contact, the link lists, the newsletter. */
function Footer({ brand, address, email, shop, help, about, tagline, contact, links, pages, t }: SlotProps["footer"]) {
  return (
    <footer id="footer" className="fk-footer">
      <div className="fk-footer-grid">
        <section aria-labelledby="fk-f-label" className="fk-footer-label">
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
        <div className="fk-footer-prefs-row">
          <Host id="language" />
          <Host id="theme" />
        </div>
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

/** A product's details and shipping promises beside its specs as a ruled table. */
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
        <SkinLink to={more} className="fk-more">
          {t.shipping}
        </SkinLink>
      </section>
      {specs.length > 0 && (
        <section aria-labelledby="h-specs" className="fk-details-part">
          <h2 id="h-specs" className="fk-h3">
            {t.specs}
          </h2>
          <div className="fk-care">
            {/* The table's head: the variant's code, where the page gives it. Decoration: the code is on the page above. */}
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
                      {s.label}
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

/** "Goes well with": Field Kit's own cells. */
function ProductRelated({ items, t }: SlotProps["product.related"]) {
  if (items.length === 0) return null;
  return (
    <section id="goes" aria-labelledby="h-goes" className="fk-section fk-section--goes">
      <div className="fk-section-head">
        <h2 id="h-goes" className="fk-h2 fk-h2--small">
          {t.title}
        </h2>
      </div>
      <div className="fk-grid" style={acrossOf(items.length)}>
        {cardsOf(items)}
      </div>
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
 * A page of text:
 * "On this page" beside it where the page says one fits, its title, the day it changed and Print, its parts between
 * rules. A page without parts (About) is its title and its words.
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

/** Field Kit, slot by slot: every one of the fourteen. */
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
