/**
 * What the shop's pages ask of Adminium, and the shapes it answers in.
 *
 * The pages never work a figure out: a price is the variant's own, a basket's
 * and a checkout's figures a dry run of the order, a total the row the order
 * wrote, a ships-by and an arrival window the dates Adminium stamped or
 * estimated. Money stays the decimal Adminium sent ("189.00", or 189) until it
 * is formatted.
 */
import type { PageEntry, ServedPage } from "./pages-read.ts";
import type { VisitChoiceClient } from "@adminiumjs/skin-kit/visits";
import type { Target } from "./skin/props.ts";
import type { AfterPort } from "./after-port.ts";
import type { MyPoints, PointsAct, PointsProgram } from "../points.ts";
import type { TaxMode } from "../vat.ts";
import type { ShippedTag } from "../i18n/locales.ts";

import type { RvMode, RvOpen, RvSent, RvSource, RvTaken } from "../reviews-module/index.ts";

export type Id = string | number;
export type Row = Record<string, unknown>;

export interface Category {
  id: Id;
  name: string;
  slug: string;
  icon: string | null;
  position: number;
  /** How many products are on sale in it, as Adminium counts them. */
  count: number;
  /** Its tile's photo as an address the shop can load, or null without one. */
  pictureUrl: string | null;
}

/** A spec row as the shop typed it ("Fabric", "3-layer nylon"). */
export type Spec = [string, string];

export interface Product {
  id: Id;
  name: string;
  slug: string;
  categoryId: Id | null;
  categoryName: string;
  price: string;
  blurb: string | null;
  description: string | null;
  specs: Spec[];
  sizeGuideId: Id | null;
  /** What its size is called on the page ("Size", "US size"). */
  sizeName: string | null;
  featured: boolean;
  /** New this season until this day (`YYYY-MM-DD`), or null. */
  newUntil: string | null;
  createdAt: string | null;
  variantsCount: number;
  /**
   * The buyer's own words printed on it (a name on a sleeve): how many characters at most, what the page asks for
   * and a hint under it. Null or absent: it takes none.
   */
  lettering?: { max: number; prompt: string | null; hint: string | null } | null;
}

export interface Variant {
  id: Id;
  productId: Id;
  colourId: Id | null;
  sizeId: Id | null;
  colourCode: string | null;
  sizeCode: string | null;
  colourLabel: string | null;
  sizeLabel: string | null;
  sku: string;
  /** What it costs more than the product, as the shop set it. */
  priceDelta: string;
  /** Its own price, as Adminium worked it out. */
  price: string;
  /** Marked sold out by hand, for a variant no stock item counts (STK-5). */
  soldOut: boolean;
}

export interface OptionValue {
  id: Id;
  productId: Id;
  kind: "colour" | "size";
  code: string;
  label: string;
  hex: string | null;
  position: number;
}

export interface Picture {
  id: Id;
  productId: Id;
  colourId: Id | null;
  url: string | null;
  alt: string | null;
}

export interface SizeGuide {
  id: Id;
  name: string;
  columns: string[];
  rows: string[][];
  note: string | null;
}

export interface Region {
  id: Id;
  code: string;
  name: string;
  zoneId: Id | null;
  taxRate: string;
  /** The country it is in (ISO 3166-1 alpha-2): its own, or the shop's when it names none. */
  country: string;
}

export interface Zone {
  id: Id;
  code: string;
  label: string;
}

export interface ShippingService {
  id: Id;
  code: string;
  label: string;
  transitMin: number | null;
  transitMax: number | null;
  position: number;
}

/** A service's price to one zone, and the goods it is free from. */
export interface ShippingOffer {
  id: Id;
  serviceId: Id;
  zoneId: Id;
  price: string;
  freeFrom: string | null;
  serviceLabel: string;
  transitMin: number | null;
  transitMax: number | null;
  /** Collected at the shop, not sent: the checkout asks for no address, and for a phone number. */
  pickup: boolean;
  /** Where and when to collect it, as the shop wrote it. */
  pickupNote: string | null;
  /** A guest may order with this service and no e-mail address. */
  emailOptional: boolean;
  /** Brought by the shop's own van: the checkout says the van's next day, not a parcel's window. */
  ownVan: boolean;
}

export interface Closure {
  id: Id;
  from: string;
  to: string;
  reason: string | null;
}

