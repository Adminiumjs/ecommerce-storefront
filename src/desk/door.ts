/**
 * The desk's door into Adminium: what the staff screens read and the writes
 * they make, whichever Adminium answers (the real one over the signed-in
 * person's session, or a test's stand-in). Screens never reach past it.
 *
 * Every figure the screens show is a stored column Adminium worked out: an
 * order's goods, discount, shipping, tax and total, what was paid and given
 * back, a return's refund, a variant's price, a stock point's on-hand. The
 * door hands rows back as the API answers them and never adds a figure of
 * its own.
 */
import type { CustomerPoints } from "../points.ts";
import type { RvHold, RvReason } from "../reviews-module/index.ts";
import type { EngineCarrier } from "../add-ons/vendor/host/engine-carrier.ts";
import type { Id, Row } from "./wire.ts";
import type { AddOnRegistry } from "../add-ons/host.ts";

/** The app's tables, by the names the manifest gives them. */
export type Table =
  | "settings"
  | "categories"
  | "size_guides"
  | "products"
  | "option_values"
  | "product_pictures"
  | "variants"
  | "zones"
  | "regions"
  | "shipping_services"
  | "shipping_offers"
  | "closures"
  | "customers"
  | "orders"
  | "order_lines"
  | "gift_lines"
  | "order_codes"
  | "payments"
  | "payment_refunds"
  | "returns"
  | "return_lines"
  | "messages"
  // OS-L: "Cancel a contract", as typed
  | "withdrawals"
  | "points_rules";

export type Action = "read" | "create" | "update" | "delete";

/** The person signed in: their name, and what the app's roles let them do. */
export interface Person {
  name: string;
  /** The app's roles they hold, by the manifest's key (`owner`, `packer`). */
  roles: string[];
  /** Whether they may do this to the app's table; true when the server does not say. */
  can(table: Table, action: Action): boolean;
}

/** Whether the app takes payments, and what this person may do with them (the staff config's `payments`). */
export interface StaffPayments {
  on: boolean;
  online: boolean;
  test: boolean;
  refund: boolean;
}

/** Inventory's rows for the shop's variants, read as the person's role may; null when Inventory is not on or not readable. */
export interface StockRows {
  items: Row[];
  links: Row[];
  places: Row[];
  points: Row[];
}

/** Forms & surveys' reviews of the shop's lines, read through the owner's grant; null for anyone else or without Forms. */
export interface ReviewRows {
  reviews: Row[];
  totals: Row[];
  /**
   * Why each review waits, as Adminium's filter found it (codes only), by the review's id: only for a review it keeps a
   * note of (one taken before Adminium 0.4.0-rc.5 has none). Absent where nothing says.
   */
  holds?: Record<string, RvHold>;
}

/** Everything the desk's screens read, at one moment. */
export interface DeskData {
  settings: Row | null;
  categories: Row[];
  sizeGuides: Row[];
  products: Row[];
  optionValues: Row[];
  pictures: Row[];
  variants: Row[];
  zones: Row[];
  regions: Row[];
  services: Row[];
  offers: Row[];
  closures: Row[];
  /** Empty for a role that reads none (the packer). */
  customers: Row[];
  orders: Row[];
  lines: Row[];
  giftLines: Row[];
  codes: Row[];
  payments: Row[];
  refunds: Row[];
  returns: Row[];
  returnLines: Row[];
  messages: Row[];
  /** OS-L: every "Cancel a contract" sent, newest first; empty for a role that reads none (the packer). */
  withdrawals: Row[];
  stock: StockRows | null;
  reviews: ReviewRows | null;
  /** Gift cards printed in batches (Offers & gift cards), as the person's role reads them; null without them. */
  cards?: CardRows | null;
  /**
   * What this install's legal texts still need, as Adminium keeps them (0.3.86, `/api/v1/legal/needs`): absent where
   * the desk reads them from the shop's own settings (the demo, a test).
   */
  legalNeeds?: LegalNeed[];
}

/** The skin package the shop wears: its name, and whether the server's admin chose it for every shop. */
export interface SkinPackage {
  name: string;
  server: boolean;
}

/** The Landing pages add-ons attached to this install and their pages (engine 0.3.91, `GET /api/v1/apps/:key/landing-pages`). */
export interface StaffLandingPages {
  /** Each attached Landing pages add-on; `href` is its editor's list in the dashboard, or null. */
  addOns: { key: string; address: string; name: string; href: string | null }[];
  pages: StaffLandingPage[];
}

