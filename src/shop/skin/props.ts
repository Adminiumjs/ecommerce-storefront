/**
 * THE SHOP'S SKIN SLOTS AND THEIR PROPS, AS TYPES.
 *
 * Plan 83 (K1 §4, N6) cuts the shop's chrome into slots a skin package may
 * draw: the header, an announcement, the home page's sections, the product
 * card, the footer and the About page. Each slot is given exactly the props
 * below and nothing else, so a skin sees what the shop chooses to show and
 * never the store behind it. Northline (`northline.tsx`) is the built-in
 * drawing of each, from the same props.
 *
 * These mirror the Online Shop's contract-to-be (the skin kit's fixture
 * `shop-contract.ts`, app id `demo-shop` there); OS-C1 writes the contract as
 * data and the kit's conformance test then holds the two together.
 *
 * Prop kinds, as the kit names them:
 *   text    plain words, the shop's or the owner's
 *   figure  words drawn in the app's mono face: a price, a count
 *   bool    yes or no
 *   image   `{ url, alt } | null`, only ever drawn through `src`
 *   route   a route id the shop's router resolves (`shop`, `category:<slug>`, `product:<slug>`)
 *   target  a route id, or an `https:`, `mailto:` or `tel:` address the shop checked
 *   rich    paragraphs and lists of runs: `[{ p: [{ text }] }]`
 *   icon    an icon's name, drawn by the shop's own icon set
 *   enum    one of a fixed set of words
 * The app's words for a slot come as `t`: each already in the shopper's
 * language.
 */

/** The fixed routes a slot may link to; `category:<slug>` and `product:<slug>` name one category or product. */
export const FIXED_ROUTES = ["home", "shop", "new", "search", "basket", "find", "sign-in", "account", "gift-cards", "gift-balance", "help-shipping", "help-sizes", "help-contact", "about", "privacy", "terms"] as const;
export type FixedRoute = (typeof FIXED_ROUTES)[number];
export type RouteId = FixedRoute | `category:${string}` | `product:${string}`;

/** A link a slot may follow: one of the shop's routes, or an address the shop checked. */
export type Target = RouteId | `https://${string}` | `mailto:${string}` | `tel:${string}`;

/** A picture: drawn only through its address, with its words for a reader. */
export interface Picture {
  url: string;
  alt: string;
}
export type Image = Picture | null;

/** Words in the app's mono face: a price, a count. Already formatted for the shopper's language. */
export type Figure = string;

/** An icon's name in the shop's own set (`CategoryIcon`, `BENEFIT_ICONS`). */
export type Icon = string;

/** A run of words in rich text. */
export interface Run {
  text: string;
  strong?: boolean;
  em?: boolean;
  to?: Target;
}
export type Block = { p: Run[] } | { ul: Run[][] } | { ol: Run[][] };
export type Rich = Block[];

export interface Link {
  label: string;
  to: RouteId;
}

export type Stock = "in" | "low" | "out";

/** One product on a card, as every list that draws cards gives it. */
export interface CardItem {
  name: string;
  to: RouteId;
  category: string | null;
  price: Figure;
  isNew: boolean;
  picture: Image;
  icon: Icon;
  stock: Stock | null;
  stockLabel: string | null;
  variants: Figure | null;
}

export interface CategoryItem {
  name: string;
  to: RouteId;
  icon: Icon;
  count: Figure;
  countLabel: string;
  picture: Image;
}

export interface BenefitItem {
  label: string;
  icon: Icon;
}

/** One line of a product's specs: the owner's label and its value, as typed. */
export interface SpecItem {
  label: string;
  value: string;
}

/** A slot's own words, each in the shopper's language. */
type Words<K extends string> = { readonly [k in K]: string };

/**
 * The home zone's "free shipping from" amount (its first service's shipping
 * offer, the one the basket is priced with before an address), as money in
 * the shopper's language; null when that offer has none. Contract 1.1: a skin
 * draws it under `when: "freeFrom"`, in its own words ("free shipping from").
 */
