/**
 * EDITORIAL: A LONG-READ GALLERY OF THE GOODS, SLOT BY SLOT.
 *
 * The skin's own drawing of every slot the comp draws for it
 * (`designs/plan-84/NorthlineShop.dc.html`, its `lkEd` blocks): a masthead
 * between rules, the owner's line as a quiet line on the paper, the home page
 * as a magazine spread (the headline under a rule, two big pictures of what
 * is new, one large piece beside the rest, the categories as a numbered
 * list, the promises between rules, the shop's own words as a pull quote), an
 * edge-to-edge card with its name in the heading face and its price in mono,
 * a product's page with its words under a rule and its specs as a ruled
 * table, a text page as a long read, and a colophon footer with the shop's
 * name set huge.
 *
 * Each drawing reads exactly its slot's props (`../../skin/props.ts`), as a
 * skin package would, and places the shop's own controls as hosts
 * (`<Host id="…" />`); it never draws a control of its own, and what a host
 * opens draws outside every slot. The words it adds are the shop's own
 * (`shop.page.contents`). Numbers it derives (01, 02, … beside a category or a
 * part of a page) are decoration in the shop's mono face.
 *
 * Every class starts `ed-`; the sheet (`editorial.css`) draws them, scoped to
 * the skin, and restyles the hosts inside them. No class here, and no rule
 * there, reaches the contract button (CD32).
 */
import { ArrowRight, PackageCheck } from "lucide-react";
import type { ComponentType } from "react";

import { useI18n } from "../../../i18n/index.tsx";
import { CategoryIcon, Picture } from "../../parts.tsx";
import { Mono } from "../../words.tsx";
import { Host } from "../../skin/hosts.tsx";
import { BENEFIT_ICONS, RichText, SkinLink } from "../../skin/northline.tsx";
import type { BenefitItem, CardItem, Rich, SlotId, SlotProps } from "../../skin/props.ts";
import { Slot } from "../../skin/slot.tsx";

/** A two-digit place in a list, as the comp numbers its categories and a page's parts: 01, 02, … */
export const place = (i: number): string => String(i + 1).padStart(2, "0");

/** The first paragraph's words of a rich text, or null with none: the home page's pull quote. */
export function leadOf(text: Rich): string | null {
  const first = text.find((block): block is { p: { text: string }[] } => "p" in block);
  const words = first?.p.map((run) => run.text).join("").trim() ?? "";
  return words === "" ? null : words;
}

// ── the masthead and the owner's line ───────────────────────────────────────

function Header({ brand }: SlotProps["header"]) {
  return (
    <header className="ed-header">
      <div className="ed-header-row">
        <SkinLink to="home" className="ed-brand">
          {/* The name beside it says who it is, so the logo is not read out again. */}
          {brand.logo !== null && <img className="ed-brand-logo" src={brand.logo.url} alt="" />}
          <span className="ed-brand-name">{brand.name}</span>
        </SkinLink>
        <Host id="nav" />
        <div className="ed-header-tools">
          <Host id="search" />
          <Host id="account" />
          <Host id="basket" />
          <Host id="menu" />
        </div>
      </div>
    </header>
  );
}

/** The owner's line, a landmark of its own above the masthead (an `aside`: it is beside the page, not its banner). */
function Announcement({ text, link }: SlotProps["announcement"]) {
  return (
    // A plain block: the shop puts the line in its own named landmark (`AnnouncementSlot`).
    <div className="ed-announce">
      <p className="ed-announce-row">
        <span>{text}</span>
        {link !== null && (
          <SkinLink to={link.to} className="ed-announce-link">
            {link.label}
          </SkinLink>
        )}
      </p>
    </div>
  );
}

// ── the home page ───────────────────────────────────────────────────────────

function Hero({ title, sub, picture, cta }: SlotProps["home.hero"]) {
  return (
    <section className="ed-hero" aria-labelledby="ed-hero-title">
      {picture !== null ? (
        <div className="ed-hero-pic">
          <img src={picture.url} alt={picture.alt} />
        </div>
      ) : (
        <div className="ed-hero-rule" aria-hidden="true" />
      )}
      <div className="ed-hero-text">
        <h1 id="ed-hero-title" className="ed-hero-title">
          {title}
        </h1>
        <div className="ed-hero-stand">
          {sub !== null && (
            <p className="ed-hero-sub" dir="auto">
              {sub}
            </p>
          )}
          <SkinLink to={cta.to} className="ed-button ed-button--accent">
            {cta.label}
            <ArrowRight size={17} aria-hidden="true" className="nl-flip" />
          </SkinLink>
        </div>
      </div>
    </section>
  );
}