/** One page, never its content. */
export interface StaffLandingPage {
  addOn: string;
  key: string;
  title: string;
  /** Its address in the shop (`pages/<address>`); null when it has none. */
  address: string | null;
  /** `draft`, `live` or `off`. */
  state: string;
  /** The Landing pages editor on this page, a dashboard path; null when this person cannot open it there. */
  href: string | null;
}

/** One thing the install's legal texts still need: a text, the business named on them, or the earlier texts copied in. */
export type LegalNeed = "legalNotice" | "privacy" | "terms" | "withdrawal" | "identity" | "import";

/** Offers' printed gift cards: the batches, newest first, and their cards. */
export interface CardRows {
  batches: Row[];
  cards: Row[];
  /** Whether this person reads the cards' codes, and so may print a batch or a card again. */
  readsCodes: boolean;
}

/** A batch of printed gift cards, as the screen asks for one. */
export interface BatchAsked {
  count: number;
  amount: string;
  /** Paid already (each card carries its value at once), or each one activated when it is sold. */
  active: boolean;
  paidBy: "cash" | "card" | "other" | null;
  note: string | null;
}

/** The desk's facts that are not rows: its zone, money, add-ons and the app's own settings. */
export interface DeskFacts {
  zone: string;
  currency: string;
  /** The add-ons attached and switched on, by key. */
  addOns: string[];
  /** The version of each of them, where Adminium says it. */
  addOnVersions?: Record<string, string>;
  /** Each attached add-on's settings that Adminium hands a browser (never a secret), by key. */
  addOnSettings: Record<string, Record<string, unknown>>;
  /** The app's own settings (`ship_days`, `cutoff`), as the staff config says them. */
  appSettings: Record<string, unknown>;
  /** The connection the app's tables are in. */
  connectionId: string | null;
}

/** One online payment as Adminium's Payment panel shows it to this person. */
export interface PanelPayment {
  amount: string;
  method: string;
  provider: string | null;
  test: boolean;
  paidOn: string;
  /** What may still be refunded online. */
  refundable: string;
  refundRefusal: string | null;
}

/** An order's Payment panel (plan 72), as Adminium answers it to this person; null when it shows none (the packer). */
export interface PaymentPanel {
  currency: string;
  total: string;
  due: string;
  paid: string;
  /** May refund online payments: a signed-in person holding the refund right. Read, never the role's name. */
  mayRefund: boolean;
  /** A payment can be recorded by hand now. */
  mayRecord: boolean;
  /** A payment on its way (the customer is on the pay page). */
  waiting: boolean;
  payments: PanelPayment[];
}

/** A document drawn for one of the app's rows: where its print copy is. */
export interface Drawn {
  contentUrl: string;
  printUrl: string | null;
}

/** The shop's Ship from, as a form sends it. */
export interface ShipFromValues {
  name?: string;
  lines?: string[];
  city?: string;
  region?: string;
  postcode?: string;
  country?: string;
  phone?: string;
  email?: string;
}

/** What someone who manages shipping reads of this app's set-up. */
export interface ShippingStatus {
  carriers: { key: string; name: string }[];
  activeCarrier: string | null;
  shipFrom: ShipFromValues | null;
  shipFromMissing: string[];
}

/**
 * An order taken at the counter or a stall, the buyer there in person, paid in cash: what they took, who they are
 * (a name; an e-mail and a phone only if they give them), and how it reaches them.
 */
export interface CounterSale {
  lines: { variantId: Id; qty: number; lettering: string | null }[];
  name: string;
  email: string | null;
  phone: string | null;
  /** The language its e-mails (if any) and its receipt are written in. */
  language: string;
  /** `now`: handed over at once; `later`: collected later; `ship`: sent by parcel to the address. */
  delivery: "now" | "later" | "ship";
  ship: { ship_name: string; address_line1: string; address_line2: string | null; zip: string; city: string; region_id: Id | null; offer_id: Id | null } | null;
  note: string | null;
  /**
   * Plan 91: staff read the buyer the review e-mail's sentence and ticked it (`told_reviews`). Only then is a
   * counter sale asked for a review, and only for one of the shop's customers: Adminium sends a review link only to
   * the address on the reviewer's own customer row.
   */
  toldReviews: boolean;
  /** The shop's customer whose e-mail address was typed, linked to the sale when the tick is set; else null. */
  customerId: Id | null;
  /** One per sale, minted when the screen opens it: sent again after a reply that never came, it makes no second order. */
  key: string;
}