export interface GiftAmount {
  id: Id;
  amount: string;
  position: number;
}

/** The shop's public face, as its owner typed it in Settings. */
export interface ShopSettings {
  name: string;
  email: string | null;
  phone: string | null;
  addressLine1: string | null;
  addressLine2: string | null;
  city: string | null;
  stateCode: string | null;
  zip: string | null;
  takingOrders: boolean;
  /** A guest may order goods with no e-mail address, whatever the service. */
  emailOptional: boolean;
  payHoldMinutes: number | null;
  transferOn: boolean;
  transferDays: number | null;
  returnDays: number | null;
  refundShippingFaulty: boolean;
  maxPieces: number | null;
  promises: string[];
  about: string | null;
  privacy: string | null;
  terms: string | null;
  /** OS-L: whether the EU parts show (Adminium's `eu_on`: the shop's switch, or its country), and its other legal texts. */
  euOn: boolean;
  legalNotice: string | null;
  /** The shipping page's own words (`shipping_text`, `returns_text`): set, each replaces what the page says itself. */
  shippingText: string | null;
  returnsText: string | null;
  withdrawalInfo: string | null;
  reviewLink: string | null;
  /** Plan 91: whether the shop shows its reviews (`reviews_public`): off, no block, no reviews page, no rating. */
  reviewsPublic: boolean;
  /** Plan 91: whether the shop e-mails a review request after an order (`reviews_on`): the checkout's box shows with it. */
  reviewsOn: boolean;
  /** How a new review goes out (`reviews_publish`): what the review page promises. A row a release behind: `check`. */
  reviewsPublish: RvMode;
  /** The shop's logo as a picture address the shop can load; null without one. */
  logoUrl: string | null;
  /** The browser tab's icon as a picture address, or null without one (the tab then shows the logo). */
  tabIconUrl: string | null;
  homeTitle: string | null;
  homeSub: string | null;
  /**
   * The shop's one language (one of the eight it ships, as its setting offers them), or null for each shopper's own:
   * set, the shop is always in it and offers no language menu.
   */
  shopLanguage: ShippedTag | null;
  /** The line above the header: shown only while on and worded; its link checked (a route id, https: or mailto:), else none. */
  announcement: { on: boolean; text: string | null; link: Target | null };
  /** The built-in skin the owner chose (`skin`), as typed; `skinOf` reads it (an unknown or empty one is Outfitter). */
  skin: string | null;
  /**
   * The owner's look as the row keeps it (`theme.ts` `LOOK_COLUMNS`: the skin, the theme layer's columns and the
   * announcement's), unread: the shop reads it through `theme.ts`, with a skin preview's values over it while the tab
   * is one (`preview.ts`). A column an install a release behind does not have is absent.
   */
  look: Readonly<Record<string, unknown>>;
  /** The home page's two pictures (`hero_picture`, `story_picture`) as addresses the shop can load; null without one. */
  heroPictureUrl: string | null;
  storyPictureUrl: string | null;
  /** The shop's own country (ISO 3166-1 alpha-2): "US" for a shop that never said. */
  homeCountry: string;
  /** Sales tax added at checkout, or prices that include VAT at `vatRate`. */
  taxMode: TaxMode;
  vatRate: string | null;
}

/** What every page reads once: the shop's settings and the rows it ships and prices by. */
export interface ShopBase {
  settings: ShopSettings;
  categories: Category[];
  regions: Region[];
  zones: Zone[];
  services: ShippingService[];
  offers: ShippingOffer[];
  closures: Closure[];
  giftAmounts: GiftAmount[];
  sizeGuides: SizeGuide[];
  /** Every colour and size the shop makes, for the listing's filters. */
  facets: OptionValue[];
  /** Adminium's legal texts for this install (0.3.86): the version shown and the business; absent before it is read. */
  legal?: ShopLegal;
}

/** The legal texts the shop shows, as Adminium keeps them for the install (`legal-texts.ts`). */
export interface ShopLegal {
  /** The version shown: Adminium's newest published one; null while none is (the settings texts are shown then). */
  version: number | null;
  /** The business named on them: the owner's in Studio, else the shop's settings; null where Adminium names none. */
  identity: { name: string; address: string | null; email: string | null; phone: string | null } | null;
}

/** The server's zone, money and clock, from its config. */
export interface ShopConfig {
  timezone: string;
  currency: string | null;
  /** Adminium's clock when the shop loaded (ISO). */
  now: string | null;
}