/** A section's head: its title over a rule, and a way to the rest where the comp draws one. */
function SectionHead({ id, title, more }: { id: string; title: string; more?: { to: SlotProps["home.featured"]["seeAll"]; label: string } }) {
  return (
    <div className="ed-section-head">
      <h2 id={id} className="ed-h2">
        {title}
      </h2>
      {more !== undefined && (
        <SkinLink to={more.to} className="ed-more">
          {more.label}
        </SkinLink>
      )}
    </div>
  );
}

/** Each card through the `product.card` slot, so the skin's card shows in every list. */
function Cards({ items, className }: { items: CardItem[]; className: string }) {
  return (
    <ul className={`ed-grid ${className}`}>
      {items.map((item) => (
        <li key={item.to}>
          <Slot id="product.card" props={{ item }} />
        </li>
      ))}
    </ul>
  );
}

/** New this season: two big pictures a row, as the comp lays them; it draws no "See all". */
function HomeNew({ items, t }: SlotProps["home.new"]) {
  return (
    <section className="ed-section" aria-labelledby="ed-new">
      <SectionHead id="ed-new" title={t.title} />
      <Cards items={items} className="ed-grid--new" />
    </section>
  );
}

/** Featured: one large piece beside the rest. */
function HomeFeatured({ items, seeAll, t }: SlotProps["home.featured"]) {
  return (
    <section className="ed-section" aria-labelledby="ed-feat">
      <SectionHead id="ed-feat" title={t.title} more={{ to: seeAll, label: t.seeAll }} />
      <Cards items={items} className="ed-grid--feat" />
    </section>
  );
}