/** What Adminium works out for a sale before it is made: the figures the buyer pays. */
export interface CounterQuote {
  goods: string;
  discount: string;
  shipping: string;
  tax: string;
  vat: string | null;
  total: string;
}

export interface DeskDoor {
  who(): Person;
  facts(): DeskFacts;
  /** The server's clock, as epoch ms. */
  now(): number;
  payments(): StaffPayments | null;
  /** The add-ons' client halves the desk's slots draw (DHL's dispatch flow). Asked only once a screen needs one. */
  addOnRegistry(): Promise<AddOnRegistry>;
  /** Adminium's shipping routes for this app; absent in the demo, null with no carrier attached. */
  shippingClient?(): EngineCarrier | null;
  /** Refused unless this person manages shipping. */
  shippingStatus?(): Promise<ShippingStatus>;
  saveShipFrom?(values: ShipFromValues): Promise<ShippingStatus>;
  signOut?(): Promise<void>;
  /**
   * The person's own language or light/dark, kept in Adminium (their account's
   * settings), so the dashboard and every app's screens open the same way.
   * Absent where there is no account to keep it (the demo).
   */
  savePrefs?(prefs: { locale?: string; theme?: "system" | "light" | "dark" }): Promise<void>;
  load(): Promise<DeskData>;
  /**
   * Keeps the points program's rules, as Offers & gift cards has them, in the shop's own row, where its pages may read
   * them. Absent in the demo; nothing for a role that may not write the row.
   */
  carryPoints?(): Promise<void>;
  /** Points are on in Offers & gift cards, and the shop waits for the owner's desk to carry the rules: said to who may not. */
  pointsWait?(): Promise<boolean>;
  /** The points of whoever has this address; null for nobody, or while the shop has no program. */
  customerPoints?(email: string): Promise<CustomerPoints | null>;

  /** An order along its states, from the one the screen saw: a row that moved on since is refused. */
  moveOrder(order: Row, to: string, values?: Record<string, unknown>): Promise<Row>;
  /** An order's own columns that are not its state: the staff note, the carrier and tracking. */
  saveOrder(order: Row, values: Record<string, unknown>): Promise<Row>;
  /** The order's Payment panel as Adminium answers it to this person. */
  panel(order: Row): Promise<PaymentPanel | null>;
  /** A batch of gift cards made, all or none; `print` is the one print its maker may make of it without reading codes. */
  makeCards?(asked: BatchAsked): Promise<{ batch: Row; print: string | null }>;
  /** A printed card sold: activated by its code as typed or scanned, for the value it carries. Answers its label and amount. */
  activateCard?(code: string, paidBy: "cash" | "card" | "other"): Promise<Row>;
  /** Where to print a batch's sheet (with its one print, or again for someone who reads codes), or one card of it. */
  printCards?(what: { batchId: Id; once: string | null } | { cardId: Id; position: number }): Promise<string>;
  /** A sale at the counter, priced by Adminium and kept nowhere. */
  quoteSale?(sale: CounterSale): Promise<CounterQuote>;
  /**
   * A sale at the counter made: the order, its lines and the cash paid for it in one save (refused unless it still
   * comes to `total`), then paid, and handed over when the buyer takes it now. Answers the order as it ends.
   */
  sell?(sale: CounterSale, total: string): Promise<Row>;
  /** "Mark as paid": a bank transfer the owner records, as a `payments` row of method `transfer`. */
  recordTransfer(input: { order: Row; amount: string; paidOn: string; note: string | null; key: string }): Promise<Row>;
  /** Money given back for one payment: a `payment_refunds` row Adminium sends through the way it came. */
  refund(input: { payment: Row; amount: string; reason: string; returnId?: Id | null; key: string }): Promise<Row>;
  /** An e-mail the outbox sent, queued again (the outbox's own "send it again"). */
  resend(message: Row): Promise<Row>;