export type FreeFrom = Figure | null;

export interface SlotProps {
  /** `theme` (contract 1.2): the look the page is drawn in now, so a skin can draw a logo made for a dark ground. */
  header: { brand: { name: string; logo: Image; tagline: string | null }; freeFrom: FreeFrom; theme: "light" | "dark"; t: Words<"home"> };
  announcement: { text: string; link: { label: string; to: Target } | null; freeFrom: FreeFrom; t: Words<never> };
  "home.hero": { title: string; sub: string | null; logo: Image; picture: Image; cta: Link; t: Words<never> };
  "home.new": { items: CardItem[]; seeAll: RouteId; t: Words<"title" | "seeAll"> };
  "home.featured": { items: CardItem[]; seeAll: RouteId; t: Words<"title" | "seeAll"> };
  "home.categories": { items: CategoryItem[]; t: Words<"title"> };
  "home.benefits": { items: BenefitItem[]; t: Words<"title"> };
  "home.story": { text: Rich; more: RouteId; picture: Image; t: Words<"title" | "readMore"> };
  "product.card": { item: CardItem; t: Words<"new"> };
  footer: {
    brand: { name: string; logo: Image };
    address: string[];
    email: { label: string; to: Target } | null;
    shop: Link[];
    help: Link[];
    about: Link[];
    /** Contract 1.2: the help and about pages the `legal` host does not carry (no shipping, privacy or terms), for a footer that places it. */
    info: Link[];
    /** Contract 1.2: the look the page is drawn in now (as the header's). */
    theme: "light" | "dark";
    t: Words<"shop" | "help" | "about" | "getInTouch">;
  };
  "page.text": { title: string; body: Rich; t: Words<never> };
  /**
   * Contract 1.1: a product's page, a free screen from 1.1, in three
   * slots. `product.info` is its top: the name, category, chosen variant's
   * price and SKU, short text and the owner's promises, with the shop's own
   * pictures (`gallery`), choices and Add to basket (`buy`), stock words
   * (`stock`) and rating link (`rating`) placed as hosts. A skin never draws
   * a control of the purchase itself.
   */
  "product.info": { name: string; category: Link | null; price: Figure; sku: Figure | null; blurb: string | null; promises: BenefitItem[]; t: Words<never> };
  "product.details": { text: Rich; specs: SpecItem[]; promises: BenefitItem[]; more: RouteId; t: Words<"details" | "specs" | "shipping"> };
  "product.related": { items: CardItem[]; t: Words<"title"> };
}

export type SlotId = keyof SlotProps;

export const SLOT_IDS = ["header", "announcement", "home.hero", "home.new", "home.featured", "home.categories", "home.benefits", "home.story", "product.card", "footer", "page.text", "product.info", "product.details", "product.related"] as const satisfies readonly SlotId[];

/**
 * The shop's own controls a skin may place in a slot but never change: each
 * is drawn by the shop (`hosts.tsx`), and its pop-ups (the menu sheet, the
 * basket drawer, the sign-in sheet) draw outside every slot. `news` may be
 * drawn as off.
 */
export const HOST_IDS = ["search", "basket", "account", "menu", "nav", "theme", "language", "news", "gallery", "buy", "stock", "rating", "legal"] as const;
export type HostId = (typeof HOST_IDS)[number];

/** Which hosts each slot may place, as the contract lists them. */
export const SLOT_HOSTS: Partial<Record<SlotId, readonly HostId[]>> = {
  header: ["search", "basket", "account", "menu", "nav"],
  footer: ["news", "language", "theme", "legal"],
  "product.info": ["gallery", "buy", "stock", "rating"],
};

/** Screens where only these slots draw (the rules screens, N4; the checkout among them since contract 1.3). */
export const RULES_SLOTS = ["header", "announcement", "footer"] as const satisfies readonly SlotId[];
