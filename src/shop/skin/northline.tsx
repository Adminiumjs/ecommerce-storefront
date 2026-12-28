/**
 * NORTHLINE: THE SHOP'S BUILT-IN LOOK, SLOT BY SLOT.
 *
 * Each component draws one slot from exactly the props `props.ts` gives it,
 * in the shop's own `nl-` classes. A skin package (plan 83, OS-C3) draws
 * the same slots from the same props; where it draws nothing, Northline
 * draws.
 *
 * `home.story` draws the first of the About page's words beside the owner's
 * story picture (since the look was drawn anew, 2026-12-28).
 *
 * The product card reads one thing beyond its props, Northline's own and
 * never a skin's: the tint of a product's stand-in picture (`CardTints`). Its
 * `compact` form is Northline's small card under a product ("Goes well
 * with", `product.related`).
 *
 * A product's page (contract 1.1, a free screen) is three slots:
 * `product.info` places the shop's own pictures, choices, stock words and
 * rating link as hosts, exactly where the page always had them.
 */
import { ArrowRight, PackageCheck, RotateCcw, Truck, type LucideProps } from "lucide-react";
import { createContext, useContext, type ComponentType, type CSSProperties, type ReactNode } from "react";

import { CategoryIcon, Picture, ShopLink, StockTag } from "../parts.tsx";
import { Mono } from "../words.tsx";
import { Host, NavHost } from "./hosts.tsx";
import { useNameBeside } from "./logo.ts";
import type { Image, Rich, Run, SlotId, SlotProps, Target } from "./props.ts";
import { placeOfRoute } from "./routes.ts";
import { Slot } from "./slot.tsx";

/** A slot's link: a route through the shop's router, an address the shop checked as itself. */
export function SkinLink({ to, className, children, ...rest }: { to: Target; className?: string; children: ReactNode; "aria-label"?: string; "aria-current"?: "page" | undefined }) {
  const place = placeOfRoute(to);
  if (place !== null) {
    return (
      <ShopLink to={place} className={className} {...rest}>
        {children}
      </ShopLink>
    );
  }
  return (
    <a href={to} className={className} rel="noopener noreferrer" {...rest}>
      {children}
    </a>
  );
}

/** Rich text as paragraphs and lists, each run in its own words, bold, italic or a link. */
export function RichText({ value, className, dir }: { value: Rich; className?: string; dir?: "auto" }) {
  const runs = (list: Run[]) =>
    list.map((r, i) => {
      let node: ReactNode = r.text;
      if (r.em === true) node = <em>{node}</em>;
      if (r.strong === true) node = <strong>{node}</strong>;
      if (r.to !== undefined) node = <SkinLink to={r.to as Target}>{node}</SkinLink>;
      return <span key={i}>{node}</span>;
    });
  // A paragraph of one plain run is drawn as its words alone: the markup the shop always drew.
  const words = (list: Run[]) => (list.length === 1 && list[0]!.strong !== true && list[0]!.em !== true && list[0]!.to === undefined ? list[0]!.text : runs(list));
  return (
    <>
      {value.map((block, i) => {
        if ("p" in block) {
          return (
            <p key={i} className={className} dir={dir}>
              {words(block.p)}
            </p>
          );
        }
        const List = "ul" in block ? "ul" : "ol";
        const items = "ul" in block ? block.ul : block.ol;
        return (
          <List key={i} className={className} dir={dir}>
            {items.map((item, j) => (
              <li key={j}>{words(item)}</li>
            ))}
          </List>
        );
      })}
    </>
  );
}

/** The shop's mark: its own logo, else a plain shop sign. The name beside it is read, so the logo is decoration. */
export function BrandMark({ logo, size }: { logo: Image; size: "md" | "xs" }) {
  if (logo !== null) return <img src={logo.url} alt="" className={size === "xs" ? "nl-brand-logo nl-brand-logo--xs" : "nl-brand-logo"} />;
  return (
    <span className={size === "xs" ? "nl-brand-mark nl-brand-mark--xs" : "nl-brand-mark"}>
      <CategoryIcon name="store" size={size === "xs" ? 13 : 18} />
    </span>
  );
}