export type SortKey = "featured" | "newest" | "low" | "high" | "name";

/** What a shopper asks of the product list. Adminium filters, searches, sorts, counts and pages it. */
export interface ProductQuery {
  categoryId?: Id | null;
  colour?: string | null;
  size?: string | null;
  /** Price from, as a decimal. */
  priceMin?: string | null;
  /** Price up to, as a decimal. */
  priceMax?: string | null;
  featured?: boolean;
  q?: string | null;
  sort?: SortKey;
  limit?: number;
  cursor?: string | null;
}

export interface ProductPage {
  products: Product[];
  next: string | null;
  /** How many match, on the first page only: up to 1,000, `atLeast` past that. */
  count: { rows: number; atLeast: boolean } | null;
}

/** Everything a product's page shows beside the product. */
export interface ProductDetail {
  variants: Variant[];
  options: OptionValue[];
  pictures: Picture[];
}

/** Inventory's words for one variant: in, low (with how many are left where the shop shows it) or out. */
export interface StockWord {
  state: "in" | "low" | "out";
  left: number | null;
}

export interface Review {
  id: Id;
  stars: number;
  title: string | null;
  body: string | null;
  name: string | null;
  at: string | null;
}

/** A product's published reviews and their totals, all Adminium's; null when reviews are off. */
export interface Reviews {
  count: number;
  /** The average to one decimal, as text ("4.0"), worked out from Adminium's sum and count. */
  sum: number;
  bars: [number, number, number, number, number];
  list: Review[];
}

export type OrderKind = "goods" | "gift";
export type PayMethod = "online" | "transfer";

/** One line of an order as the page sends it. */
export interface LineValues {
  variant_id: Id;
  qty: number;
  /** The buyer's words, cleaned (`lettering.ts`); absent on a line without them. */
  lettering?: string;
}

export interface GiftValues {
  amount_id: Id;
  to_name?: string;
  to_email: string;
  message?: string;
}

/** An order as the page sends it: the shopper's values, its lines, gift cards, typed codes and a gift card paying. */
export interface OrderBody {
  values: Row;
  children: {
    order_lines?: { values: LineValues }[];
    gift_lines?: { values: GiftValues }[];
    order_codes?: { values: { typed: string } }[];
    payments?: { values: { card_code: string } }[];
  };
}

/** One reduction as Adminium named it. */
export interface Applied {
  line: string | null;
  name: string;
  kind: string;
  amount: string;
  typed: boolean;
  codeLast4?: string;
}

/** What an add-on ledger says of the order (stock, a gift card). */
export interface Posting {
  ledger: string;
  state: "ok" | "refused" | "unavailable";
  reason?: string;
  line?: number;
  left?: string;
  path?: (string | number)[];
}

/** What a dry run answers: every figure the save would write, nothing kept. */
export interface Quote {
  order: Row;
  lines: Row[];
  gifts: Row[];
  applied: Applied[];
  postings: Posting[];
  /** What a gift card takes, and what is still to pay. */
  payment: { amount: string; due: string } | null;
}

/** An order placed: its figures, its own link and where to pay it. */
export interface Placed extends Quote {
  replayed: boolean;
  link: { token: string } | null;
  payUrl: string | null;
}

/** Whether the shop takes payments online right now; `test` while someone who manages payments rehearses here. */
export interface PayOffer {
  online: boolean;
  test: boolean;
}

export type PayState = "none" | "open" | "confirming" | "paid" | "failed" | "expired";

/** Paying for an order online: never a card field; the amount is always the order's. */
export interface ShopPayments {
  /** Never throws: no answer is "not now". */
  available(): Promise<PayOffer>;
  /** The order's pay link, through the session that reads it (its own link's, or the shopper's sign-in). */
  start(via: "link" | "mine", orderId: Id): Promise<string>;
  /** How the order's newest online payment stands. */
  state(via: "link" | "mine", orderId: Id): Promise<PayState>;
  /** An order with nothing left to pay (a gift card, points, a voucher or a code took care of it) is paid: the customer's own move. */
  covered(via: "link" | "mine", orderId: Id): Promise<Row>;
}

/** OS-L: what "Cancel a contract" sends, as the customer typed it. */
export interface WithdrawalValues {
  name: string;
  order_ref: string;
  scope: "all" | "some";
  which?: string;
  email: string;
  language: string;
}

