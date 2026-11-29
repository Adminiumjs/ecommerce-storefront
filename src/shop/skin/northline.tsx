/**
 * NORTHLINE: THE SHOP'S BUILT-IN LOOK, SLOT BY SLOT.
 *
 * Each component draws one slot from exactly the props `props.ts` gives it,
 * in the markup and the `nl-` classes the shop always drew, so the shop looks
 * as it did before the slots were cut. A skin package (plan 83, OS-C3) draws
 * the same slots from the same props; where it draws nothing, Northline
 * draws.
 *
 * `home.story` is a slot Northline leaves empty: the shop never had a story
 * block on its home page, and a skin may draw one from the About text.
 *
 * The product card reads one thing beyond its props, Northline's own and
 * never a skin's: the tint of a product's stand-in picture (`CardTints`). Its
 * `compact` form is the shop's own small card on a product's page (a rules
 * screen, N4), drawn directly, never through the slot.
 */
import { ArrowRight, PackageCheck, RotateCcw, Truck, type LucideProps } from "lucide-react";
import { createContext, useContext, type ComponentType, type ReactNode } from "react";

import { CategoryIcon, Picture, ShopLink, StockTag } from "../parts.tsx";
import { Mono } from "../words.tsx";
import { Host } from "./hosts.tsx";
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
export function RichText({ value, className }: { value: Rich; className?: string }) {
  const runs = (list: Run[]) =>
    list.map((r, i) => {
      let node: ReactNode = r.text;
      if (r.em === true) node = <em>{node}</em>;
      if (r.strong === true) node = <strong>{node}</strong>;
      if (r.to !== undefined) node = <SkinLink to={r.to}>{node}</SkinLink>;
      return <span key={i}>{node}</span>;
    });
  // A paragraph of one plain run is drawn as its words alone: the markup the shop always drew.
  const words = (list: Run[]) => (list.length === 1 && list[0]!.strong !== true && list[0]!.em !== true && list[0]!.to === undefined ? list[0]!.text : runs(list));
  return (
    <>
      {value.map((block, i) => {
        if ("p" in block) {
          return (
            <p key={i} className={className}>
              {words(block.p)}
            </p>
          );
        }
        const List = "ul" in block ? "ul" : "ol";
        const items = "ul" in block ? block.ul : block.ol;
        return (
          <List key={i} className={className}>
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

function Header({ brand }: SlotProps["header"]) {
  return (
    <header className="nl-header">
      <div className="nl-header-row">
        <Host id="menu" />
        <SkinLink to="home" className="nl-brand">
          <BrandMark logo={brand.logo} size="md" />
          {/* A logo carries the name already: the name is then read, not shown twice. */}
          <span className={brand.logo !== null ? "nl-sr" : "nl-brand-name"}>{brand.name}</span>
        </SkinLink>
        <Host id="nav" />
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
  const side = logo ?? picture;
  return (
    <section className="nl-hero">
      <div className="nl-hero-text">
        <h1 className="nl-hero-title">{title}</h1>
        {sub !== null && <p className="nl-hero-sub">{sub}</p>}
        <div>
          <SkinLink to={cta.to} className="nl-btn nl-btn--accent nl-btn--lg">
            {cta.label}
            <ArrowRight size={18} aria-hidden="true" className="nl-flip" />
          </SkinLink>
        </div>
      </div>
      {side !== null && (
        <div className={logo !== null ? "nl-hero-pic nl-hero-pic--logo" : "nl-hero-pic"} aria-hidden={logo !== null ? true : undefined}>
          <img src={side.url} alt={logo !== null ? "" : side.alt} />
        </div>
      )}
    </section>
  );
}

/** A row of cards under a heading, with "See all": New this season and Featured. */
function CardRow({ id, items, seeAll, t, cards }: SlotProps["home.new"] & { id: string; cards: (items: SlotProps["home.new"]["items"]) => ReactNode }) {
  return (
    <section aria-labelledby={id} className="nl-section">
      <div className="nl-section-head">
        <h2 id={id} className="nl-h2">
          {t.title}
        </h2>
        <SkinLink to={seeAll} className="nl-see-all">
          {t.seeAll}
          <ArrowRight size={15} aria-hidden="true" className="nl-flip" />
        </SkinLink>
      </div>
      <div className="nl-grid">{cards(items)}</div>
    </section>
  );
}

/**
 * Northline's own channel to its card, never a skin's: each product's stand-in
 * tint, by the card's route id. The slot point that knows the products gives
 * it (`points.tsx`); a list without it draws untinted stand-ins.
 */
export const CardTints = createContext<ReadonlyMap<string, string | null>>(new Map());

/** Each card through the `product.card` slot, so a skin's card shows in every list. */
const cardsOf = (items: SlotProps["home.new"]["items"]) => items.map((item) => <Slot key={item.to} id="product.card" props={{ item }} />);

function HomeNew(props: SlotProps["home.new"]) {
  return <CardRow {...props} id="h-new" cards={cardsOf} />;
}

function HomeFeatured(props: SlotProps["home.featured"]) {
  return <CardRow {...props} id="h-feat" cards={cardsOf} />;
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
            <span className="nl-cat-icon" aria-hidden="true">
              <CategoryIcon name={c.icon} size={30} />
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
              <Icon size={20} />
            </span>
            <span className="nl-promise-label">{p.label}</span>
          </div>
        );
      })}
    </section>
  );
}

/** Northline has no story block on its home page: the slot is a skin's to fill. */
function HomeStory(_props: SlotProps["home.story"]) {
  return null;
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
          {item.stock !== null && item.stockLabel !== null && <StockTag tone={item.stock} label={item.stockLabel} small />}
        </span>
      </span>
    </SkinLink>
  );
}

function Footer({ brand, address, email, shop, help, about, t }: SlotProps["footer"]) {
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
        {/* Northline heads its third column with the shop's own name. */}
        {column(brand.name || t.shop, about)}
      </div>
      <div className="nl-footer-base">
        <div className="nl-footer-base-row">
          <span className="nl-footer-brand">
            <BrandMark logo={brand.logo} size="xs" />
            {brand.name}
          </span>
          {(address.length > 0 || email !== null) && (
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
};