function Header({ brand, pages }: SlotProps["header"]) {
  const nameBeside = useNameBeside(brand.logo);
  return (
    <header className="nl-header">
      <div className="nl-header-row">
        <Host id="menu" />
        <SkinLink to="home" className="nl-brand">
          <BrandMark logo={brand.logo} size="md" />
          {/* A wide logo carries the name already: the name is then read, not shown twice. */}
          {brand.tagline === null ? (
            <span className={nameBeside ? "nl-brand-name" : "nl-sr"}>{brand.name}</span>
          ) : (
            // The owner's line under the name (contract 1.4): under it, on a screen wide enough.
            <span className="nl-brand-words">
              <span className={nameBeside ? "nl-brand-name" : "nl-sr"}>{brand.name}</span>
              <span className="nl-brand-tagline">{brand.tagline}</span>
            </span>
          )}
        </SkinLink>
        {/* The shop's own nav, the owner's pages after its places (contract 1.4): Northline's own placing of the host. */}
        <NavHost pages={pages} />
        <div className="nl-header-tools">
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
    <div className="nl-announce">
      <p className="nl-announce-row">
        <span>{text}</span>
        {link !== null && (
          <SkinLink to={link.to} className="nl-announce-link">
            {link.label}
            <ArrowRight size={14} aria-hidden="true" className="nl-flip" />
          </SkinLink>
        )}
      </p>
    </div>
  );
}

function Hero({ title, sub, logo, picture, cta }: SlotProps["home.hero"]) {
  // The owner's hero picture (the theme layer's) where there is one, else the shop's logo beside the words.
  return (
    <section className={picture === null ? "nl-hero" : "nl-hero nl-hero--photo"}>
      {picture !== null && (
        <div className="nl-hero-pic" aria-hidden={picture.alt === "" ? true : undefined}>
          <img src={picture.url} alt={picture.alt} fetchPriority="high" />
        </div>
      )}
      <div className="nl-hero-text">
        <h1 className="nl-hero-title">{title}</h1>
        {sub !== null && <p className="nl-hero-sub">{sub}</p>}
        <SkinLink to={cta.to} className="nl-btn nl-btn--accent nl-btn--lg">
          {cta.label}
        </SkinLink>
      </div>
      {picture === null && logo !== null && (
        <div className="nl-hero-pic nl-hero-pic--logo" aria-hidden="true">
          <img src={logo.url} alt="" />
        </div>
      )}
    </section>
  );
}

/** A row's heading with "See all" beside it. */
function RowHead({ id, seeAll, t }: Pick<SlotProps["home.new"], "seeAll" | "t"> & { id: string }) {
  return (
    <div className="nl-section-head">
      <h2 id={id} className="nl-h2">
        {t.title}
      </h2>
      <SkinLink to={seeAll} className="nl-see-all">
        {t.seeAll}
      </SkinLink>
    </div>
  );
}

/** How many cards stand side by side on a wide screen, so the last row is full: four, or three where that divides. */
export const across = (n: number): number => (n % 4 === 0 ? 4 : n % 3 === 0 ? 3 : n < 4 ? n : 4);

/**
 * Northline's own channel to its card, never a skin's: each product's stand-in
 * tint, by the card's route id. The slot point that knows the products gives
 * it (`points.tsx`); a list without it draws untinted stand-ins.
 */
export const CardTints = createContext<ReadonlyMap<string, string | null>>(new Map());

/** Each card through the `product.card` slot, so a skin's card shows in every list. */
const cardsOf = (items: SlotProps["home.new"]["items"]) => items.map((item) => <Slot key={item.to} id="product.card" props={{ item }} />);

/** New this season: up to four, the heading beside them where they are fewer. */
function HomeNew({ items, seeAll, t }: SlotProps["home.new"]) {
  const shown = items.slice(0, 4);
  return (
    <section aria-labelledby="h-new" className="nl-section nl-new" data-n={shown.length}>
      <RowHead id="h-new" seeAll={seeAll} t={t} />
      {cardsOf(shown)}
    </section>
  );
}

function HomeFeatured({ items, seeAll, t }: SlotProps["home.featured"]) {
  return (
    <section aria-labelledby="h-feat" className="nl-section">
      <RowHead id="h-feat" seeAll={seeAll} t={t} />
      <div className="nl-grid nl-featured" style={{ "--nl-across": across(items.length) } as CSSProperties}>
        {cardsOf(items)}
      </div>
    </section>
  );
}

function HomeCategories({ items, t }: SlotProps["home.categories"]) {
  return (
    <section id="home-cats" aria-labelledby="h-cats" className="nl-section">
      <h2 id="h-cats" className="nl-h2 nl-h2--alone">
        {t.title}
      </h2>
      <div className="nl-cats">
        {items.map((c) => (
          <SkinLink key={c.to} to={c.to} className="nl-cat">
            {/* The category's photo where it has one (a decoration: its name is beside it), else its icon. */}
            <span className={c.picture === null ? "nl-cat-icon" : "nl-cat-icon nl-cat-pic"} aria-hidden="true">
              {c.picture === null ? <CategoryIcon name={c.icon} size={30} /> : <img src={c.picture.url} alt="" loading="lazy" decoding="async" />}
            </span>
            <span className="nl-cat-text">
              <span className="nl-cat-name">{c.name}</span>
              <span className="nl-cat-count">{c.countLabel}</span>
            </span>
          </SkinLink>
        ))}
      </div>
    </section>
  );
}