/** OS-L: what Adminium answers: the reference and the moment it received it, nothing about any order. */
export interface WithdrawalReceipt {
  number: string | null;
  receivedAt: string | null;
}

/**
 * What a newsletter yes became: `waiting` while it counts only once the person confirms it from the mail Adminium
 * sends them (the sign-up's `news` stays off until the click); otherwise it counted at once. The same for any address:
 * whether a yes waits is the shop's, by its country, never the address's.
 */
export interface NewsSaid {
  waiting: boolean;
}

/** A refusal, as the pages read it. */
export interface Refused {
  code: string;
  status: number;
  column: string | null;
  child: string | null;
  index: number | null;
  reason: string | null;
  /** On a changed price: the figures the save came to. */
  changed: { total: string | null; lines: Row[] } | null;
  /** Seconds to wait before asking again (a rate limit, a code asked too soon). */
  retryAfter: number | null;
  params: Row;
}

/** A refusal is a thrown `ShopError`; anything else is a failure to reach Adminium. */
export class ShopError extends Error {
  readonly refused: Refused;
  constructor(refused: Refused, message: string) {
    super(message);
    this.name = "ShopError";
    this.refused = refused;
  }
}

export const isShopError = (error: unknown): error is ShopError => error instanceof ShopError;

/** The shop's door: everything the pages ask of Adminium, through the shop's own key. */
/**
 * Which of the install's customer surfaces this shop is drawn on, as Adminium
 * hands it in `surface-config.json` (0.3.83): `main` is the shop's own and
 * the default; another is one the owner added (a members' shop on its own
 * domain).
 */
export interface ShopSurface {
  id: string;
  /** The owner's name for it; null for `main`, which is the app's own. */
  name: string | null;
  /** Who may open it: anyone, a customer who signs in, or the customers the shop invited. */
  audience: "open" | "signed-in" | "group";
  /** False while the owner has it switched off: only the legal pages and "Cancel a contract" answer. */
  open: boolean;
  /** The domain its e-mail links name, or null where it has none. */
  primary: string | null;
}

/**
 * Why Adminium keeps the shop from this visitor, as its public API refuses
 * (`SURFACE_SIGN_IN_REQUIRED`, `SURFACE_NOT_MEMBER`, `SURFACE_CLOSED`): they
 * must sign in, they signed in with an address the shop has not invited, or
 * the surface is switched off.
 */
export type SurfaceGate = "sign-in" | "not-member" | "closed";

/** The points program and a customer's own points, through the entries Offers & gift cards adds to the shop's key. */
export interface PointsDoor {
  /** The program as anyone may read it; null while there is none (Offers not in use, points off, not carried over yet). Never throws. */
  program(): Promise<PointsProgram | null>;
  /** The signed-in customer's own points; `today` is the shop's day. */
  mine(program: PointsProgram, today: string): Promise<MyPoints>;
  /** They join, swap, undo a swap or leave; `clientKey` keeps a press from counting twice. */
  act(act: PointsAct, clientKey: string): Promise<void>;
}