  /** A return along its states, from the one the screen saw. */
  moveReturn(ret: Row, to: string, values?: Record<string, unknown>): Promise<Row>;
  /** A return's own columns that are not its state: the shipping it gives back. */
  saveReturn(ret: Row, values: Record<string, unknown>): Promise<Row>;
  /**
   * The owner's change of the words printed on a line, on the customer's word: the line's words and why, then the order
   * stamped, which sends the customer the "words changed" e-mail. What was ordered stays on the line.
   */
  changeWords(order: Row, line: Row, values: { lettering: string; lettering_change_reason: string }): Promise<Row>;
  /** A returned piece's own columns: whether it goes back in stock, freed by a decline. */
  saveReturnLine(line: Row, values: Record<string, unknown>): Promise<Row>;

  saveProduct(product: Row, values: Record<string, unknown>): Promise<Row>;
  /** A colour or a size of a product. */
  createOption(values: Record<string, unknown>): Promise<Row>;
  createVariant(values: Record<string, unknown>): Promise<Row>;
  saveVariant(variant: Row, values: Record<string, unknown>): Promise<Row>;

  /**
   * A product picture's file, uploaded for the pictures table's `picture` column and not yet written: the value to
   * write into the column (`ref`), and the file's name. Refused for a file the column does not take (PNG, JPEG or WebP
   * of up to 5 MB).
   */
  uploadProductPicture(file: File): Promise<{ ref: string; name: string }>;
  /** A `product_pictures` row: the product, its colour or none, the uploaded `picture`, what it shows and its place. */
  createPicture(values: Record<string, unknown>): Promise<Row>;
  /** A picture's own columns: another file, what it shows, its colour, its place. */
  savePicture(picture: Row, values: Record<string, unknown>): Promise<Row>;
  /** A picture taken off its product. */
  removePicture(picture: Row): Promise<void>;
  /**
   * An address an `<img>` shows a picture column's value by, read with this person's own session (a draft product's
   * pictures are not the shop's to serve); null when the value names nothing this person may read.
   */
  pictureSrc(value: string): Promise<string | null>;

  /** A review of Forms & surveys, moderated: published, hidden with a reason, or replied to. */
  saveReview(review: Row, values: Record<string, unknown>): Promise<Row>;
  /** A review deleted for good, with a reason from the fixed list (Adminium 0.4.0-rc.5): only the Super Admin and the Admin may. */
  deleteReview?(review: Row, reason: RvReason): Promise<void>;
  /** May this person delete a review: the bootstrap's `systemActions` holds `reviews.delete`. Discovery only. */
  mayDeleteReviews?(): Promise<boolean>;

  saveSettings(settings: Row, values: Record<string, unknown>): Promise<Row>;

  /** The shop beside the desk, where the Skin pane's Preview opens it; null where it can't be told. */
  customerAddress?(): string | null;
  /**
   * The skin package the shop wears, by its name (the customer `surface-config.json`); null for none. `server`: the
   * server's admin chose it for every shop (the skin entry's `"set": "server"`, Studio's every-install switch).
   */
  skinPackage?(): Promise<SkinPackage | null>;
  /** May this person open Studio › Skins (the bootstrap's `systemActions` holds `manifests.manage`)? Discovery only. */
  mayOpenStudioSkins?(): Promise<boolean>;
  /** This install's Landing pages, every state, with the dashboard's editor link where this person may open it (engine 0.3.91). */
  landingPages?(): Promise<StaffLandingPages>;
  /**
   * A picture for one of the settings row's picture columns, uploaded and not yet written: the value to write into
   * the column (`ref`), and the file's name. Refused for a file the column does not take.
   */
  uploadPicture?(column: string, file: File): Promise<{ ref: string; name: string }>;

  /** OS-L: a cancellation linked to an order, checked, or noted. What the customer typed is never written. */
  saveWithdrawal(withdrawal: Row, values: { order_id?: Id | null; checked?: boolean; staff_note?: string | null }): Promise<Row>;

  /** A document of a row the app declares (a packing slip), drawn by the add-on that draws it. */
  render(input: { kind: string; ref: Table; pk: Id }): Promise<Drawn>;
  /** Many print copies printed as one print job; false where this browser cannot. */
  printAll(urls: string[]): Promise<boolean>;
  /** A sign-in link e-mailed to a customer (Adminium's own e-mail-code sign-in). */
  sendSignInLink?(customer: Row): Promise<void>;
}