/** The promises' icons, by the names their slot gives them. */
export const BENEFIT_ICONS: Readonly<Record<string, ComponentType<LucideProps>>> = { truck: Truck, "package-check": PackageCheck, "rotate-ccw": RotateCcw };

function HomeBenefits({ items, t }: SlotProps["home.benefits"]) {
  if (items.length === 0) return null;
  return (
    <section aria-label={t.title} className="nl-promises">
      {items.map((p, i) => {
        const Icon = BENEFIT_ICONS[p.icon] ?? PackageCheck;
        return (
          <div key={i} className="nl-promise">
            <span className="nl-promise-icon" aria-hidden="true">
              <Icon size={18} strokeWidth={1.6} />
            </span>
            <span className="nl-promise-label">{p.label}</span>
          </div>
        );
      })}
    </section>
  );
}

/** The shop's story: the first two paragraphs of About beside the owner's picture, or alone; nothing without words. */
function HomeStory({ text, more, picture, t }: SlotProps["home.story"]) {
  if (text.length === 0) return null;
  return (
    <section aria-labelledby="h-story" className={picture === null ? "nl-section nl-story" : "nl-section nl-story nl-story--pic"}>
      {picture !== null && (
        <div className="nl-story-pic">
          <img src={picture.url} alt={picture.alt} loading="lazy" decoding="async" />
        </div>
      )}
      <div className="nl-story-text">
        <h2 id="h-story" className="nl-h2">
          {t.title}
        </h2>
        <RichText value={text.slice(0, 2)} className="nl-prose" dir="auto" />
        <SkinLink to={more} className="nl-text-link">
          {t.readMore}
        </SkinLink>
      </div>
    </section>
  );
}

/** A product's card: its picture, category, name, price and stock words. */
export function Card({ item, t, compact = false }: SlotProps["product.card"] & { compact?: boolean }) {
  const tint = useContext(CardTints).get(item.to) ?? null;
  return (
    <SkinLink to={item.to} className={`nl-card ${compact ? "nl-card--compact" : ""}`}>
      <span className="nl-card-pic">
        {/* The card's name says what it is: its photo is decoration, so it is not read twice. */}
        <Picture url={item.picture?.url ?? null} icon={item.icon} tint={tint} />
        {item.isNew && <span className="nl-tag">{t.new}</span>}
      </span>
      <span className="nl-card-body">
        {!compact && <span className="nl-card-cat">{item.category}</span>}
        <span className="nl-card-name">{item.name}</span>
        <span className="nl-card-foot">
          <Mono className="nl-card-price">{item.price}</Mono>
          {/* In stock is what a shopper expects: only a low or empty shelf speaks up. */}
          {item.stock !== null && item.stock !== "in" && item.stockLabel !== null && <StockTag tone={item.stock} label={item.stockLabel} small />}
        </span>
      </span>
    </SkinLink>
  );
}