export interface ShopPort {
  config(): Promise<ShopConfig>;
  base(): Promise<ShopBase>;
  products(query: ProductQuery): Promise<ProductPage>;
  productBySlug(slug: string): Promise<Product | null>;
  detail(productId: Id): Promise<ProductDetail>;
  /** Variants by id (a basket's lines), each with its product's id. */
  variantsByIds(ids: readonly Id[]): Promise<Variant[]>;
  /** The variants of several products at once (a page of cards). */
  variantsOf(productIds: readonly Id[]): Promise<Variant[]>;
  /** The colours of several products at once: what a card is tinted by. */
  coloursOf(productIds: readonly Id[]): Promise<OptionValue[]>;
  /** The pictures of several products at once, in their order: a card shows its product's first. */
  picturesOf(productIds: readonly Id[]): Promise<Picture[]>;
  /** Inventory's words for each variant asked, by its id. */
  stock(variantIds: readonly Id[]): Promise<Record<string, StockWord>>;
  /** A product's published reviews and totals; null while reviews are off. */
  reviews(productId: Id): Promise<Reviews | null>;
  /** Plan 91: the shop's published reviews as the reviews module reads them (the block, the full page). One per door. */
  reviewSource(): RvSource;
  /** A review mail's link (`/review#<token>`): what it is for, or a throw for one that no longer works. */
  readReviewLink(token: string): Promise<RvOpen>;
  /** The review sent through that link. */
  sendReviewLink(token: string, review: RvSent): Promise<RvTaken>;
  /** A dry run of the order through the door open for it. */
  quote(kind: OrderKind, pay: PayMethod, body: OrderBody): Promise<Quote>;
  /** The order, saved once, at the total the shopper was shown. */
  place(kind: OrderKind, pay: PayMethod, body: OrderBody, clientKey: string, expectTotal: string): Promise<Placed>;
  payments(): ShopPayments;
  /** A signed-in customer's points, kept by Offers & gift cards. Absent: a shop with none. */
  points?(): PointsDoor;
  /** "Tell me when it's back", for a signed-in customer. */
  restock(variantId: Id): Promise<void>;
  /**
   * The newsletter box: a customer found or made, with their yes. `waiting` when the yes counts only once the person
   * presses Confirm in the mail Adminium sends them (double opt-in, where the shop is in the EU or the EEA).
   */
  newsSignup(email: string, language: string, clientKey: string): Promise<NewsSaid>;
  /** A message to the shop. */
  enquiry(values: Row, clientKey: string): Promise<void>;
  /** OS-L: "Cancel a contract", as typed. No lookup: the answer is the same whatever was typed. */
  withdraw(values: WithdrawalValues, clientKey: string): Promise<WithdrawalReceipt>;
  /** A gift card's balance by its code; null when no card answers to it. */
  giftCard(code: string): Promise<{ balance: string; status: string; expiresOn: string | null } | null>;
  /** Which of the shop's add-ons are installed and on for it, as Adminium serves them. */
  features(): ShopFeatures;
  /** The pages after an order: signing in, an order by its link, the account, returns and reviews. */
  after(): AfterPort;
  /** The customer surface the shop is drawn on; null (or absent) where Adminium names none (before 0.3.83, a build of its own). */
  surface?(): ShopSurface | null;
  /**
   * What every surface keeps open, read when the shop itself is not: the shop's settings (its name, its look, its
   * legal texts), so its legal pages draw beside "closed" or "sign in". Every other list is empty. Absent: none.
   */
  essentials?(): Promise<ShopBase>;
  /**
   * Adminium's legal texts read again (a new version was published while the shopper ordered): the base's texts and
   * `legal` as they are now. Absent: a shop with no legal texts kept by Adminium.
   */
  rereadLegal?(base: ShopBase): Promise<ShopBase>;
  /** Told whenever Adminium refuses a request for the surface's own reason; null stops telling. */
  onSurfaceRefused?(listener: ((gate: SurfaceGate) => void) | null): void;
  /**
   * The shopper is shown one of the shop's screens, by the name the manifest's customer `routes` give it, for the
   * owner's Visitors tab (Adminium 0.3.98). Adminium decides whether it is counted; nothing waits for it, nothing
   * throws. Absent (the demo): nothing is sent.
   */
  seen?(screen: string): void;
  /**
   * The shopper opened a product's page: its one row is read, which is what Adminium counts as a look at it (a list,
   * the page's read by slug among them, never is). Its answer is not needed; nothing throws. Absent (the demo): nothing.
   */
  looked?(productId: Id): void;
  /**
   * The client the visit banner asks and answers (`VisitBanner`, Adminium 0.3.98): what this browser said and is
   * asked here, in the server's words. The same one on every call. Null or absent (the demo): no banner is drawn.
   */
  visits?(): VisitChoiceClient | null;
  /**
   * The owner's live Landing pages (`pages-read.ts`), in Adminium's order: none where Adminium serves none to this
   * install (no Landing pages add-on, a surface that keeps visitors out, an older Adminium). Never throws. Absent: none.
   */
  landingPages?(): Promise<PageEntry[]>;
  /** One live Landing page by its address; null for a draft, a page switched off and one never made alike. Never throws. */
  landingPage?(address: string): Promise<ServedPage | null>;
}

/** The add-ons the shop's pages change with: Forms makes the newsletter's confirm mail, Offers the codes and gift cards, Inventory the stock words. */
export interface ShopFeatures {
  forms: boolean;
  offers: boolean;
  inventory: boolean;
  /** The shop's own van can take an order: Deliveries is installed and switched on. */
  deliveries: boolean;
}