/** The categories as a numbered list between rules: its number, its name and count, its picture or its icon. */
function HomeCategories({ items, t }: SlotProps["home.categories"]) {
  return (
    <section id="home-cats" className="ed-section" aria-labelledby="ed-cats">
      <SectionHead id="ed-cats" title={t.title} />
      <ol className="ed-cats">
        {items.map((c, i) => (
          <li key={c.to}>
            <SkinLink to={c.to} className="ed-cat">
              <Mono className="ed-cat-n">{place(i)}</Mono>
              <span className="ed-cat-text">
                <span className="ed-cat-name">{c.name}</span>
                <span className="ed-cat-count">{c.countLabel}</span>
              </span>
              {/* Its picture where it has one (a decoration: its name is beside it), else its icon. */}
              {c.picture !== null ? (
                <span className="ed-cat-pic" aria-hidden="true">
                  <img src={c.picture.url} alt="" loading="lazy" decoding="async" />
                </span>
              ) : (
                <span className="ed-cat-icon" aria-hidden="true">
                  <CategoryIcon name={c.icon} size={22} />
                </span>
              )}
            </SkinLink>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** A promise's icon, by the name its slot gives it. */
function PromiseIcon({ item, size }: { item: BenefitItem; size: number }) {
  const Icon = BENEFIT_ICONS[item.icon] ?? PackageCheck;
  return <Icon size={size} aria-hidden="true" />;
}

function HomeBenefits({ items, t }: SlotProps["home.benefits"]) {
  if (items.length === 0) return null;
  return (
    <section className="ed-promises" aria-label={t.title}>
      {items.map((p, i) => (
        <div key={i} className="ed-promise">
          <span className="ed-promise-icon" aria-hidden="true">
            <PromiseIcon item={p} size={18} />
          </span>
          {p.label}
        </div>
      ))}
    </section>
  );
}

/** The shop's own words, their first paragraph set as a pull quote beside its picture, and the way to the rest. */
function HomeStory({ text, more, picture, t }: SlotProps["home.story"]) {
  const lead = leadOf(text);
  if (lead === null) return null;
  return (
    <section id="home-story" className={picture === null ? "ed-story ed-story--plain" : "ed-story"} aria-label={t.title}>
      {picture !== null && (
        <figure className="ed-story-pic">
          <img src={picture.url} alt={picture.alt} />
        </figure>
      )}
      <div className="ed-story-body">
        <p className="ed-story-quote" dir="auto">
          {lead}
        </p>
        <SkinLink to={more} className="ed-button ed-button--rule">
          {t.readMore}
          <ArrowRight size={16} aria-hidden="true" className="nl-flip" />
        </SkinLink>
      </div>
    </section>
  );
}

// ── the card ────────────────────────────────────────────────────────────────

/** A product's card, edge to edge: its picture, the New strip, then under a rule its category, name and a line in mono. */
function Card({ item, t }: SlotProps["product.card"]) {
  return (
    <SkinLink to={item.to} className="ed-card">
      <span className="ed-card-pic">
        {/* The card's name says what it is: its picture is decoration, so it is not read twice. */}
        <Picture url={item.picture?.url ?? null} icon={item.icon} />
        {item.isNew && <span className="ed-card-new">{t.new}</span>}
      </span>
      <span className="ed-card-body">
        {item.category !== null && <span className="ed-card-cat">{item.category}</span>}
        <span className="ed-card-name">{item.name}</span>
        <span className="ed-card-line">
          <Mono className="ed-card-price">{item.price}</Mono>
          {item.priceNote !== null && <span className="ed-card-note">{item.priceNote}</span>}
          {item.stock !== null && item.stockLabel !== null && (
            <>
              <span aria-hidden="true">·</span>
              <span className={`ed-card-stock ed-card-stock--${item.stock}`}>{item.stockLabel}</span>
            </>
          )}
        </span>
      </span>
    </SkinLink>
  );
}

// ── a product's page ────────────────────────────────────────────────────────

/** A product's top: the shop's pictures beside its words under a rule, its price in mono and the shop's own choices. */
function ProductInfo({ name, category, price, sku, blurb, promises, priceNote }: SlotProps["product.info"]) {
  return (
    <div className="nl-product ed-product">
      <Host id="gallery" />
      <div className="nl-buy ed-buy">
        <div>
          <div className="ed-buy-meta">
            {category !== null && (
              <SkinLink to={category.to} className="ed-buy-cat">
                {category.label}
              </SkinLink>
            )}
            {sku !== null && <Mono className="ed-buy-sku">{sku}</Mono>}
          </div>
          <h1 className="ed-product-title">
            {name}
          </h1>
        </div>
        <div className="ed-buy-price">
          <Mono className="ed-price">{price}</Mono>
          <Host id="stock" />
        </div>
        {priceNote !== null && (
          <SkinLink to="help-shipping" className="ed-price-note">
            {priceNote}
          </SkinLink>
        )}
        <Host id="rating" />
        {blurb !== null && (
          <p dir="auto" className="ed-blurb">
            {blurb}
          </p>
        )}
        <Host id="buy" />
        {promises.length > 0 && (
          <div className="ed-buy-promises">
            {promises.map((p, i) => (
              <span key={i} className="ed-buy-promise">
                <PromiseIcon item={p} size={15} />
                {p.label}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/** Its details and the shipping promises beside its specs as a ruled table. */
function ProductDetails({ text, specs, promises, more, t }: SlotProps["product.details"]) {
  return (
    <div id="details" className="ed-details">
      <section className="ed-details-words" aria-labelledby="ed-details">
        <h2 id="ed-details" className="ed-h3">
          {t.details}
        </h2>
        <div className="ed-prose">
          <RichText value={text} dir="auto" />
        </div>
        <h3 className="ed-h4">{t.shipping}</h3>
        {promises.length > 0 && (
          <ul className="ed-ruled">
            {promises.map((p, i) => (
              <li key={i}>
                <span className="ed-ruled-icon" aria-hidden="true">
                  <PromiseIcon item={p} size={16} />
                </span>
                {p.label}
              </li>
            ))}
          </ul>
        )}
        <SkinLink to={more} className="ed-more">
          {t.shipping}
        </SkinLink>
      </section>
      {specs.length > 0 && (
        <section aria-labelledby="ed-specs">
          <h2 id="ed-specs" className="ed-h3">
            {t.specs}
          </h2>
          <table className="ed-specs">
            <tbody>
              {specs.map((s, i) => (
                <tr key={i}>
                  <th scope="row">{s.label}</th>
                  <td>
                    <Mono>{s.value}</Mono>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}

/** "Goes well with": the skin's own cards, four a row, two on a phone. */
function ProductRelated({ items, t }: SlotProps["product.related"]) {
  if (items.length === 0) return null;
  return (
    <section id="goes" className="ed-section ed-related" aria-labelledby="ed-goes">
      <SectionHead id="ed-goes" title={t.title} />
      <Cards items={items} className="ed-grid--related" />
    </section>
  );
}

// ── a text page ─────────────────────────────────────────────────────────────

/** Moves to a part of the page and gives its heading the focus, without touching the address. */
function goToPart(id: string): void {
  const heading = typeof document === "undefined" ? null : document.getElementById(id);
  if (heading === null) return;
  heading.scrollIntoView?.({ block: "start" });
  heading.focus({ preventScroll: true });
}

/**
 * A text page as a long read: the title under a heavy rule, the date of its version in mono and the shop's Print
 * button over a fine one, the parts' list as a numbered column beside the text, then each part under its number.
 */
function PageText({ title, body, changed, sections, toc }: SlotProps["page.text"]) {
  const { t } = useI18n();
  const parts = sections.map((s, i) => ({ ...s, id: `ed-part-${place(i)}`, n: place(i) }));
  const listed = toc && parts.length > 1;
  return (
    <div className={listed ? "ed-page ed-page--toc" : "ed-page"}>
      <header className="ed-page-head">
        <h1 className="ed-page-title">
          {title}
        </h1>
        {changed !== null && (
          <div className="ed-page-meta">
            <span className="ed-page-changed">{changed}</span>
            {/* A page that carries its version's date is a legal one: it prints. */}
            <Host id="print" />
          </div>
        )}
      </header>
      {listed && (
        <nav className="ed-toc" aria-labelledby="ed-toc-h" data-noprint="">
          <h2 id="ed-toc-h" className="ed-toc-h">
            {t("shop.page.contents")}
          </h2>
          <ol className="ed-toc-list">
            {parts.map((s) => (
              <li key={s.id}>
                <a
                  className="ed-toc-link"
                  href={`#${s.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    goToPart(s.id);
                  }}
                >
                  <Mono className="ed-toc-n">{s.n}</Mono>
                  {s.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>
      )}
      <div className="ed-page-body">
        {parts.length === 0 ? (
          <div className="ed-prose ed-prose--page">
            <RichText value={body} dir="auto" />
          </div>
        ) : (
          parts.map((s) => (
            <section key={s.id} className="ed-part" aria-labelledby={s.id}>
              <Mono className="ed-part-n">{s.n}</Mono>
              <h2 id={s.id} tabIndex={-1} className="ed-part-h">
                {s.title}
              </h2>
              <div className="ed-prose ed-prose--page">
                <RichText value={s.body} dir="auto" />
              </div>
            </section>
          ))
        )}
      </div>
    </div>
  );
}

// ── the colophon ────────────────────────────────────────────────────────────

/** A column of the footer's links under its own heading. */
function Column({ id, title, links }: { id: string; title: string; links: SlotProps["footer"]["shop"] }) {
  if (links.length === 0) return null;
  return (
    <nav className="ed-footer-col" aria-labelledby={id}>
      <h2 id={id} className="ed-eyebrow">
        {title}
      </h2>
      {links.map((l) => (
        <SkinLink key={l.to} to={l.to} className="ed-footer-link">
          {l.label}
        </SkinLink>
      ))}
    </nav>
  );
}

function Footer({ brand, address, email, shop, help, about, tagline, contact, links, pages, t }: SlotProps["footer"]) {
  const reach = address.length > 0 || email !== null || contact.length > 0 || links.length > 0;
  return (
    <footer id="footer" className="ed-footer">
      <div className="ed-footer-in">
        <div className="ed-footer-mast">
          <p className="ed-footer-name">
            {brand.name}
          </p>
          {tagline !== null && (
            <p className="ed-footer-tag">
              {tagline}
            </p>
          )}
        </div>
        <div className="ed-footer-grid">
          {reach && (
            <section className="ed-footer-col" aria-labelledby="ed-f-reach">
              <h2 id="ed-f-reach" className="ed-eyebrow">
                {t.getInTouch}
              </h2>
              <address className="ed-footer-address">
                {address.map((line, i) => (
                  <span key={i}>{line}</span>
                ))}
                {email !== null && (
                  <SkinLink to={email.to} className="ed-footer-mail">
                    {email.label}
                  </SkinLink>
                )}
                {contact.map((line, i) =>
                  line.to === null ? (
                    <span key={i}>{line.text}</span>
                  ) : (
                    <SkinLink key={i} to={line.to} className="ed-footer-mail">
                      {line.text}
                    </SkinLink>
                  ),
                )}
              </address>
              {links.length > 0 && (
                <ul className="ed-footer-own">
                  {links.map((l) => (
                    <li key={l.to}>
                      <SkinLink to={l.to} className="ed-footer-link">
                        {l.label}
                      </SkinLink>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
          <Column id="ed-f-shop" title={t.shop} links={shop} />
          <div className="ed-footer-stack">
            <Column id="ed-f-help" title={t.help} links={help} />
            <Column id="ed-f-about" title={t.about} links={[...about, ...pages]} />
          </div>
          <div className="ed-footer-news">
            <Host id="news" />
          </div>
        </div>
        <div className="ed-footer-base">
          <Host id="language" />
          <Host id="theme" />
        </div>
      </div>
    </footer>
  );
}

/** Editorial, slot by slot: every slot the comp draws for it. */
export const EDITORIAL: { [K in SlotId]?: ComponentType<SlotProps[K]> } = {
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