function Footer({ brand, address, email, shop, help, about, pages, tagline, contact, links, t }: SlotProps["footer"]) {
  const column = (label: string, links: SlotProps["footer"]["shop"]) => (
    <nav aria-label={label} className="nl-footer-col">
      <h2 className="nl-eyebrow">{label}</h2>
      {links.map((l) => (
        <SkinLink key={l.to} to={l.to} className="nl-footer-link">
          {l.label}
        </SkinLink>
      ))}
    </nav>
  );
  return (
    <footer id="footer" className="nl-footer">
      <div className="nl-footer-row">
        <Host id="news" />
        {column(t.shop, shop)}
        {column(t.help, help)}
        {/* Northline heads its third column with the shop's own name; the owner's pages follow its own (contract 1.4). */}
        {column(brand.name || t.shop, pages.length === 0 ? about : [...about, ...pages])}
      </div>
      {/* The owner's own links elsewhere (contract 1.4), above the bottom row: each named by its network. */}
      {links.length > 0 && (
        <div className="nl-footer-own">
          <ul className="nl-footer-own-row" aria-label={t.getInTouch}>
            {links.map((l) => (
              <li key={l.to}>
                <SkinLink to={l.to} className="nl-footer-own-link">
                  {l.label}
                </SkinLink>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="nl-footer-base">
        <div className="nl-footer-base-row">
          <span className="nl-footer-brand">
            <BrandMark logo={brand.logo} size="xs" />
            {brand.name}
            {tagline !== null && <span className="nl-footer-tagline">{tagline}</span>}
          </span>
          {/* The owner's contact lines (contract 1.4) in the address line's place; the shop's own address otherwise. */}
          {contact.length > 0 ? (
            <span className="nl-footer-contact">
              {contact.map((line, i) => (
                <span key={i}>
                  {i > 0 && " · "}
                  {line.to === null ? (
                    <bdi>{line.text}</bdi>
                  ) : (
                    <SkinLink to={line.to} className="nl-footer-mail">
                      <bdi>{line.text}</bdi>
                    </SkinLink>
                  )}
                </span>
              ))}
            </span>
          ) : (address.length > 0 || email !== null) && (
            <span>
              {address.join(", ")}
              {email !== null && (
                <>
                  {" · "}
                  <SkinLink to={email.to} className="nl-footer-mail">
                    {email.label}
                  </SkinLink>
                </>
              )}
            </span>
          )}
          <span className="nl-footer-prefs">
            <Host id="language" />
            <Host id="theme" />
          </span>
        </div>
      </div>
    </footer>
  );
}

/** The owner's promises as a line or a list of small items, each with its icon. */
function SmallPromises({ items, list }: { items: SlotProps["product.info"]["promises"]; list: boolean }) {
  if (items.length === 0) return null;
  const Tag = list ? "ul" : "div";
  const Item = list ? "li" : "span";
  return (
    <Tag className={list ? "nl-promise-list" : "nl-promise-inline"}>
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

/** A product's top: its pictures beside its name, price, words and the shop's own choices. */
function ProductInfo({ name, category, price, sku, blurb, promises }: SlotProps["product.info"]) {
  return (
    <div className="nl-product">
      <Host id="gallery" />
      <div className="nl-buy">
        <div>
          <div className="nl-buy-meta">
            <span className="nl-buy-cat">{category?.label}</span>
            {sku !== null && <Mono className="nl-subtle nl-small">{sku}</Mono>}
          </div>
          <h1 className="nl-product-title">{name}</h1>
        </div>
        <div className="nl-buy-price">
          <Mono className="nl-price-big">{price}</Mono>
          <Host id="stock" />
        </div>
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

/** A product's details, its specs, and the shipping promises with the way to the shipping page. */
function ProductDetails({ text, specs, promises, more, t }: SlotProps["product.details"]) {
  return (
    <div id="details" className="nl-details">
      <section aria-labelledby="h-details">
        <h2 id="h-details" className="nl-h3">
          {t.details}
        </h2>
        <RichText value={text} className="nl-prose" dir="auto" />
      </section>
      {specs.length > 0 && (
        <section aria-labelledby="h-specs">
          <h2 id="h-specs" className="nl-h3">
            {t.specs}
          </h2>
          <dl className="nl-specs">
            {specs.map((s, i) => (
              <div key={i} className="nl-spec">
                <dt>{s.label}</dt>
                <dd>
                  <Mono>{s.value}</Mono>
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      <section aria-labelledby="h-ship">
        <h2 id="h-ship" className="nl-h3">
          {t.shipping}
        </h2>
        <SmallPromises items={promises} list />
        <SkinLink to={more} className="nl-text-link">
          {t.shipping}
          <ArrowRight size={15} aria-hidden="true" className="nl-flip" />
        </SkinLink>
      </section>
    </div>
  );
}

/** "Goes well with": Northline's small cards. */
function ProductRelated({ items, t }: SlotProps["product.related"]) {
  if (items.length === 0) return null;
  return (
    <section id="goes" aria-labelledby="h-goes" className="nl-section">
      <h2 id="h-goes" className="nl-h2 nl-h2--alone">
        {t.title}
      </h2>
      <div className="nl-grid nl-grid--small">
        {items.map((item) => (
          <Card key={item.to} item={item} t={{ new: "" }} compact />
        ))}
      </div>
    </section>
  );
}

function PageText({ title, body }: SlotProps["page.text"]) {
  return (
    <>
      <h1 className="nl-h1">{title}</h1>
      <RichText value={body} className="nl-prose nl-prose--text" />
    </>
  );
}

/** Northline, slot by slot. */
export const NORTHLINE: { [K in SlotId]: ComponentType<SlotProps[K]> } = {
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
