/**
 * The shop's tables, as the manifest asks Adminium to make them.
 *
 * Every figure a shopper or the desk reads is decided here, by Adminium,
 * never by a page:
 *
 *   - a variant is one size and colour of a product that is made, with its
 *     own SKU; its price is the product's price plus its own difference, which
 *     only ever adds; its colour and size are rows of that product's own,
 *     held to it (`linkable.same`);
 *   - an order line names a variant still on sale and copies its price, SKU,
 *     names and weight when the order is written; the order adds its lines,
 *     takes off what Offers & gift cards decides, and adds the delivery price
 *     of the service and zone the shopper picked (nothing from its "free
 *     from" figure up) and the tax of the state it ships to, worked out once,
 *     on the goods after reductions, never on delivery;
 *   - an order's number runs without gaps, `NL-1001` and on, from the
 *     settings' first number and prefix;
 *   - an order paid online waits for its payment for a few minutes and is
 *     cancelled when it never comes; an order to be paid by bank transfer
 *     waits so many shipping days; a paid order ships by a date worked out
 *     from when it was paid, the cut-off and the shop's closures, and its
 *     stock stays held for 45 days from placing;
 *   - a return takes back no more than was bought less what other returns
 *     still hold, and its refund is what the customer paid for those pieces.
 *
 * Stock, codes and gift cards are the add-ons' (Inventory, Offers & gift
 * cards): the tables say what they hand each one, and when.
 */
import { withdrawalsTable } from "@adminiumjs/legal-kit/manifest";

import { BOOKS_COLUMNS, RECEIPT_COLUMNS } from "./sums.ts";
import { l, type Labels } from "./labels.ts";
import { KIND_NAMES } from "./outbox.ts";
import { CUTOFF, SHIP_DAYS, VAN_DAYS } from "./settings.ts";
import { DELIVERY_STATES, HEARD, STAGE, VAN_ADDRESS, VAN_RECEIPT } from "./van.ts";
import { HOW } from "../van.ts";
import { SKIN_IDS, SKIN_NAMES } from "../shop/looks/ids.ts";
import { FACE_IDS, FACES } from "../shop/looks/data.ts";

type Tone = "pos" | "warn" | "danger" | "info" | "neutral" | "accent";

export interface Column {
  ref: string;
  type: "int" | "text" | "decimal" | "money" | "bool" | "enum" | "date" | "timestamptz" | "fk" | "json";
  role?: "pk" | "created_at";
  semantic?: "name" | "email" | "image" | "money";
  nullable?: true;
  enum?: string[];
  references?: string;
  default?: string | number | boolean;
  maxLength?: number;
  unique?: true;
  index?: true;
  scale?: number | "currency";
  rules?: Record<string, unknown>;
  /** Kept off the dashboard's forms and lists. */
  hidden?: true;
  label?: Labels | Record<string, string>;
}

export interface Table {
  ref: string;
  label: Labels | Record<string, string>;
  labelPlural: Labels | Record<string, string>;
  keyField?: string;
  unique?: string[][];
  states?: Record<string, unknown>;
  adjust?: Record<string, unknown>;
  postings?: Record<string, unknown>[];
  review?: Record<string, unknown>;
  keep?: { law: "tax" | "health" | "contract" | "safety" };
  columns: Column[];
}

/** Whether an order is asked for a review (`orders.review_ask`): every condition, nested, since a formula has no "not". */
const REVIEW_ASK = {
  if: [
    { isNull: "review_ask_from" },
    0,
    {
      if: [
        { isNull: "customer_id" },
        0,
        {
          if: [
            { isNull: "line_id" },
            0,
            { if: [{ eq: ["no_review_request", true] }, 0, { if: [{ or: [{ eq: ["channel", "online"] }, { eq: ["told_reviews", true] }] }, 1, 0] }] },
          ],
        },
      ],
    },
  ],
};

// ── points, kept by Offers & gift cards ─────────────────────────────────────
//
// An order hands its points over once it has shipped or was handed over, and only when it was made while the shop's
// points were on (`points_on`, copied from the program's row as it is made). Until that row says so nothing is handed
// over at all: an Offers from before it kept points refuses every row that names them, and a parcel must never wait
// for an add-on.

/** 1 once the order is on its way or in the buyer's hands and was made while points were on; empty otherwise. */
const NO_POINTS = { div: [0, 0] };
const POINTS_ARE_DUE = { and: [{ or: [{ eq: ["status", "shipped"] }, { eq: ["status", "handed"] }] }, { eq: ["points_on", 1] }] };
//
// Offers takes the moment an order was made, and what of a refund is goods, from 1.0.62. An older one refuses a row that
// names either, so there are two postings of each: `points_rated` (copied from the program's row, which the desk marks
// once it sees that Offers) says which of the two a row goes by, and a shop updated before its Offers ships and refunds
// as it did.
const POINTS_DUE = { if: [{ eq: ["points_rated", 1] }, NO_POINTS, { if: [POINTS_ARE_DUE, 1, NO_POINTS] }] };
const POINTS_DUE_RATED = { if: [{ eq: ["points_rated", 1] }, { if: [POINTS_ARE_DUE, 1, NO_POINTS] }, NO_POINTS] };
const POINTS_BACK = { if: [{ eq: ["points_rated", 1] }, NO_POINTS, { if: [{ eq: ["points_on", 1] }, 1, NO_POINTS] }] };
const POINTS_BACK_GOODS = { if: [{ eq: ["points_rated", 1] }, { if: [{ eq: ["points_on", 1] }, 1, NO_POINTS] }, NO_POINTS] };
/** The add-on's answer to the program's row: which of the two postings a new row goes by. */
const RATED = { personal: false, default: { from: { table: "points_rules", column: "points_rated" } } };

/** The record of a sale and its money, kept for the tax years whoever asks to be forgotten. */
const KEPT_FOR_TAX = { law: "tax" } as const;

/** The most characters a product may let a buyer print (its own limit is at most this). */
export const LETTERING_MOST = 40;

// ── column makers ───────────────────────────────────────────────────────────

const id: Column = { ref: "id", type: "int", role: "pk" };
const opt = { nullable: true } as const;

function text(ref: string, maxLength: number, label: string, more: Partial<Column> = {}): Column {
  return { ref, type: "text", maxLength, label: l(label), ...more };
}
function int(ref: string, label: string, more: Partial<Column> = {}): Column {
  return { ref, type: "int", label: l(label), ...more };
}
function bool(ref: string, label: string, value: boolean): Column {
  return { ref, type: "bool", default: value, label: l(label) };
}
function fk(ref: string, references: string, label: string, more: Partial<Column> = {}): Column {
  return { ref, type: "fk", references, label: l(label), ...more };
}
function date(ref: string, label: string, more: Partial<Column> = {}): Column {
  return { ref, type: "date", label: l(label), ...more };
}
function at(ref: string, label: string, more: Partial<Column> = {}): Column {
  return { ref, type: "timestamptz", label: l(label), ...more };
}
/** A price somebody types: the shop's, in the connection's currency. */
function price(ref: string, label: string, more: Partial<Column> = {}): Column {
  return { ref, type: "decimal", scale: "currency", label: l(label), ...more };
}
/** Money Adminium works out: empty until it has what it needs. */
function money(ref: string, label: string, rules: Record<string, unknown>): Column {
  return { ref, type: "decimal", scale: "currency", nullable: true, label: l(label), rules };
}
/** Money somebody else decides (an add-on's answer, a payment), or nobody has yet. */
function amount(ref: string, label: string): Column {
  return { ref, type: "decimal", scale: "currency", nullable: true, label: l(label) };
}
/** A whole number Adminium works out. */
function figure(ref: string, label: string, rules: Record<string, unknown>): Column {
  return { ref, type: "int", nullable: true, label: l(label), rules };
}
/** A text Adminium copies or works out. */
function copied(ref: string, maxLength: number, label: string, rules: Record<string, unknown>): Column {
  return { ref, type: "text", maxLength, nullable: true, label: l(label), rules };
}
/** A json column the shop types: a list a page draws. */
function json(ref: string, label: string): Column {
  return { ref, type: "json", nullable: true, label: l(label) };
}
/** An enum, each value labelled, with tones where a list shows it as a chip. */
function choice(
  ref: string,
  label: string,
  values: Record<string, string>,
  more: Partial<Column> & { tones?: Record<string, Tone> } = {},
): Column {
  const { tones, rules, ...rest } = more;
  return {
    ref,
    type: "enum",
    enum: Object.keys(values),
    label: l(label),
    ...rest,
    rules: {
      ...rules,
      enumLabels: {
        labels: Object.fromEntries(Object.entries(values).map(([value, word]) => [value, l(word)])),
        ...(tones === undefined ? {} : { tones }),
      },
    },
  };
}
/** A row of an add-on's table, by its key. No database link: the add-on may be away, and its table with it. */
function link(ref: string, addOn: string, table: string, label: string, rules: Record<string, unknown> = {}): Column {
  return { ref, type: "int", nullable: true, label: l(label), rules: { addOnLink: { addOn, table }, ...rules } };
}
/** A picture somebody uploads for the row, shown on the shop where an entry says so. */
function picture(ref: string, label: string): Column {
  return { ref, type: "text", maxLength: 64, nullable: true, semantic: "image", label: l(label), rules: { file: { accept: ["png", "jpeg", "webp"], maxBytes: 5242880 }, personal: false } };
}
/** A copy kept with the row it is made from: written when the link is set, and again when the linked row changes. */
const follow = (via: string, from: string) => ({ copy: { via, from, mode: "always", follow: true } });
/** A copy taken once, when the link is set, and kept as it was: what an order was sold at. */
const frozen = (via: string, from: string) => ({ copy: { via, from, mode: "always" } });
const stamp = (set: unknown, on: unknown) => ({ stamp: { set, on } });
const onCreate = "create";
const onState = (column: string, ...values: string[]) => ({ column, values });
export const setting = (column: string) => ({ table: "settings", column });
const CLOSURES = { table: "closures", from: "from_date", to: "to_date", active: "active" };
const shipDays = (from: string, days: string | number) => ({ addWorkingDays: { from, days, weekdays: SHIP_DAYS, cutoff: CUTOFF, closures: CLOSURES } });
/** The same on the van's own days. */
const vanDays = (from: string, days: string | number) => ({ addWorkingDays: { from, days, weekdays: VAN_DAYS, closures: CLOSURES } });
const c0 = (column: string) => ({ coalesce: [column, 0] });
/** The order's total less what its payments hold: what `due` keeps, worked out from the row itself. */
const LEFT_TO_PAY = { sub: [c0("total"), c0("paid")] };
/** 1 once an order holds pieces and nothing of it is left to pay. */
const NOTHING_LEFT = { if: [{ gt: [LEFT_TO_PAY, 0] }, 0, { if: [{ gt: [c0("pieces"), 0] }, 1, 0] }] };
/** An order that holds pieces or gift cards: one staff write may begin empty. */
const HOLDS_SOMETHING = { or: [{ gt: [c0("pieces"), 0] }, { gt: [c0("gifts"), 0] }] };
/** Nothing, in a formula: a division by zero is empty. */
const NOTHING = { div: [0, 0] };
const BY_VAN = { eq: ["by_van", true] };
const stageIs = (...stages: number[]) => (stages.length === 1 ? { eq: ["delivery_stage", stages[0]!] } : { or: stages.map((stage) => ({ eq: ["delivery_stage", stage] })) });

/** The ends a customer's page tells apart: 1 for the first. One that was delivered in any other word came in part ("3/6"). */
export const DELIVERY_HOWS = ["door", "neighbour", "left", "counter", "nobody_there"] as const;
const IN_PART = { if: [stageIs(STAGE.delivered), { if: [{ isNull: "delivery_note" }, NOTHING, HOW.part] }, NOTHING] };
const DELIVERY_HOW = DELIVERY_HOWS.reduceRight<unknown>((rest, how, i) => ({ if: [{ eq: ["delivery_note", how] }, i + 1, rest] }), IN_PART);
/** Its stop was made and stands (one the office took out says 0): Deliveries writes to the customer. */
const VAN_TELLS = { if: [BY_VAN, { if: [{ isNull: VAN_RECEIPT }, NOTHING, { if: [stageIs(STAGE.stopped), NOTHING, 1] }] }, NOTHING] };
/** Until it has left; and one with the van, while the driver is not at its door: before, and after a failed try. */
const ADDRESS_OPEN = {
  if: [
    { or: ["shipped", "sent", "handed", "cancelled"].map((state) => ({ eq: ["status", state] })) },
    { if: [{ and: [{ eq: ["status", "shipped"] }, BY_VAN, stageIs(STAGE.waiting, STAGE.onVan, STAGE.failed)] }, 1, 0] },
    { if: [{ and: [{ eq: ["status", "packed"] }, BY_VAN, stageIs(STAGE.onWay, STAGE.delivered)] }, 0, 1] },
  ],
};
const IN_PERSON = { if: [{ or: [{ eq: ["pickup", true] }, { and: [BY_VAN, stageIs(STAGE.delivered)] }] }, 1, 0] };
/** A part of an order's address: changed only while `address_open` says so, by any writer. */
const whileOpen = { changes: [{ while: { column: "address_open", in: [1] } }] };

// ── the words the tables share ──────────────────────────────────────────────

/** The eight languages an order or a request may be written in, by their own names. */
export const LANGUAGES: Record<string, string> = {
  "en-US": "English",
  "de-DE": "Deutsch",
  "fr-FR": "Français",
  "da-DK": "Dansk",
  "cs-CZ": "Čeština",
  "ar-EG": "العربية",
  "zh-CN": "简体中文",
  "zh-TW": "繁體中文",
};

/** A language column: the e-mails read their language from it. */
function language(ref: string, more: Record<string, unknown> = {}): Column {
  return {
    ref,
    type: "text",
    maxLength: 16,
    nullable: true,
    label: l("Language"),
    rules: { options: { values: Object.entries(LANGUAGES).map(([value, label]) => ({ value, label })) }, ...more },
  };
}

/** Where an order is. A gift-cards-only order is `sent` once paid: there is nothing to pack. */
export const ORDER_STATES: Record<string, string> = {
  paying: "Being paid",
  awaiting_transfer: "Waiting for a bank transfer",
  paid: "Paid",
  packed: "Packed",
  shipped: "Shipped",
  sent: "Sent",
  // Given to the buyer in person: at the counter or the stall, or collected later. Never a parcel.
  handed: "Handed over",
  cancelled: "Cancelled",
};

/** The orders a code's "first order" and the customer's own counts read: every one that was paid. */
export const COUNTED = ["paid", "packed", "shipped", "sent", "handed"];

/** The states an order takes lines in, and the ones its lines may still change in: past them it is on its way, or ended. */
const WAITS_FOR_MONEY = ["paying", "awaiting_transfer"];
const OPEN_ORDER = [...WAITS_FOR_MONEY, "paid", "packed"];

/** Every way an order ends cancelled: the customer, the shop, or the clock when it was never paid. */
export const CANCEL_REASONS: Record<string, string> = {
  customer: "The customer cancelled",
  unpaid: "Not paid in time",
  address: "The address can't be delivered to",
  stock: "We can't send it",
  asked: "The customer asked us",
  other: "Another reason",
};
/** The reasons the desk picks from: the customer's own and the clock's are written by them alone. */
export const SHOP_CANCEL_REASONS = ["address", "stock", "asked", "other"];

/** Why something comes back: the customer picks one. */
export const RETURN_REASONS: Record<string, string> = {
  fit: "Doesn't fit",
  expected: "Not what I expected",
  faulty: "Faulty",
  mind: "Changed my mind",
  other: "Something else",
};

export const RETURN_STATES: Record<string, string> = {
  asked: "Asked",
  approved: "Approved",
  declined: "Declined",
  received: "Received",
  refunded: "Refunded",
};

/** What the desk says when it declines a return: the customer reads it. */
export const CATEGORY_ICONS = ["backpack", "shirt", "footprints", "tent", "mountain", "compass", "flame", "sun"];

/** The outbox's kinds, as the E-mails page names them: `outbox.ts` says what sends each. */
export const EMAIL_KINDS: Record<string, string> = KIND_NAMES;

// ── the tables ──────────────────────────────────────────────────────────────

// ── the legal duties of a shop that sells to consumers (plan 83, OS-L) ─────
// Product research, not legal advice (`workplan/83-research/D-outside.md`). The texts are the shop's own: the app
// writes no legal prose, and an empty text is a placeholder its owner fills (CD4).

/** The EU's member states (ISO 3166-1 alpha-2): a shop whose country is one of them sells to EU consumers unless it says not. */
export const EU_COUNTRIES = ["AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE"] as const;

/**
 * The settings' legal columns. "Sells to consumers in the EU" is the owner's yes or no; left empty it follows the
 * shop's country, and `eu_on` is what everything reads: 1 while the EU parts show (the withdrawal button and page,
 * the legal-guarantee box, the withdrawal parts of the order e-mails), empty while they do not. Worked out by
 * Adminium on every write of the row, never typed (`settleEuSwitch` below).
 */
const LEGAL_SETTINGS: Column[] = [
  { ref: "sells_eu", type: "bool", nullable: true, label: l("Sells to consumers in the EU") },
  { ref: "eu_on", type: "int", nullable: true, label: l("EU consumer parts shown"), rules: { personal: false, formula: { if: [{ eq: ["sells_eu", true] }, 1, { div: [0, 0] }] } } },
  { ref: "legal_notice", type: "text", nullable: true, label: l("Legal notice") },
  { ref: "withdrawal_info", type: "text", nullable: true, label: l("Withdrawal information") },
];

/**
 * The EU switch's default reads the shop's country where the settings keep one (OS-EU's `home_country`): on in the
 * EU, off elsewhere. Without that column every shop is a US one and the switch is off until its owner turns it on.
 */
export function settleEuSwitch(tables: Table[]): void {
  const settings = tables.find((t) => t.ref === "settings")!;
  const euOn = settings.columns.find((c) => c.ref === "eu_on")!;
  if (!settings.columns.some((c) => c.ref === "home_country")) return;
  const chunks: string[][] = [];
  for (let i = 0; i < EU_COUNTRIES.length; i += 8) chunks.push(EU_COUNTRIES.slice(i, i + 8));
  const inTheEu = { or: chunks.map((chunk) => ({ or: chunk.map((code) => ({ eq: ["home_country", code] })) })) };
  const yes = { or: [{ eq: ["sells_eu", true] }, { and: [{ isNull: "sells_eu" }, inTheEu] }] };
  euOn.rules = { ...euOn.rules, formula: { if: [yes, 1, { div: [0, 0] }] } };
}

/**
 * "Cancel a contract" (§ 356a BGB, in force since 19 June 2026), built by legal-kit (`withdrawalsTable`): what the
 * customer typed, as typed, and when Adminium received it. NO LOOKUP of the order (D9): every declaration gets the
 * same answer and the same receipt, and staff link it to an order on Today and mark it checked (CD23). The order row
 * is never written from here. Its caps are the ones 0.2.29 set: at most 8 digits in the order number and 6 in
 * "which items", so a receipt sent to any address never quotes a phone number.
 */
const WITHDRAWALS = withdrawalsTable() as unknown as Table;

/** A face's name in a choice list: its own, or what the device's stack is. */
const DEVICE_FACES: Record<string, string> = { system: "The device's own", serif: "Serif", rounded: "Rounded" };
const FACE_CHOICES = Object.fromEntries(FACE_IDS.map((id) => [id, FACES[id]!.name ?? DEVICE_FACES[id] ?? id]));
/** The owner's own words on the shop's pages: a business's, never a person's. */
const shown = { ...opt, rules: { personal: false } } as const;

/**
 * THE OWNER'S THEME LAYER over the chosen skin, on the settings row (`src/shop/theme.ts` reads every one; the desk's
 * Skin pane writes them). Each colour a light value and an optional dark one, held to AA before a shopper sees it
 * (`src/shop/brand.ts`); a face from the worn skin's own list; the corners; the home page's sections in the owner's
 * order (`-` hidden); the announcement link's words; the footer's contact lines and own links (a network and its
 * `https:` address); the home page's hero and story pictures, served as the logo is, and what each shows.
 */
export const THEME_SETTINGS: Column[] = [
  text("tagline", 60, "Tagline", shown),
  text("accent", 7, "Accent colour", opt),
  text("accent_dark", 7, "Accent colour, dark theme", opt),
  text("accent_2", 7, "Second accent", opt),
  text("accent_2_dark", 7, "Second accent, dark theme", opt),
  text("page_bg", 7, "Page background", opt),
  text("page_bg_dark", 7, "Page background, dark theme", opt),
  text("surface_bg", 7, "Surface colour", opt),
  text("surface_bg_dark", 7, "Surface colour, dark theme", opt),
  choice("heading_face", "Heading face", FACE_CHOICES, opt),
  choice("text_face", "Text face", FACE_CHOICES, opt),
  choice("shape", "Corners", { square: "Square", soft: "Slightly rounded", round: "Round" }, opt),
  text("home_sections", 120, "Home page sections", opt),
  text("announcement_link_label", 40, "Announcement link label", shown),
  text("footer_contact", 400, "Footer contact lines", shown),
  text("footer_links", 1000, "Footer links", shown),
  picture("hero_picture", "Hero picture"),
  text("hero_picture_alt", 160, "Hero picture, described", shown),
  picture("story_picture", "Story picture"),
  text("story_picture_alt", 160, "Story picture, described", shown),
];

export const TABLES: Table[] = [
  {
    ref: "settings",
    label: l("Shop settings"),
    labelPlural: l("Shop settings"),
    keyField: "shop_name",
    columns: [
      id,
      text("shop_name", 80, "Shop name"),
      // Where the desk's own e-mails go: a new order, a return asked, a message. Without one, none is sent.
      text("email", 254, "Shop e-mail", { semantic: "email", rules: { personal: false, normalize: "email", validation: { format: "email" } } }),
      text("phone", 32, "Phone", { ...opt, rules: { personal: false, validation: { format: "phone" } } }),
      // The shop's own address: where returns come back to, and what a packing slip and DHL print as the sender.
      text("address_line1", 120, "Address", { rules: { personal: false } }),
      text("address_line2", 120, "Address, second line", { ...opt, rules: { personal: false } }),
      text("city", 80, "City", { rules: { personal: false } }),
      text("state_code", 2, "State", { rules: { personal: false } }),
      text("zip", 10, "ZIP code", { rules: { personal: false } }),
      // The postcode and town on one line, as the business's address reads on the legal notice and the model withdrawal
      // form (Adminium's business identity, `legal.identity`, while the owner has written none in Studio).
      copied("town_line", 100, "Postcode and town", { personal: false, formula: { join: ["zip", " ", "city"] } }),
      // The shop's own country (ISO 3166-1 alpha-2): where it ships from, and the country of a region that names none.
      // A shop from before has "US", as it always shipped. (OS-EU)
      text("home_country", 2, "Shop's country", { default: "US", rules: { personal: false, validation: { minLength: 2, maxLength: 2 } } }),
      // How tax works: added on top by the state an order ships to (sales tax), or included in every price at the
      // shop's VAT rate, the VAT inside shown on the order. (OS-EU; product research, not legal advice)
      choice("tax_mode", "Tax", { added: "Sales tax added at checkout", included: "Prices include VAT" }, { default: "added" }),
      { ref: "vat_rate", type: "decimal", scale: 3, default: 0, label: l("VAT in prices (%)"), rules: { personal: false, validation: { min: 0, max: 30 } } },
      // The order number: the prefix and the first number. A change applies to the next order.
      text("ref_prefix", 8, "Order number prefix", { default: "NL-" }),
      int("first_number", "First order number", { default: 1001, rules: { validation: { min: 1 } } }),
      // A return's number runs on its own series, RT-1001 and on: from this number, the next return after a change.
      int("first_return_number", "First return number", { default: 1001, rules: { validation: { min: 1 } } }),
      // Taking orders at all: off, the shop shows its pages and takes no order.
      bool("taking_orders", "Taking orders", true),
      // A guest may order goods without an e-mail address: every order, or (off here) only with a service that says so
      // (owner, 2026-12-01). Such an order gets no e-mail at all, so the shop hands over its confirmation itself.
      bool("email_optional", "E-mail optional at checkout", false),
      // Paying online: how long an order waits for its payment, its stock held.
      int("pay_hold_minutes", "Minutes an order waits for its payment", { default: 30, rules: { validation: { min: 5, max: 120 } } }),
      // Paying by bank transfer, only while the shop takes no payments online.
      bool("transfer_on", "Take bank transfers", true),
      text("transfer_name", 80, "Account name", { ...opt, rules: { personal: false } }),
      text("transfer_bank", 80, "Bank", { ...opt, rules: { personal: false } }),
      text("transfer_routing", 16, "Routing number", { ...opt, rules: { personal: false } }),
      text("transfer_account", 24, "Account number", { ...opt, rules: { personal: false } }),
      // An account abroad: its IBAN and BIC, beside (or instead of) the routing and account numbers. (OS-EU)
      text("transfer_iban", 34, "IBAN", { ...opt, rules: { personal: false } }),
      text("transfer_bic", 11, "BIC", { ...opt, rules: { personal: false } }),
      // The bank details as one text, what a transfer order is given to pay into: worked out, never typed twice.
      // (In steps: a join reads at most eight parts. Each step leaves out what is empty, so a shop with no IBAN
      // gives the same four lines it always did.)
      copied("transfer_us", 60, "Routing and account number", { formula: { join: ["transfer_routing", "\n", "transfer_account"] } }),
      copied("transfer_eu", 60, "IBAN and BIC", { formula: { join: ["IBAN ", "transfer_iban", "\n", "BIC ", "transfer_bic"] } }),
      copied("transfer_details", 400, "Bank details", { formula: { join: ["transfer_name", "\n", "transfer_bank", "\n", "transfer_us", "\n", "transfer_eu"] } }),
      int("transfer_days", "Shipping days to pay a bank transfer", { default: 5, rules: { validation: { min: 1, max: 20 } } }),
      // Returns: how long after shipping, and whether a faulty item's shipping comes back too.
      int("return_days", "Days to send something back", { default: 30, rules: { validation: { min: 0, max: 365 } } }),
      bool("refund_shipping_faulty", "Refund the shipping on a faulty item", true),
      // How many pieces one order may hold, every line together.
      int("max_pieces", "Pieces an order may hold", { default: 20, rules: { validation: { min: 1, max: 200 } } }),
      // The shop's own words: the three promises under the home page's hero, and its pages.
      text("promise_1", 80, "Promise 1", opt),
      text("promise_2", 80, "Promise 2", opt),
      text("promise_3", 80, "Promise 3", opt),
      text("about", 1000, "About us", opt),
      // The shop's own face: its logo in the header and on the home page, and the home page's heading and line.
      // Empty, the header shows the shop's name and the home page its name alone: never another shop's words.
      picture("logo", "Logo"),
      // The browser tab's icon: a small square picture. Empty, the tab shows the logo, else the build's own icon.
      picture("tab_icon", "Browser tab icon"),
      text("home_title", 120, "Home page heading", opt),
      text("home_sub", 300, "Home page line", opt),
      // The shop's one language: set, every shopper sees the shop in it and the language menu is left out. Empty,
      // each shopper gets their own of the eight (as their browser asks, or as they chose in the footer).
      { ...language("shop_language"), label: l("Shop language") },
      // A line above the header on every screen but the checkout, shown only while it is on. Its link is one
      // of the shop's own pages (`shop`, `category:<slug>`, `product:<slug>` …) or an https: or mailto:
      // address; the shop checks it (`src/shop/skin/routes.ts`) and shows the line without a link otherwise.
      bool("announcement_on", "Show the announcement", false),
      text("announcement_text", 200, "Announcement", opt),
      text("announcement_link", 400, "Announcement link (a page of the shop, https: or mailto:)", { ...opt, rules: { personal: false } }),
      // The built-in skin the shop wears (plan 84 §1c): Outfitter, the shop's own, when empty. A skin package of the
      // install's own (Studio) is drawn over it; the chosen skin is its fallback.
      choice("skin", "Skin", Object.fromEntries(SKIN_IDS.map((id) => [id, SKIN_NAMES[id]])), opt),
      // The owner's theme over the skin (plan 84 §1c, A4), set in the desk's Skin pane: every one empty keeps the skin
      // as it is (`src/shop/theme.ts`, `brand.ts`).
      ...THEME_SETTINGS,
      { ref: "privacy", type: "text", nullable: true, label: l("Privacy") },
      { ref: "terms", type: "text", nullable: true, label: l("Terms") },
      // The shipping page in the shop's own words: set, each replaces what the page says on its own (delivery,
      // where it ships, tax; and the returns part). The shipping table and any closures still show.
      { ref: "shipping_text", type: "text", nullable: true, label: l("Shipping page text (replaces the shop's own words)") },
      { ref: "returns_text", type: "text", nullable: true, label: l("Returns text (replaces the shop's own words)") },
      // The shop's own page on a review site, offered to every customer who wrote a review.
      text("review_link", 400, "Review us elsewhere (link)", { ...opt, rules: { personal: false, validation: { format: "url" } } }),
      // Plan 91. Off until the owner turns it on, on a new shop and an updated one alike: the shop's settings row is
      // the owner's own (a name and an address nobody may invent), so no seed can turn it on for a new install.
      bool("reviews_on", "Ask customers for a review", false),
      // The shop's pages show its published reviews. On, as they did before.
      bool("reviews_public", "Show reviews on the shop", true),
      // When the switch was last turned on: a review taken before it was taken while the shop showed none, and is not
      // offered for publishing. Empty: on since the install.
      at("reviews_public_since", "Reviews shown since", { ...opt, rules: { personal: false, ...stamp("now", { column: "reviews_public", values: [true] }) } }),
      // How a new review goes out (Adminium's `review.publish`): checked first, published at once with flagged ones
      // held, or published at once. "Checked first" is the column's own: an updated shop goes on as it did (every
      // review waited), and a new one too, since no seed can write the owner's row. A change applies to reviews sent
      // after it.
      choice("reviews_publish", "New reviews", { check: "Check each one first", hold: "Publish at once, hold flagged ones", open: "Publish at once, no filter" }, { default: "check" }),
      // The Reviews screen's one-time note offering to publish at once: answered (either way), it is not shown again.
      bool("reviews_publish_noted", "Publishing note answered", false),
      ...LEGAL_SETTINGS,
    ],
  },
  {
    ref: "categories",
    label: l("Category"),
    labelPlural: l("Categories"),
    keyField: "name",
    columns: [
      id,
      text("name", 60, "Name"),
      text("slug", 60, "Web address", { unique: true, rules: { normalize: "trim" } }),
      choice("icon", "Icon", Object.fromEntries(CATEGORY_ICONS.map((icon) => [icon, icon[0]!.toUpperCase() + icon.slice(1)])), { default: "mountain" }),
      int("position", "Position", { default: 0 }),
      // A photo for the category's tile on the home page, drawn by a skin (and by Northline) in place of the icon.
      picture("picture", "Picture"),
      figure("products_count", "Products on sale", { rollup: { from: "products", via: "category_id", count: true, where: { column: "status", eq: "active" } } }),
    ],
  },
  {
    ref: "size_guides",
    label: l("Size guide"),
    labelPlural: l("Size guides"),
    keyField: "name",
    columns: [
      id,
      text("name", 60, "Name"),
      // The guide's table: its column heads and its rows, as the product page draws it.
      json("columns_json", "Columns"),
      json("rows_json", "Rows"),
      text("note", 280, "Note", opt),
    ],
  },
  {
    ref: "products",
    label: l("Product"),
    labelPlural: l("Products"),
    keyField: "name",
    states: {
      column: "status",
      initial: "draft",
      moves: { draft: ["active", "archived"], active: ["archived", "draft"], archived: ["active", "draft"] },
    },
    columns: [
      id,
      text("name", 80, "Name"),
      text("slug", 80, "Web address", { unique: true, rules: { normalize: "trim" } }),
      fk("category_id", "categories", "Category", { index: true }),
      // The category's name with the product, so a search for "packs" finds them.
      copied("category_name", 60, "Category name", follow("category_id", "name")),
      price("price", "Price", { rules: { validation: { min: 0 } } }),
      text("blurb", 160, "In a line"),
      text("description", 1000, "Description", opt),
      // Specs, as the product page lists them: [{label, value}].
      json("specs", "Specs"),
      fk("size_guide_id", "size_guides", "Size guide", opt),
      // What the size picker calls its sizes ("Size", "US size", "Waist", "Length").
      text("size_name", 24, "Sizes are called", { default: "Size" }),
      // The buyer's own words printed on it (a name on a sleeve, on a bag or a bottle): whether it takes them, how many
      // characters at most, and what the product page asks. A product that takes words always needs them: the same item
      // plain is a product of its own.
      bool("takes_lettering", "Takes the buyer's words", false),
      int("lettering_limit", "Words up to (characters)", { ...opt, rules: { validation: { min: 1, max: LETTERING_MOST }, requiredWhen: { column: "takes_lettering", in: [true] } } }),
      text("lettering_prompt", 120, "What the page asks for", opt),
      text("lettering_hint", 400, "A hint under it", opt),
      // What an order line's words are held to: the limit while it takes words, else none at all (0), so words sent for a
      // product that takes none are refused, whatever its limit says.
      figure("lettering_max", "Words at most", { formula: { if: [{ eq: ["takes_lettering", true] }, c0("lettering_limit"), 0] } }),
      bool("featured", "Featured", false),
      // Shown as new until this day.
      date("new_until", "New until", opt),
      choice("status", "Status", { draft: "Draft", active: "On sale", archived: "Archived" }, {
        default: "draft",
        tones: { draft: "neutral", active: "pos", archived: "warn" },
      }),
      int("position", "Position", { default: 0 }),
      // Never empty: the shop sorts by it ("Newest").
      at("created_at", "Added", { rules: stamp("now", onCreate) }),
      figure("variants_count", "Variants", { rollup: { from: "variants", via: "product_id", count: true } }),
    ],
  },
  {
    ref: "option_values",
    label: l("Colour or size"),
    labelPlural: l("Colours and sizes"),
    keyField: "label",
    unique: [["product_id", "kind", "code"]],
    columns: [
      id,
      fk("product_id", "products", "Product"),
      choice("kind", "Kind", { colour: "Colour", size: "Size" }),
      // Lower case, as a filter sends it: "slate", "m", "us-9".
      text("code", 24, "Code", { rules: { normalize: "trim" } }),
      text("label", 40, "Name"),
      // A colour's swatch, "#4b5563".
      text("hex", 7, "Swatch", opt),
      int("position", "Position", { default: 0 }),
      copied("product_status", 16, "Product status", follow("product_id", "status")),
    ],
  },
  {
    ref: "product_pictures",
    label: l("Product picture"),
    labelPlural: l("Product pictures"),
    keyField: "alt",
    columns: [
      id,
      fk("product_id", "products", "Product"),
      // A colour's own pictures; none, the product's.
      fk("colour_id", "option_values", "Colour", {
        ...opt,
        rules: { linkable: { where: [{ column: "kind", eq: "colour" }], same: [{ column: "product_id", as: "product_id" }] } },
      }),
      picture("picture", "Picture"),
      text("alt", 140, "What it shows"),
      int("position", "Position", { default: 0 }),
      copied("product_status", 16, "Product status", follow("product_id", "status")),
    ],
  },
  {
    ref: "variants",
    label: l("Variant"),
    labelPlural: l("Variants"),
    keyField: "sku",
    columns: [
      id,
      fk("product_id", "products", "Product", { index: true }),
      fk("colour_id", "option_values", "Colour", {
        ...opt,
        rules: { linkable: { where: [{ column: "kind", eq: "colour" }], same: [{ column: "product_id", as: "product_id" }] } },
      }),
      fk("size_id", "option_values", "Size", {
        ...opt,
        rules: { linkable: { where: [{ column: "kind", eq: "size" }], same: [{ column: "product_id", as: "product_id" }] } },
      }),
      // The codes, kept on the variant so the shop filters products by a colour and a size in one step.
      copied("colour_code", 24, "Colour code", follow("colour_id", "code")),
      copied("size_code", 24, "Size code", follow("size_id", "code")),
      copied("colour_label", 40, "Colour", follow("colour_id", "label")),
      copied("size_label", 40, "Size", follow("size_id", "label")),
      // One row per product, colour and size: a second one is refused, a one-size or colourless one included.
      copied("product_slug", 80, "Product web address", follow("product_id", "slug")),
      { ...copied("combo", 140, "Combination", {}), unique: true, rules: { formula: { join: ["product_slug", "/", "colour_code", "/", "size_code"] } } },
      // The truth for a SKU everywhere: labels, packing slips, Inventory's item.
      text("sku", 40, "SKU", { unique: true, rules: { normalize: "trim" } }),
      price("price_delta", "Price difference", { ...opt, rules: { validation: { min: 0 } } }),
      money("base_price", "Product price", follow("product_id", "price")),
      money("price", "Price", { formula: { add: ["base_price", c0("price_delta")] } }),
      int("weight_g", "Weight (g)", { ...opt, rules: { validation: { min: 0 } } }),
      bool("active", "On sale", true),
      // Stops it selling whatever the stock says: the shop's own switch, with Inventory or without.
      bool("sold_out", "Sold out", false),
      fk("category_id", "categories", "Category", { ...opt, rules: follow("product_id", "category_id") }),
      copied("product_name", 80, "Product name", follow("product_id", "name")),
      copied("product_status", 16, "Product status", follow("product_id", "status")),
      // The product's words rule, where an order line reads it when it is written (through its variant).
      { ref: "takes_lettering", type: "bool", nullable: true, label: l("Takes the buyer's words"), rules: follow("product_id", "takes_lettering") },
      figure("lettering_max", "Words at most", follow("product_id", "lettering_max")),
      // What Inventory calls the item it makes for the variant.
      // (In steps: a join keeps the words between two parts only while both are there, so an empty size would take
      // both its " · " with it and run the colour into the SKU.)
      copied("stock_label", 90, "Colour and size", { formula: { join: ["colour_label", " · ", "size_label"] } }),
      copied("stock_head", 180, "Product, colour and size", { formula: { join: ["product_name", " · ", "stock_label"] } }),
      copied("stock_name", 200, "Stock item name", { formula: { join: ["stock_head", " · ", "sku"] } }),
    ],
    postings: [
      // With Inventory on, a new variant gets a stock item of its own, linked to it: its stock is counted from then.
      { id: "item", into: { addOn: "inventory", ledger: "stock", action: "adopt" }, needs: "stock", post: { on: { create: true } }, map: { what: { row: true }, name: "stock_name" } },
    ],
  },
  {
    ref: "zones",
    label: l("Shipping zone"),
    labelPlural: l("Shipping zones"),
    keyField: "label",
    columns: [id, text("code", 24, "Code", { unique: true }), text("label", 60, "Name")],
  },
  {
    ref: "regions",
    label: l("State"),
    labelPlural: l("States"),
    keyField: "name",
    columns: [
      id,
      text("code", 2, "Code", { unique: true }),
      text("name", 40, "Name"),
      // The country it is in (ISO 3166-1 alpha-2): a state of the US, or a whole country (a region "DE" in Germany).
      // A new one takes the shop's country; one from before is the US, as every region was. (OS-EU)
      text("country", 2, "Country", { ...opt, default: "US", rules: { personal: false, validation: { minLength: 2, maxLength: 2 }, default: { from: setting("home_country") } } }),
      fk("zone_id", "zones", "Shipping zone"),
      // Sales tax the shop collects for an order shipped there, in percent: 6.5 for 6.5 %.
      { ref: "tax_rate", type: "decimal", scale: 3, default: 0, label: l("Sales tax (%)"), rules: { validation: { min: 0, max: 20 } } },
      bool("active", "Shipped to", true),
    ],
  },
  {
    ref: "shipping_services",
    label: l("Shipping service"),
    labelPlural: l("Shipping services"),
    keyField: "label",
    columns: [
      id,
      text("code", 24, "Code", { unique: true }),
      text("label", 40, "Name"),
      // Shipping days on the road, the fewest and the most.
      int("transit_min", "Days on the way, at least", { default: 3, rules: { validation: { min: 0, max: 30 } } }),
      int("transit_max", "Days on the way, at most", { default: 5, rules: { validation: { min: 0, max: 30 } } }),
      // DHL's own product for the service, when DHL books the parcel.
      text("dhl_product", 16, "DHL product", opt),
      // Collected at the shop rather than sent: the checkout asks for no address and a phone number instead, and the
      // note says where and when (owner, 2026-12-01).
      { ...bool("pickup", "Pickup, not sent", false), rules: { changes: [{ to: [true], while: { column: "both_ways", in: [0] } }] } },
      text("pickup_note", 280, "Pickup note", opt),
      // Brought by the shop itself: offered while Deliveries is there, and an order packed with it is a stop there.
      // Never a pickup too, which has no address to drive to: `both_ways` is worked out before either is judged.
      { ...bool("own_van", "Our own van", false), rules: { changes: [{ to: [true], while: { column: "both_ways", in: [0] } }] } },
      figure("both_ways", "Pickup and van at once", { formula: { if: [{ and: [{ eq: ["pickup", true] }, { eq: ["own_van", true] }] }, 1, 0] } }),
      // A guest may order with this service and no e-mail address (a pickup the shop rings about, say).
      bool("email_optional", "E-mail optional with this service", false),
      bool("active", "Offered", true),
      int("position", "Position", { default: 0 }),
    ],
  },
  {
    ref: "shipping_offers",
    label: l("Shipping price"),
    labelPlural: l("Shipping prices"),
    keyField: "label",
    unique: [["service_id", "zone_id"]],
    columns: [
      id,
      fk("service_id", "shipping_services", "Service"),
      fk("zone_id", "zones", "Zone"),
      price("price", "Price", { rules: { validation: { min: 0 } } }),
      // Free from this much in goods after reductions. Empty: never free.
      price("free_from", "Free from", { ...opt, rules: { validation: { min: 0 } } }),
      bool("active", "Offered", true),
      copied("service_label", 40, "Service name", follow("service_id", "label")),
      copied("zone_label", 60, "Zone name", follow("zone_id", "label")),
      copied("label", 110, "Name", { formula: { join: ["service_label", " · ", "zone_label"] } }),
      figure("transit_min", "Days on the way, at least", follow("service_id", "transit_min")),
      figure("transit_max", "Days on the way, at most", follow("service_id", "transit_max")),
      { ref: "pickup", type: "bool", nullable: true, label: l("Pickup, not sent"), rules: follow("service_id", "pickup") },
      copied("pickup_note", 280, "Pickup note", follow("service_id", "pickup_note")),
      { ref: "email_optional", type: "bool", nullable: true, label: l("E-mail optional with this service"), rules: follow("service_id", "email_optional") },
      { ref: "own_van", type: "bool", nullable: true, label: l("Our own van"), rules: follow("service_id", "own_van") },
    ],
  },
  {
    ref: "closures",
    label: l("Closure"),
    labelPlural: l("Closures"),
    keyField: "reason",
    columns: [
      id,
      date("from_date", "From"),
      date("to_date", "To"),
      text("reason", 120, "Reason", opt),
      bool("active", "In effect", true),
    ],
  },
  {
    ref: "gift_amounts",
    label: l("Gift card amount"),
    labelPlural: l("Gift card amounts"),
    keyField: "amount",
    columns: [
      id,
      price("amount", "Amount", { rules: { validation: { min: 1, max: 1000 } } }),
      bool("active", "Offered", true),
      int("position", "Position", { default: 0 }),
    ],
  },
  {
    ref: "customers",
    label: l("Customer"),
    labelPlural: l("Customers"),
    keyField: "email",
    columns: [
      id,
      text("email", 254, "E-mail", { ...opt, unique: true, semantic: "email", rules: { normalize: "email", validation: { format: "email" } } }),
      text("name", 80, "Name", { ...opt, semantic: "name" }),
      language("language"),
      // News e-mails: yes only by a tick, kept in step with Adminium's consent log.
      bool("news", "News e-mails", false),
      at("news_since", "News since", { ...opt, rules: stamp("now", { column: "news", values: [true] }) }),
      at("forgotten_at", "Details deleted", opt),
      // Yes until a removal takes their details out of Deliveries too (`forget`, public.ts). Of somebody removed before
      // the shop could do that it stays yes, so the desk goes on asking for it by hand.
      bool("in_deliveries", "May still be in Deliveries", true),
      at("created_at", "First seen", { ...opt, rules: stamp("now", onCreate) }),
      figure("orders_count", "Orders", { rollup: { from: "orders", via: "customer_id", count: true } }),
    ],
  },
  {
    ref: "orders",
    keep: KEPT_FOR_TAX,
    label: l("Order"),
    labelPlural: l("Orders"),
    keyField: "number",
    // Offers & gift cards works out what a code or an offer takes off, inside the save.
    adjust: {
      by: { addOn: "offers" },
      needs: "codes",
      lines: [
        {
          table: "order_lines",
          via: "order_id",
          price: "each",
          quantity: "qty",
          discount: "discount",
          what: [
            { column: "product_id", as: "item" },
            { column: "category_id", as: "category" },
          ],
        },
      ],
      order: {
        discount: "discount",
        // Who is buying: a signed-in customer only. Every paid order counts, a gift-cards-only one too.
        customer: { link: "customer_id", address: "email", proved: "customer_proved", counts: { column: "status", in: COUNTED } },
      },
      codes: { table: "order_codes", via: "order_id", typed: "typed", code: "code_id", voucher: "voucher_id", removed: "removed_at" },
      uses: "uses",
      frozen: { to: ["packed", "shipped", "sent", "handed", "cancelled"] },
      expect: "total",
    },
    postings: [
      // A code's use is taken when the order is written and given back on every way to cancelled, the clock's included.
      { id: "uses", into: { addOn: "offers", ledger: "value", action: "redeem" }, needs: "codes", post: { on: { create: true } }, reverse: { on: { to: ["cancelled"] } }, map: {} },
      // A shipped or handed-over order brings its member points, for what its goods came to after what was taken off,
      // before shipping, tax and gift cards. There is no way back from either state: only a refund takes points back.
      {
        id: "points",
        into: { addOn: "offers", ledger: "points", action: "points-earn" },
        needs: "points",
        post: { on: { column: "points_due", set: true } },
        map: { email: "email", base: "net", app: { value: "ecommerce-shop" }, label: "number" },
      },
      // The same, at the rate in force when the order was made: a rate changed while it was open changes nothing of it.
      // What the page said is looked at only for one that was open while the rate changed.
      {
        id: "points-rated",
        into: { addOn: "offers", ledger: "points", action: "points-earn" },
        needs: "points",
        post: { on: { column: "points_due_rated", set: true } },
        map: { email: "email", base: "net", app: { value: "ecommerce-shop" }, label: "number", rated_at: "placed_at", rate: "rate_each", rate_by: "rate_by", rate_from: "rate_from" },
      },
    ],
    states: {
      column: "status",
      initial: "paying",
      starts: ["awaiting_transfer"],
      strict: true,
      moves: {
        // The payment makes it paid; a gift card that covered it all does, through the order's own link.
        // Before its deadline nobody cancels an order being paid: the clock does, at the deadline. An order with nothing
        // left to pay never ends as "not paid" (`may_end`).
        paying: [
          { to: "paid", requires: { where: [{ column: "due", lte: 0 }] } },
          { to: "cancelled", requires: { where: [{ column: "may_end", eq: 1 }], time: { after: { column: "pay_by" } } } },
        ],
        // A transfer recorded by the owner makes it paid; the customer or the shop may cancel it while it waits.
        awaiting_transfer: [{ to: "paid", requires: { where: [{ column: "due", lte: 0 }] } }, { to: "cancelled", requires: { where: [{ column: "cancel_reason", isNull: false }, { column: "may_end", eq: 1 }] } }],
        paid: [
          { to: "packed", requires: { where: [{ column: "kind", eq: "goods" }] } },
          // Goods not sent by parcel (a pickup, or bought at the counter) go to the buyer in person.
          handOver(),
          // A gift-cards-only order has nothing to pack: Adminium sends it once it is paid.
          { to: "sent", requires: { where: [{ column: "kind", eq: "gift" }] } },
          cancel(),
        ],
        packed: [
          { to: "shipped", requires: { where: [{ column: "carrier", isNull: false }] } },
          handOver(),
          { to: "paid", roles: ["owner", "manager", "packer"], undo: true },
          // Packed but not yet gone: the owner may still cancel it, its stock put back. A shipped order cannot be.
          { ...cancel(), roles: ["owner", "manager"] },
        ],
        // A gift card sold: cancelled only by the owner, and only while it is unspent (Offers' recall refuses otherwise).
        sent: [{ to: "cancelled", roles: ["owner", "manager"], requires: { where: [{ column: "cancel_reason", isNull: false }] } }],
      },
      // The owner's cancel of a sent gift order names its reason in the same save as the move. The address is held by a
      // guard of its own (`address_open`): one that left with the shop's van may still be put right.
      lock: { when: ["shipped", "sent", "handed", "cancelled"], except: ["link_stopped", "staff_note", "tracking", "carrier", "label_tracking", "label_carrier", "new_number_at", "cancel_reason", ...HEARD, ...VAN_ADDRESS] },
      children: {
        // Nothing is put on an order once it is paid: what is added then would go out with nobody paying for it.
        order_lines: { via: "order_id", createIn: WAITS_FOR_MONEY, changeIn: OPEN_ORDER },
        gift_lines: { via: "order_id", createIn: WAITS_FOR_MONEY, changeIn: OPEN_ORDER },
        order_codes: { via: "order_id", createIn: WAITS_FOR_MONEY, changeIn: OPEN_ORDER },
        // A gift card pays while the order waits for its money; a payment online lands then; a transfer is
        // recorded while it waits, or after the cancel when it came late (it is then given back by hand).
        payments: { via: "order_id", createIn: ["paying", "awaiting_transfer", "cancelled"] },
      },
      timed: [
        // Not paid in time: cancelled, its stock let go, its code given back. Never while a payment is landing.
        { from: "paying", to: "cancelled", at: { column: "pay_by" }, set: { cancel_reason: "unpaid" }, waitsForPayment: true },
        { from: "awaiting_transfer", to: "cancelled", at: { column: "transfer_by", time: "23:59" }, set: { cancel_reason: "unpaid" } },
      ],
    },
    columns: [
      id,
      int("number_seq", "Number (running)", { ...opt, rules: { sequence: { gapless: true, startSetting: setting("first_number") } } }),
      text("number", 16, "Number", { ...opt, unique: true, rules: { format: { from: "number_seq", prefixSetting: setting("ref_prefix") } } }),
      choice("status", "Status", ORDER_STATES, {
        default: "paying",
        tones: { paying: "neutral", awaiting_transfer: "warn", paid: "info", packed: "accent", shipped: "pos", sent: "pos", handed: "pos", cancelled: "danger" },
      }),
      // Goods to ship, or gift cards alone: the entry that wrote it says which.
      choice("kind", "Kind", { goods: "Goods", gift: "Gift cards only" }, { default: "goods" }),
      // A transfer takes days: an order to be paid by one never stands as "being paid", which the clock ends in minutes.
      // And one paid in cash never waits for a transfer: its customer would get bank details.
      choice("pay_method", "Paid by", { online: "Online", transfer: "Bank transfer", cash: "Cash" }, {
        default: "online",
        rules: {
          changes: [
            { to: ["transfer"], while: { column: "status", in: Object.keys(ORDER_STATES).filter((state) => state !== "paying") } },
            { to: ["cash"], while: { column: "status", in: Object.keys(ORDER_STATES).filter((state) => state !== "awaiting_transfer") } },
          ],
        },
      }),
      // Taken by staff at the counter or a stall, the buyer there in person (paid in cash): no checkout, no e-mail needed.
      { ref: "counter", type: "bool", default: false, label: l("Taken at the counter") },
      fk("customer_id", "customers", "Customer", { ...opt, index: true }),
      // Whether the customer was signed in when the order was written: a guest's typed address proves nothing.
      { ref: "customer_proved", type: "bool", nullable: true, label: l("Signed in when ordering") },
      text("name", 80, "Name", { semantic: "name" }),
      // Asked of every order but goods the shop or their service lets go without one (`email_needed`): a guest door
      // with no e-mail finds and makes no customer.
      text("email", 254, "E-mail", { ...opt, semantic: "email", rules: { normalize: "email", validation: { format: "email" }, requiredWhen: { column: "email_needed", in: [1] } } }),
      // So the shop can call about the order: asked at the checkout, needed for a pickup (owner, 2026-12-01).
      text("phone", 32, "Phone", { ...opt, rules: { validation: { format: "phone" }, ...whileOpen } }),
      // Where it ships: the address, its region (a state, or a whole country) and its country. A gift-cards-only order has none.
      text("ship_name", 80, "Ship to", { ...opt, semantic: "name", rules: whileOpen }),
      text("address_line1", 120, "Address", { ...opt, rules: whileOpen }),
      text("address_line2", 120, "Address, second line", { ...opt, rules: whileOpen }),
      text("city", 80, "City", { ...opt, rules: whileOpen }),
      text("zip", 10, "ZIP code", { ...opt, rules: whileOpen }),
      // The country of the region it ships to, kept as it was; the shop's own country for an order that ships nothing.
      // A carrier needs the code stored, and Adminium never guesses one. (OS-EU: until 0.2.8 always "US", never set.)
      text("ship_country", 2, "Ship to country", { ...opt, default: "US", rules: { personal: false, ...frozen("region_id", "country"), default: { from: setting("home_country") } } }),
      fk("region_id", "regions", "State", { ...opt, rules: { linkable: { where: [{ column: "active", eq: true }] } } }),
      copied("state_code", 2, "State code", frozen("region_id", "code")),
      fk("zone_id", "zones", "Shipping zone", { ...opt, rules: frozen("region_id", "zone_id") }),
      { ref: "tax_rate", type: "decimal", scale: 3, nullable: true, label: l("Sales tax (%)"), rules: frozen("region_id", "tax_rate") },
      // How its tax worked when it was placed, and the VAT its prices included (OS-EU). An order from before: added.
      choice("tax_mode", "Tax", { added: "Sales tax added at checkout", included: "Prices include VAT" }, { ...opt, default: "added", rules: { default: { from: setting("tax_mode") } } }),
      { ref: "vat_rate", type: "decimal", scale: 3, nullable: true, label: l("VAT in prices (%)"), rules: { personal: false, default: { from: setting("vat_rate") } } },
      // The sales tax rate added on top: the state's, or none where the prices include VAT. What a line's return gives back.
      { ref: "added_rate", type: "decimal", scale: 3, nullable: true, label: l("Sales tax added (%)"), rules: { formula: { if: [{ eq: ["tax_mode", "included"] }, 0, c0("tax_rate")] } } },
      language("language"),
      text("client_key", 64, "Retry key", { ...opt, unique: true }),
      // ── delivery ──
      // An order collected or sent, as the door it came through says (a pickup door has no address): its shipping is
      // one of the same kind.
      { ref: "pickup", type: "bool", default: false, label: l("Pickup, not sent") },
      fk("offer_id", "shipping_offers", "Shipping", {
        ...opt,
        rules: {
          linkable: {
            where: [{ column: "active", eq: true }],
            same: [
              { column: "zone_id", as: "zone_id" },
              { column: "pickup", as: "pickup" },
            ],
          },
        },
      }),
      fk("service_id", "shipping_services", "Service", { ...opt, rules: frozen("offer_id", "service_id") }),
      // How it goes, by name, as the packing slip prints it.
      copied("service_label", 40, "Shipping service", frozen("offer_id", "service_label")),
      // Where and when to collect it, as the service said when the order was placed.
      copied("pickup_note", 280, "Pickup note", frozen("offer_id", "pickup_note")),
      // Whether the e-mail may be left out: the shop's setting when the order was placed, or its service's.
      { ref: "email_optional_shop", type: "bool", nullable: true, label: l("E-mail optional (shop)"), rules: { personal: false, default: { from: setting("email_optional") } } },
      { ref: "email_optional_service", type: "bool", nullable: true, label: l("E-mail optional (service)"), rules: { personal: false, ...frozen("offer_id", "email_optional") } },
      // 1 while the order must carry an e-mail: always for gift cards, for goods unless the shop or the service lets it go.
      {
        ref: "email_needed",
        type: "int",
        nullable: true,
        label: l("E-mail needed"),
        // An order taken at the counter never needs one: the buyer stood there and was handed the receipt.
        rules: {
          personal: false,
          formula: {
            if: [{ eq: ["counter", true] }, 0, { if: [{ eq: ["kind", "goods"] }, { if: [{ eq: ["email_optional_shop", true] }, 0, { if: [{ eq: ["email_optional_service", true] }, 0, 1] }] }, 1] }],
          },
        },
      },
      money("ship_price", "Shipping price", frozen("offer_id", "price")),
      money("free_from", "Free shipping from", frozen("offer_id", "free_from")),
      figure("transit_min", "Days on the way, at least", frozen("offer_id", "transit_min")),
      figure("transit_max", "Days on the way, at most", frozen("offer_id", "transit_max")),
      // ── our own van ──
      // Brought by the shop itself, as the service said when the order was placed.
      { ref: "by_van", type: "bool", nullable: true, label: l("Our own van"), rules: { personal: false, ...frozen("offer_id", "own_van") } },
      // What Deliveries says of its stop, and the receipt of the posting that made it: Adminium's to write.
      { ref: VAN_RECEIPT, type: "int", nullable: true, label: l("Handed to Deliveries"), rules: { personal: false } },
      choice("delivery_state", "Delivery", DELIVERY_STATES, { ...opt, rules: { personal: false }, tones: { waiting: "neutral", planned: "info", on_way: "accent", in_doubt: "warn", delivered: "pos", failed: "danger", withdrawn: "neutral", cancelled: "neutral" } }),
      int("delivery_stage", "How far the delivery is", { ...opt, rules: { personal: false } }),
      at("delivered_at", "Delivery ended", { ...opt, rules: { personal: false } }),
      // `door`, `neighbour`, `left`, `counter`, a reason's code, or the shop's own words for a reason of its own.
      text("delivery_note", 120, "How the delivery ended", { ...opt, rules: { personal: false } }),
      at("window_from", "Delivery from", { ...opt, rules: { personal: false } }),
      at("window_to", "Delivery until", { ...opt, rules: { personal: false } }),
      date("delivery_day", "Day of the round", { ...opt, rules: { personal: false } }),
      date("again_on", "Comes again on", { ...opt, rules: { personal: false } }),
      // The same end as a figure, for the customer's page: a reason the shop wrote for itself stays with the shop.
      figure("delivery_how", "How the delivery ended (figure)", { personal: false, formula: DELIVERY_HOW }),
      // 1 while Deliveries has the order and tells the customer: the shop's own "shipped" e-mail then stays unsent.
      // 1 on an order the shop brings itself, for its e-mails: they name the van's day, not a carrier's.
      // (Two figures, for a block of an e-mail asks one thing: there, or not there.)
      figure("van_order", "Goes with our own van", { personal: false, formula: { if: [BY_VAN, 1, NOTHING] } }),
      figure("parcel_order", "Goes with a carrier", { personal: false, formula: { if: [BY_VAN, NOTHING, { if: [{ isNull: "offer_id" }, NOTHING, 1] }] } }),
      figure("van_tells", "Deliveries tells the customer", { personal: false, formula: VAN_TELLS }),
      // 1 while the address may be corrected, and while it goes to the buyer in person (a pickup, or the van's
      // hand-over of an order taken back too late): what the guard and the move below read.
      figure("address_open", "Address may be corrected", { personal: false, formula: ADDRESS_OPEN }),
      figure("in_person", "Handed over in person", { personal: false, formula: IN_PERSON }),
      // ── money ──
      money("goods", "Goods", { rollup: { from: "order_lines", via: "order_id", sum: "line" } }),
      // What codes and offers took off, decided by Offers & gift cards; empty when it is not in use.
      amount("discount", "Reductions"),
      money("net", "Goods after reductions", { formula: { max: [0, { sub: [c0("goods"), c0("discount")] }] } }),
      money("shipping", "Shipping", {
        formula: {
          if: [
            { isNull: "offer_id" },
            0,
            { if: [{ and: [{ gt: [c0("free_from"), 0] }, { gte: [c0("net"), c0("free_from")] }] }, 0, c0("ship_price")] },
          ],
        },
      }),
      // Sales tax on the goods after reductions, once for the order, never on shipping. None where the prices include VAT.
      // (It reads the mode, not `added_rate`: an order from before has no `added_rate` stored, and a later write that
      // works its tax out again must find the same figure.)
      money("tax", "Sales tax", { formula: { if: [{ eq: ["tax_mode", "included"] }, 0, { round: [{ div: [{ mul: [c0("net"), c0("tax_rate")] }, 100] }, 2] }] } }),
      // The VAT the prices include, on the goods after reductions and the shipping (gift cards sold carry none):
      // gross × rate ÷ (100 + rate), rounded once. Empty where tax is added on top: a division by zero is empty, and
      // an e-mail's "incl. VAT" line is sent only with a figure. (OS-EU; product research, not legal advice)
      money("vat", "VAT included", {
        // A figure, not a VAT number: never a person's.
        personal: false,
        formula: {
          if: [
            { eq: ["tax_mode", "included"] },
            { round: [{ div: [{ mul: [{ add: [c0("net"), c0("shipping")] }, "vat_rate"] }, { add: [100, "vat_rate"] }] }, 2] },
            { div: [0, 0] },
          ],
        },
      }),
      money("gifts", "Gift cards", { rollup: { from: "gift_lines", via: "order_id", sum: "amount" } }),
      // What the tax line stands under: everything but the tax.
      money("before_tax", "Before tax", { formula: { add: [c0("net"), c0("shipping"), c0("gifts")] } }),
      money("total", "Total", { formula: { add: [c0("net"), c0("shipping"), c0("tax"), c0("gifts")] } }),
      // What payments hold, and what is left to pay.
      money("paid", "Paid", { rollup: { from: "payments", via: "order_id", sum: "kept", balance: { column: "due", of: "total" }, cap: true } }),
      amount("due", "Left to pay"),
      // What a gift card may pay: the order less the gift cards it sells, less what is paid. A card never pays for a card.
      money("due_goods", "Left to pay for goods", { formula: { max: [0, { sub: [{ sub: [c0("total"), c0("gifts")] }, c0("paid")] }] } }),
      money("refunded", "Refunded", { rollup: { from: "payment_refunds", via: "order_id", sum: "counted" } }),
      figure("pieces", "Pieces", { rollup: { from: "order_lines", via: "order_id", sum: "qty" } }),
      // 1 while the order waits for money and there is none to wait for: a gift card, points, a voucher or a code took
      // care of all of it. The rule `nothing-left-to-pay` makes it paid, and nobody is told how to pay. (Counted only
      // once it holds pieces: an order staff write begins empty, at nothing.)
      { ref: "covered", type: "int", nullable: true, label: l("Nothing left to pay"), rules: { personal: false, formula: { if: [{ or: [{ eq: ["status", "paying"] }, { eq: ["status", "awaiting_transfer"] }] }, NOTHING_LEFT, 0] } } },
      // 1 while it waits for a bank transfer with something in it and something left to pay: what the e-mails with the bank
      // details go by. One saved before its pieces would ask for the delivery alone, so it asks for nothing.
      { ref: "asks_transfer", type: "int", nullable: true, label: l("Waits for a transfer"), rules: { personal: false, formula: { if: [{ and: [{ eq: ["status", "awaiting_transfer"] }, HOLDS_SOMETHING] }, { sub: [1, NOTHING_LEFT] }, 0] } } },
      // 0 only for a cancel that says "not paid in time" of an order with nothing left to pay: no clock makes that move.
      { ref: "may_end", type: "int", nullable: true, label: l("May be cancelled"), rules: { personal: false, formula: { if: [{ eq: ["cancel_reason", "unpaid"] }, { sub: [1, NOTHING_LEFT] }, 1] } } },
      // 1 while something of it is paid and something is not, else empty: the e-mails' line about what is paid already.
      { ref: "part_paid", type: "int", nullable: true, label: l("Partly paid"), rules: { personal: false, formula: { if: [{ and: [{ gt: [c0("paid"), 0] }, { gt: [LEFT_TO_PAY, 0] }] }, 1, { div: [0, 0] }] } } },
      // On a cancelled order, what was paid of it and goes back, or has gone: what its e-mail says. Empty where nothing was.
      { ref: "goes_back", type: "money", nullable: true, label: l("Goes back"), rules: { personal: false, formula: { if: [{ and: [{ eq: ["status", "cancelled"] }, { gt: [{ add: [c0("paid"), c0("refunded")] }, 0] }] }, { add: [c0("paid"), c0("refunded")] }, { div: [0, 0] }] } } },
      // The pieces made with the buyer's words (a name on a sleeve): made to the buyer's own specification, so outside
      // the right of withdrawal (§ 312g(2) no. 1 BGB; product research, not legal advice), never sent back but faulty,
      // and once paid not the customer's to cancel.
      figure("lettered_pieces", "Pieces made with words", { rollup: { from: "order_lines", via: "order_id", sum: "kept_back" } }),
      // Whether the customer may still cancel it themselves: not a paid order holding pieces made with their words.
      { ref: "self_cancel", type: "int", nullable: true, label: l("The customer may cancel it"), rules: { personal: false, formula: { if: [{ and: [{ eq: ["status", "paid"] }, { gt: [c0("lettered_pieces"), 0] }] }, 0, 1] } } },
      // The EU switch as it stood when the order was placed: what its e-mails tell the customer, whatever it says later.
      { ref: "eu_at_order", type: "int", nullable: true, label: l("EU consumer parts at ordering"), rules: { personal: false, default: { from: setting("eu_on") } } },
      // The legal texts the order was placed under (Adminium 0.3.86, `legalVersion`): the version the shop's page showed,
      // kept as Adminium's id of it and written once; when the customer accepted it, stamped by Adminium; and whether no
      // version was sent (a page from before), so the newest was taken. Its e-mails print that version's texts.
      { ref: "legal_version", type: "text", maxLength: 30, nullable: true, label: l("Legal texts version"), rules: { legalVersion: { acceptedAt: "terms_accepted_at", assumed: "legal_assumed" } } },
      at("terms_accepted_at", "Terms accepted", opt),
      { ref: "legal_assumed", type: "bool", nullable: true, label: l("Legal texts version assumed") },
      // The e-mails' lines about the words, each there or not: 1 when the order holds pieces made with words (and, for
      // the second, when the EU parts were shown), else empty.
      { ref: "words_note", type: "int", nullable: true, label: l("Has pieces made with words"), rules: { personal: false, formula: { if: [{ gt: [c0("lettered_pieces"), 0] }, 1, { div: [0, 0] }] } } },
      { ref: "words_note_eu", type: "int", nullable: true, label: l("Has pieces made with words, EU"), rules: { personal: false, formula: { if: [{ and: [{ gt: [c0("lettered_pieces"), 0] }, { eq: ["eu_at_order", 1] }] }, 1, { div: [0, 0] }] } } },
      figure("weight_g", "Weight (g)", { rollup: { from: "order_lines", via: "order_id", sum: "line_weight_g" } }),
      // ── clocks ──
      at("placed_at", "Placed", { ...opt, rules: stamp("now", onCreate) }),
      // Paying online: the order waits this long for its payment.
      // (Counted from now, on the create that stamps `placed_at` now: a `moment` stamp cannot read a stamp of the same write.)
      at("pay_by", "Pay by", { ...opt, rules: stamp({ addMinutes: { minutes: setting("pay_hold_minutes") } }, onCreate) }),
      // A bank transfer: so many shipping days, the order cancelled at the day's end.
      figure("transfer_days", "Shipping days to pay", { default: { from: setting("transfer_days") } }),
      date("transfer_by", "Pay by transfer by", { ...opt, rules: stamp(shipDays("placed_at", "transfer_days"), { columns: ["placed_at", "transfer_days"] }) }),
      // The bank details as they were when the order was placed: what the customer was told to pay into.
      // The shop's bank details as they stood when the order was placed, kept apart and read by nobody outside.
      text("shop_bank_details", 400, "Shop's bank details then", { ...opt, rules: { default: { from: setting("transfer_details") } } }),
      // What the customer is told to pay into: written only on an order made to wait for a bank transfer, so an
      // order paid online never carries the shop's bank details to whoever holds its link.
      text("transfer_note", 400, "Bank details given", { ...opt, rules: stamp({ copy: "shop_bank_details" }, onState("status", "awaiting_transfer")) }),
      // Its stock stays held 45 days from placing: a paid order keeps its stock until it is packed.
      at("stock_until", "Stock held until", { ...opt, rules: stamp({ addMinutes: { hours: 45 * 24 } }, onCreate) }),
      at("paid_at", "Paid at", { ...opt, rules: { rollup: { from: "payments", via: "order_id", latest: { of: "paid_at", by: "paid_at" } } } }),
      // What the shipping days count from: the payment; the move to paid where none was needed (a voucher or a code took
      // everything off). (Now, but never later than the payment.)
      at("ready_from", "Shipping days count from", { ...opt, rules: stamp({ addMinutes: { minutes: 0, notAfter: { column: "paid_at" } } }, [{ columns: ["paid_at"] }, onState("status", "paid")]) }),
      // When it ships and arrives, worked out from the payment: the same day before the cut-off, else the next shipping day.
      // (And on the move to paid: an order a gift card pays in full has its payment in the create, before the move.)
      date("ships_by", "Ships by", { ...opt, rules: stamp(shipDays("ready_from", 0), [{ columns: ["paid_at"] }, onState("status", "paid")]) }),
      // (They watch the payment too: the payment's total moves `paid_at` alone, and works out only the stamps that watch it.)
      date("arrives_from", "Arrives from", { ...opt, rules: stamp(shipDays("ships_by", "transit_min"), [{ columns: ["paid_at", "ships_by", "transit_min"] }, onState("status", "paid")]) }),
      date("arrives_to", "Arrives by", { ...opt, rules: stamp(shipDays("ships_by", "transit_max"), [{ columns: ["paid_at", "ships_by", "transit_max"] }, onState("status", "paid")]) }),
      // The same, as told before paying: "if you pay now".
      date("est_ships_by", "Ships by, if paid now", { ...opt, rules: stamp(shipDays("placed_at", 0), { columns: ["placed_at"] }) }),
      date("est_from", "Arrives from, if paid now", { ...opt, rules: stamp(shipDays("est_ships_by", "transit_min"), { columns: ["est_ships_by", "transit_min"] }) }),
      date("est_to", "Arrives by, if paid now", { ...opt, rules: stamp(shipDays("est_ships_by", "transit_max"), { columns: ["est_ships_by", "transit_max"] }) }),
      // The van's day: so many of its days after the order is ready, the shop's closures left out.
      date("van_day", "Van's day", { ...opt, rules: stamp(vanDays("ships_by", "transit_min"), [{ columns: ["paid_at", "ships_by", "transit_min"] }, onState("status", "paid")]) }),
      date("est_van_day", "Van's day, if paid now", { ...opt, rules: stamp(vanDays("est_ships_by", "transit_min"), { columns: ["est_ships_by", "transit_min"] }) }),
      at("packed_at", "Packed", { ...opt, rules: { stamp: { set: "now", on: onState("status", "packed"), clearOnBack: true } } }),
      text("packed_by", 80, "Packed by", { ...opt, rules: { stamp: { set: "user-name", on: onState("status", "packed"), clearOnBack: true } } }),
      at("shipped_at", "Shipped", { ...opt, rules: stamp("now", onState("status", "shipped", "sent")) }),
      text("shipped_by", 80, "Shipped by", { ...opt, rules: stamp("user-name", onState("status", "shipped")) }),
      at("handed_at", "Handed over", { ...opt, rules: stamp("now", onState("status", "handed")) }),
      text("handed_by", 80, "Handed over by", { ...opt, rules: stamp("user-name", onState("status", "handed")) }),
      // One parcel and one tracking number an order: what the customer is told, set by the hand-over.
      text("carrier", 40, "Carrier", opt),
      text("tracking", 64, "Tracking number", opt),
      // What a bought label says, written by Adminium. Staff only: buying a label tells the customer nothing.
      text("label_carrier", 40, "Label carrier", { ...opt, rules: { personal: false } }),
      text("label_tracking", 64, "Label tracking number", { ...opt, rules: { personal: false } }),
      // Set when staff press to tell the customer about a carrier's new number: that press is what sends the e-mail.
      at("new_number_at", "New number told", opt),
      // Set by the desk when the owner changes the words on a line (the customer asked): that is what sends the e-mail.
      at("words_changed_at", "Changed words told", opt),
      at("cancelled_at", "Cancelled", { ...opt, rules: stamp("now", onState("status", "cancelled")) }),
      text("cancelled_by", 80, "Cancelled by", { ...opt, rules: stamp({ byOrigin: { public: "customer", staff: "user-name" } }, onState("status", "cancelled")) }),
      choice("cancel_reason", "Why it was cancelled", CANCEL_REASONS, opt),
      // The desk's own note: never in a customer's read, e-mail or document.
      text("staff_note", 500, "Note for the shop", opt),
      // ── the order's own link ──
      text("link_token", 16, "Link code", { ...opt, rules: { code: { length: 16, hiddenFromStaff: true } } }),
      // The link works until well after the last day to send something back.
      at("link_expires", "Link works until", { ...opt, rules: stamp({ addMinutes: { hours: 120 * 24 } }, onCreate) }),
      bool("link_stopped", "Link stopped", false),
      // The tick at checkout ("Send me news"): theirs, written by nobody else.
      bool("news", "News e-mails", false),
      // ── the review request (plan 91) ──
      // Where it was made: through the shop's own pages, or by staff (the dashboard, the counter). Adminium's, never
      // typed. Empty on an order from before, which is never asked.
      choice("channel", "Made", { online: "Online", desk: "By staff" }, { ...opt, rules: { personal: false, stamp: { set: { byOrigin: { public: "online", staff: "desk" } }, on: onCreate, strict: true } } }),
      // Set when it is written, so an order from before the update (empty) is never asked for a review.
      at("review_ask_from", "Review request possible from", { ...opt, rules: { personal: false, stamp: { set: "now", on: onCreate, strict: true } } }),
      // An order made by staff is asked only when they told the buyer about the review e-mail (the counter's tick).
      bool("told_reviews", "Told about the review e-mail", false),
      // The checkout's box: ticked, the buyer's "no" to review requests, which Adminium's consent log keeps (Q10).
      bool("no_review_request", "No review request", false),
      // The line a review request is about: the most expensive of the order (a gift-cards-only order has none).
      { ref: "line_id", type: "int", nullable: true, label: l("Line a review is asked for"), rules: { personal: false, rollup: { from: "order_lines", via: "order_id", latest: { of: "id", by: "line" } } } },
      // 1 when the order may be asked for a review: written after the update, a customer's, with a line, not refused,
      // and made online or by staff who told the buyer. What both review e-mails wait on.
      { ref: "review_ask", type: "int", nullable: true, label: l("Asked for a review"), rules: { personal: false, formula: REVIEW_ASK } },
      // Whether the shop's points were on when it was made (the program's row, kept with it), and whether it is to bring any.
      int("points_on", "Counts for points", { ...opt, hidden: true, rules: { personal: false, default: { from: { table: "points_rules", column: "points_on" } } } }),
      int("points_due", "Brings points", { ...opt, hidden: true, rules: { personal: false, formula: POINTS_DUE } }),
      int("points_rated", "Points at the rate of its day", { ...opt, hidden: true, rules: RATED }),
      int("points_due_rated", "Brings points at the rate of its day", { ...opt, hidden: true, rules: { personal: false, formula: POINTS_DUE_RATED } }),
      // What the page said an order brings, as the customer read it. Offers takes it only where such a rate was in force.
      { ref: "rate_each", type: "decimal", scale: 2, nullable: true, hidden: true, label: l("Points for each, as shown"), rules: { personal: false } },
      choice("rate_by", "Points counted by, as shown", { money: "Money spent", order: "Order" }, { ...opt, hidden: true }),
      price("rate_from", "Points from an order of, as shown", { ...opt, hidden: true, rules: { personal: false } }),
      // What the goods of the whole order cost the customer, their tax with them: what a refund's goods are a part of.
      money("goods_paid", "Goods as paid", { personal: false, formula: { add: [c0("net"), c0("tax")] } }),
      ...BOOKS_COLUMNS,
      ...RECEIPT_COLUMNS,
    ],
  },
  {
    ref: "order_lines",
    keep: KEPT_FOR_TAX,
    label: l("Order line"),
    labelPlural: l("Order lines"),
    keyField: "sku",
    // No unique set (0.2.13): a line is its variant AND its words, so two hoodies in one size with two names are two
    // lines. The words cannot be part of a database key (an empty text is a value; MySQL folds case and accents), so the
    // shop merges equal lines itself, and the pieces stay capped by `max_pieces` and ten a line. A shop installed
    // before keeps the old (order_id, variant_id) key until an update drops it (an engine change, or the owner's own
    // schema edit).
    postings: [
      // Its stock is held when the order is written, taken when it is packed, and let go on every cancel before that.
      {
        id: "stock",
        into: { addOn: "inventory", ledger: "stock", action: "hold" },
        needs: "stock",
        via: "order_id",
        reserve: { on: { create: true } },
        // Or handed over straight from paid (a sale at the counter): packed first, it was taken then.
        post: { on: { to: ["packed", "handed"], from: ["paid"] } },
        // (From packed too: the owner's cancel of a packed order puts what was taken back.)
        reverse: { on: { to: ["cancelled"], from: ["paying", "awaiting_transfer", "paid", "packed"] } },
        heldUntil: { parent: "stock_until" },
        // `paper`: a movement names the order it was for, so a batch called back leads to who had it.
        map: { what: "variant_id", quantity: "qty", paper: { value: true } },
      },
    ],
    // A shipped line may be reviewed once, by its customer: kept by Forms & surveys.
    review: {
      by: { addOn: "forms" },
      needs: "reviews",
      about: { link: "product_id", name: "product_name", detail: "variant_label" },
      when: { path: ["order_id", "status"], in: ["shipped", "handed"] },
      person: ["order_id", "customer_id"],
      // A guest's order typed in somebody's address proves nothing: its own link reviews only an order placed signed in.
      proved: ["order_id", "customer_proved"],
      shownName: { full: "name" },
      stamp: "reviewed_at",
      // How a review goes out, from the shop's settings; off, nothing is read, published or published later.
      publish: { mode: { table: "settings", column: "reviews_publish" }, site: { table: "settings", column: "reviews_public" } },
    },
    columns: [
      id,
      fk("order_id", "orders", "Order", { index: true }),
      fk("variant_id", "variants", "Variant", {
        rules: {
          linkable: {
            where: [
              { column: "active", eq: true },
              { column: "sold_out", eq: false },
              { column: "product_status", eq: "active" },
            ],
          },
        },
      }),
      int("qty", "Quantity", { default: 1, rules: { validation: { min: 1, max: 10 } } }),
      // What it was sold as, kept as it was.
      copied("sku", 40, "SKU", frozen("variant_id", "sku")),
      fk("product_id", "products", "Product", { ...opt, rules: frozen("variant_id", "product_id") }),
      fk("category_id", "categories", "Category", { ...opt, rules: frozen("variant_id", "category_id") }),
      copied("product_name", 80, "Product", frozen("variant_id", "product_name")),
      copied("colour", 40, "Colour", frozen("variant_id", "colour_label")),
      copied("size", 40, "Size", frozen("variant_id", "size_label")),
      copied("variant_label", 90, "Colour and size", { formula: { join: ["colour", " · ", "size"] } }),
      // The buyer's words, exactly as printed, trimmed; none on a product that takes none (the door holds it to the
      // product's limit, `lettering_max`). Plain text for every writer: letters of any script, spaces, simple
      // punctuation, four digits at most, never a link. A child's name: personal, never in a review or to a carrier.
      text("lettering", LETTERING_MOST, "Words printed on it", { ...opt, rules: { normalize: "trim", plainText: { digits: 4, max: LETTERING_MOST } } }),
      // The words as the buyer typed them, kept when the owner changes them on the buyer's word.
      copied("lettering_as_ordered", LETTERING_MOST, "Words as ordered", { stamp: { set: { copy: "lettering" }, on: onCreate, strict: true } }),
      // Why the owner changed the words (the buyer asked): written with the change, which the customer is told of by
      // e-mail. Who changed them and when is the history's; what was ordered stays in `lettering_as_ordered`.
      text("lettering_change_reason", 200, "Why the words changed", { ...opt, rules: { plainText: { digits: 12, max: 200 } } }),
      // The words between quotes and isolated, so a name in another script reads right in any language.
      copied("lettering_shown", LETTERING_MOST + 8, "Words, as shown", { formula: { join: ["\u2068\u201c", "lettering", "\u201d\u2069"] } }),
      // Colour, size and the words: what the packing slip and the e-mails print. `variant_label` stays without the
      // words: a review shows it to every visitor.
      copied("line_label", 140, "Colour, size and words", { formula: { join: ["variant_label", " · ", "lettering_shown"] } }),
      // The pieces made with the buyer's words: all of the line's, or none. They never come back but faulty, and a
      // paid order holding any is not the customer's to cancel. Taken once, when the line first holds words (its
      // create, as a rule), and kept: erasing a customer blanks the words on their kept orders, and a later save of
      // such a line must not count its pieces as plain (and so reopen a cancel or a return the words had closed).
      // Empty on a line made without words, which counts as none. Only Adminium writes it.
      figure("kept_back", "Pieces made with words", { stamp: { set: { copy: "qty" }, on: { column: "lettering", filled: true }, strict: true } }),
      figure("weight_g", "Weight a piece (g)", frozen("variant_id", "weight_g")),
      figure("line_weight_g", "Weight (g)", { formula: { mul: [c0("weight_g"), "qty"] } }),
      money("each", "Price", frozen("variant_id", "price")),
      money("line", "Line total", { formula: { mul: ["qty", c0("each")] } }),
      // This line's share of the order's reductions, decided by Offers & gift cards.
      amount("discount", "Reduction"),
      // The order's sales tax rate, kept with the line: what a return of it gives back (none where the prices include VAT).
      { ref: "tax_rate", type: "decimal", scale: 3, nullable: true, label: l("Sales tax (%)"), rules: frozen("order_id", "added_rate") },
      // Pieces in returns that still hold them; a declined return frees its pieces.
      figure("returned_qty", "Pieces in returns", { rollup: { from: "return_lines", via: "line_id", sum: "qty", unlessSet: "void_at", balance: { column: "returnable", of: "qty" }, cap: true } }),
      { ref: "returnable", type: "int", nullable: true, label: l("Pieces that may come back") },
      at("reviewed_at", "Reviewed", opt),
    ],
  },
  {
    // An e-gift card on an order: Offers & gift cards makes the card when the order is written, and loads,
    // activates and mails it once the order is paid.
    ref: "gift_lines",
    keep: KEPT_FOR_TAX,
    label: l("Gift card line"),
    labelPlural: l("Gift card lines"),
    keyField: "to_email",
    postings: [
      {
        id: "card-make",
        into: { addOn: "offers", ledger: "value", action: "issue" },
        needs: "gift-cards",
        via: "order_id",
        reserve: { on: { create: true } },
        // On the order's own moves: its `paid_at` is a total of its payments, which moves no posting of a line.
        post: { on: { to: ["paid"] } },
        reverse: { on: { to: ["cancelled"], from: ["paying", "awaiting_transfer"] } },
        map: { amount: "load_amount", to_name: "to_name", to_email: "to_email", message: "message", sender: "sender", language: "language" },
      },
      {
        id: "card-recall",
        into: { addOn: "offers", ledger: "value", action: "recall" },
        needs: "gift-cards",
        via: "order_id",
        // Every cancel of a card already live: a packed order is refunded in full too.
        post: { on: { to: ["cancelled"], from: ["paid", "packed", "sent"] } },
        map: { sale: { row: true } },
      },
    ],
    columns: [
      id,
      fk("order_id", "orders", "Order", { index: true }),
      // The amount is the shop's own row: a shopper picks one, and never types a figure.
      fk("amount_id", "gift_amounts", "Amount", { rules: { linkable: { where: [{ column: "active", eq: true }] } } }),
      money("amount", "Amount", frozen("amount_id", "amount")),
      money("load_amount", "Loaded", frozen("amount_id", "amount")),
      text("to_name", 80, "To", { ...opt, rules: { plainText: true } }),
      text("to_email", 254, "To e-mail", { semantic: "email", rules: { normalize: "email", validation: { format: "email" } } }),
      text("message", 200, "Message", { ...opt, rules: { plainText: { digits: 20, max: 200 } } }),
      // Who it is from: the order's own name.
      copied("sender", 80, "From", frozen("order_id", "name")),
      language("language", frozen("order_id", "language")),
    ],
  },
  {
    ref: "order_codes",
    label: l("Code on an order"),
    labelPlural: l("Codes on orders"),
    keyField: "typed",
    columns: [
      id,
      fk("order_id", "orders", "Order"),
      text("typed", 64, "Code as typed", opt),
      link("code_id", "offers", "codes", "Discount code"),
      link("voucher_id", "offers", "vouchers", "Voucher"),
      at("removed_at", "Removed", opt),
    ],
  },
  {
    // What was paid of an order: online through the pay page, by a gift card, or by a bank transfer the owner records.
    ref: "payments",
    keep: KEPT_FOR_TAX,
    label: l("Payment"),
    labelPlural: l("Payments"),
    keyField: "method",
    postings: [
      // A card pays what is left for goods when the row is made, and gets it back when the order is cancelled.
      {
        id: "card",
        into: { addOn: "offers", ledger: "value", action: "spend" },
        needs: "gift-cards",
        via: "order_id",
        post: { on: { create: true } },
        reverse: { on: { to: ["cancelled"] } },
        map: { card: "card_id", amount: "amount", due: { parent: "due_goods" }, balance_after: "card_balance_after" },
        only: { column: "card_code", set: true },
      },
    ],
    columns: [
      id,
      fk("order_id", "orders", "Order", { index: true }),
      choice("method", "Paid by", { online: "Online", gift_card: "Gift card", transfer: "Bank transfer", cash: "Cash" }, { default: "gift_card" }),
      text("client_key", 64, "Retry key", { ...opt, unique: true }),
      // The whole code, as typed: read by no page and no role.
      text("card_code", 64, "Card code", { ...opt, rules: { requiredWhen: { column: "method", in: ["gift_card"] } } }),
      link("card_id", "offers", "gift_cards", "Gift card", {
        lookup: { from: "card_code", table: { addOn: "offers", table: "gift_cards" }, column: "code", where: [{ column: "status", eq: "active" }] },
      }),
      text("card_last4", 4, "Card ending", { ...opt, rules: { codeLast4: { of: "card_code" } } }),
      // What it paid: the card's answer, the money taken online, or the transfer the owner recorded.
      amount("amount", "Paid"),
      amount("card_balance_after", "Left on the card"),
      money("returned", "Given back", { rollup: { from: "payment_refunds", via: "payment_id", sum: "counted", balance: { column: "may_return", of: "amount" }, cap: true } }),
      // What may still be given back of it, held by Adminium: however it was paid, whoever asks, and three at once.
      amount("may_return", "Can still be given back"),
      amount("refunded_elsewhere", "Given back at the service"),
      money("kept", "Kept", { formula: { sub: [c0("amount"), { add: [c0("returned"), c0("refunded_elsewhere")] }] } }),
      // When it landed: the payment page's moment, the day the owner says a transfer came, or, for a gift card, the
      // moment the card paid (stamped: nobody types it). An order a card pays in full counts its ships-by from it.
      // When it landed: the payment page's moment, the day the owner says a transfer came, or, for a gift card, the
      // moment the card paid. A card's is stamped (`now`, as no minutes from now: a stamp of that kind keeps what the
      // payment page and the owner write, and fires only when a card's code is given), so an order a card pays in
      // full counts its ships-by from it.
      at("paid_at", "Paid at", { ...opt, rules: stamp({ addMinutes: { minutes: 0 } }, { column: "card_code", filled: true }) }),
      text("note", 160, "Note", opt),
      text("made_by", 80, "Recorded by", { ...opt, rules: stamp({ byOrigin: { public: "customer", staff: "user-name" } }, onCreate) }),
      text("payment_ref", 64, "Online payment reference", { ...opt, unique: true }),
      text("provider", 40, "Paid through", opt),
    ],
  },
  {
    // Money given back: online through the service it came by (Adminium sends it), to a gift card, or by hand
    // for a bank transfer (a row that records it was sent).
    ref: "payment_refunds",
    keep: KEPT_FOR_TAX,
    label: l("Refund"),
    labelPlural: l("Refunds"),
    keyField: "reason",
    postings: [
      {
        id: "card-refund",
        into: { addOn: "offers", ledger: "value", action: "refund" },
        needs: "gift-cards",
        post: { on: { create: true } },
        map: { amount: "amount", against_table: { value: "ecommerce-shop:payments" }, against_row: "payment_id" },
        only: { column: "method", eq: "gift_card" },
      },
      // What was given back takes the order's points back in the same proportion, a second refund only what it adds; a
      // refund the payment service never sent puts them back.
      {
        id: "points-back",
        into: { addOn: "offers", ledger: "points", action: "points-return" },
        needs: "points",
        via: "order_id",
        post: { on: { column: "points_back", set: true, own: true } },
        reverse: { on: { column: "refund_state", in: ["not-sent"], own: true } },
        map: { order: "order_id", amount: "amount", order_base: { parent: "net" }, order_total: { parent: "total" }, app: { value: "ecommerce-shop" } },
      },
      // The same, by what of it is for goods: shipping given back alone takes no points, all the goods take them all.
      {
        id: "points-back-goods",
        into: { addOn: "offers", ledger: "points", action: "points-return" },
        needs: "points",
        via: "order_id",
        post: { on: { column: "points_back_goods", set: true, own: true } },
        reverse: { on: { column: "refund_state", in: ["not-sent"], own: true } },
        map: { order: "order_id", amount: "amount", order_base: { parent: "net" }, order_total: { parent: "total" }, goods: "goods", order_goods: { parent: "goods_paid" }, app: { value: "ecommerce-shop" } },
      },
    ],
    columns: [
      id,
      fk("payment_id", "payments", "Payment", { index: true }),
      text("client_key", 64, "Retry key", { ...opt, unique: true }),
      fk("order_id", "orders", "Order", { ...opt, rules: frozen("payment_id", "order_id") }),
      fk("return_id", "returns", "Return", opt),
      choice("method", "Given back", { online: "Online", gift_card: "To the gift card", transfer: "By bank transfer", cash: "In cash" }, { rules: frozen("payment_id", "method") }),
      { ref: "amount", type: "decimal", scale: "currency", label: l("Amount"), rules: { validation: { min: 0.01 } } },
      text("reason", 120, "Reason", opt),
      at("made_at", "Made", { ...opt, rules: stamp("now", onCreate) }),
      text("made_by", 80, "Made by", { ...opt, rules: stamp({ byOrigin: { public: "customer", staff: "user-name" } }, onCreate) }),
      bool("automatic", "Refunded automatically", false),
      choice("refund_state", "Refund", { asked: "Asked", pending: "On its way", done: "Refunded", "not-sent": "Not sent" }, opt),
      // The day a refund that was asked for went through, as a bookkeeper asks for it; empty where the money was given back at once.
      at("refund_done_at", "Refund done", { ...opt, rules: { personal: false, stamp: { set: "now", on: onState("refund_state", "done") } } }),
      text("provider_ref", 255, "Refund reference", opt),
      money("counted", "Counted", { formula: { if: [{ eq: ["refund_state", "not-sent"] }, 0, "amount"] } }),
      // Whether the order was one points are kept for: only then is Offers told of what went back.
      int("points_on", "Counts for points", { ...opt, hidden: true, rules: { personal: false, ...frozen("order_id", "points_on") } }),
      // What of it is for goods. A return knows: its pieces, beside the shipping given back with them. A refund without
      // one counts as goods first (Offers never takes more points than the goods brought).
      money("return_goods", "The return's pieces", { personal: false, ...frozen("return_id", "refund_goods") }),
      money("return_amount", "The return's refund", { personal: false, ...frozen("return_id", "refund_amount") }),
      money("goods", "For goods", { personal: false, formula: { if: [{ isNull: "return_id" }, "amount", { min: ["amount", { round: [{ div: [{ mul: ["amount", c0("return_goods")] }, "return_amount"] }, 2] }] }] } }),
      int("points_rated", "Points by what is for goods", { ...opt, hidden: true, rules: RATED }),
      int("points_back", "Takes points back", { ...opt, hidden: true, rules: { personal: false, formula: POINTS_BACK } }),
      int("points_back_goods", "Takes points back for the goods", { ...opt, hidden: true, rules: { personal: false, formula: POINTS_BACK_GOODS } }),
    ],
  },
  {
    ref: "returns",
    keep: KEPT_FOR_TAX,
    label: l("Return"),
    labelPlural: l("Returns"),
    keyField: "number",
    states: {
      column: "status",
      initial: "asked",
      strict: true,
      moves: {
        asked: [{ to: "approved", roles: ["owner", "manager"] }, { to: "declined", roles: ["owner", "manager"], requires: { where: [{ column: "staff_reason", isNull: false }] } }],
        approved: [{ to: "received", roles: ["owner", "manager", "packer"] }, { to: "declined", roles: ["owner", "manager"], requires: { where: [{ column: "staff_reason", isNull: false }] } }],
        // Refunded once its refunds cover what it gives back.
        received: [{ to: "refunded", roles: ["owner", "manager"], requires: { where: [{ column: "refund_short", lte: 0 }] } }],
      },
      lock: { when: ["declined", "refunded"], except: ["staff_note"] },
      children: {
        return_lines: { via: "return_id", changeIn: ["asked", "approved", "received"], createIn: ["asked"] },
      },
    },
    columns: [
      id,
      int("number_seq", "Number (running)", { ...opt, rules: { sequence: { gapless: true, startSetting: setting("first_return_number") } } }),
      text("number", 16, "Number", { ...opt, unique: true, rules: { format: { from: "number_seq", prefix: "RT-" } } }),
      fk("order_id", "orders", "Order", { rules: { linkable: { where: [{ column: "status", eq: "shipped" }] } } }),
      // The signed-in customer who asked it; a return asked through the order's own link has none.
      fk("customer_id", "customers", "Customer", opt),
      copied("order_number", 16, "Order number", frozen("order_id", "number")),
      text("client_key", 64, "Retry key", { ...opt, unique: true }),
      choice("status", "Status", RETURN_STATES, {
        default: "asked",
        tones: { asked: "info", approved: "accent", declined: "neutral", received: "warn", refunded: "pos" },
      }),
      choice("reason", "Why", RETURN_REASONS),
      text("note", 500, "The customer's note", { ...opt, rules: { plainText: { digits: 12, max: 500 } } }),
      // The customer's own carrier number for the parcel coming back.
      text("tracking", 64, "Tracking number", opt),
      // What the customer reads when the shop declines it.
      text("staff_reason", 280, "Why we declined", opt),
      text("staff_note", 500, "Note for the shop", opt),
      // What it gives back: what the customer paid for those pieces, worked out by Adminium from the lines.
      money("refund_goods", "Refund for the pieces", { rollup: { from: "return_lines", via: "return_id", sum: "refund" } }),
      // A faulty item's shipping, given back too when the shop says so: never more than the order's shipping.
      price("shipping_refund", "Shipping given back", { ...opt, rules: { validation: { min: 0 } } }),
      money("refund_amount", "Refund", { formula: { add: [c0("refund_goods"), c0("shipping_refund")] } }),
      money("refunded_total", "Refunded", { rollup: { from: "payment_refunds", via: "return_id", sum: "counted" } }),
      money("refund_short", "Still to refund", { formula: { sub: [c0("refund_amount"), c0("refunded_total")] } }),
      at("asked_at", "Asked", { ...opt, rules: stamp("now", onCreate) }),
      at("approved_at", "Approved", { ...opt, rules: stamp("now", onState("status", "approved")) }),
      at("declined_at", "Declined", { ...opt, rules: stamp("now", onState("status", "declined")) }),
      at("received_at", "Received", { ...opt, rules: stamp("now", onState("status", "received")) }),
      text("received_by", 80, "Received by", { ...opt, rules: stamp("user-name", onState("status", "received")) }),
      at("refunded_at", "Refunded at", { ...opt, rules: stamp("now", onState("status", "refunded")) }),
      // Send it back by this day: five shipping days from the approval, told in the "Return approved" e-mail.
      date("send_by", "Send it back by", { ...opt, rules: stamp({ addWorkingDays: { from: "now", days: 5, weekdays: SHIP_DAYS, closures: CLOSURES } }, onState("status", "approved")) }),
      language("language", frozen("order_id", "language")),
    ],
  },
  {
    ref: "return_lines",
    keep: KEPT_FOR_TAX,
    label: l("Returned piece"),
    labelPlural: l("Returned pieces"),
    keyField: "sku",
    postings: [
      // Back in stock when the piece is received, unless the shop says it is not fit to sell. Said on the piece itself
      // (the desk's Received marks each piece, then moves the return): a piece hanging its posting off its return could
      // not be made through the order's own link, where each piece is its own write.
      {
        id: "restock",
        into: { addOn: "inventory", ledger: "stock", action: "return" },
        needs: "stock",
        post: { on: { column: "received_at", set: true } },
        only: { column: "restock", eq: true },
        map: { what: "variant_id", quantity: "qty", paper: { value: true } },
      },
    ],
    columns: [
      id,
      fk("return_id", "returns", "Return", { index: true }),
      fk("line_id", "order_lines", "Order line", { index: true, rules: { linkable: { same: [{ column: "order_id", as: "return_id.order_id" }] } } }),
      int("qty", "Pieces", { default: 1, rules: { validation: { min: 1, max: 10 } } }),
      fk("variant_id", "variants", "Variant", { ...opt, rules: frozen("line_id", "variant_id") }),
      copied("sku", 40, "SKU", frozen("line_id", "sku")),
      copied("product_name", 80, "Product", frozen("line_id", "product_name")),
      copied("variant_label", 90, "Colour and size", frozen("line_id", "variant_label")),
      copied("line_label", 140, "Colour, size and words", frozen("line_id", "line_label")),
      // A piece made with the buyer's words comes back only as faulty: the line's pieces made so, the return's reason, and
      // whether this piece is refused for it (the shop's return doors hold it to 0).
      figure("line_kept_back", "Pieces made with words", frozen("line_id", "kept_back")),
      copied("return_reason", 16, "Why", frozen("return_id", "reason")),
      figure("refused_words", "Made with words, not faulty", { formula: { if: [{ and: [{ gt: [c0("line_kept_back"), 0] }, { neq: ["return_reason", "faulty"] }] }, 1, 0] } }),
      // What the customer paid a piece: the price, less its share of the reductions, plus its tax.
      figure("line_qty", "Pieces bought", frozen("line_id", "qty")),
      money("line_paid", "Paid for the line", frozen("line_id", "line")),
      money("line_discount", "Its reduction", frozen("line_id", "discount")),
      { ref: "tax_rate", type: "decimal", scale: 3, nullable: true, label: l("Sales tax (%)"), rules: frozen("line_id", "tax_rate") },
      money("refund", "Refund", {
        formula: {
          round: [
            {
              mul: [
                { div: [{ mul: [{ sub: [c0("line_paid"), c0("line_discount")] }, "qty"] }, { max: [1, c0("line_qty")] }] },
                { add: [1, { div: [c0("tax_rate"), 100] }] },
              ],
            },
            2,
          ],
        },
      }),
      // Put back in stock when it comes in: said at Received, off for a faulty piece.
      bool("restock", "Put back in stock", true),
      // Where its return is, kept with it: a piece is received once its return is approved, never before.
      copied("return_status", 16, "Return", follow("return_id", "status")),
      // Marked by the desk's Received, one piece at a time; the moment it was is Adminium's.
      { ref: "received", type: "bool", default: false, label: l("Received"), rules: { changes: [{ to: [true], while: { column: "return_status", in: ["approved"] } }] } },
      at("received_at", "Received at", { ...opt, rules: stamp("now", { column: "received", values: [true] }) }),
      // Set by the desk's Decline, on each piece before the return moves: its pieces are free to come back in another.
      // (A copy that follows the return cannot feed the order line's total; the desk writes it in the same sheet.)
      at("void_at", "Freed", opt),
    ],
  },
  {
    ref: "restock_requests",
    label: l("Back-in-stock request"),
    labelPlural: l("Back-in-stock requests"),
    keyField: "variant_id",
    unique: [["variant_id", "customer_id"]],
    columns: [
      id,
      fk("variant_id", "variants", "Variant", { rules: { linkable: { where: [{ column: "active", eq: true }] } } }),
      fk("customer_id", "customers", "Customer"),
      copied("sku", 40, "SKU", frozen("variant_id", "sku")),
      language("language"),
      at("asked_at", "Asked", { ...opt, rules: stamp("now", onCreate) }),
      at("notified_at", "Told", opt),
    ],
  },
  {
    ref: "enquiries",
    label: l("Message"),
    labelPlural: l("Messages"),
    keyField: "topic",
    states: { column: "status", initial: "new", moves: { new: ["answered", "closed"], answered: ["closed", "new"], closed: ["new"] } },
    columns: [
      id,
      text("name", 80, "Name", { semantic: "name" }),
      text("email", 254, "E-mail", { semantic: "email", rules: { normalize: "email", validation: { format: "email" } } }),
      choice("topic", "Topic", { order: "An order", product: "A product", returns: "A return", other: "Something else" }),
      text("message", 1000, "Message", { rules: { plainText: { digits: 20, max: 1000 } } }),
      // An order number as typed: free text, never looked up.
      text("order_number", 16, "Order number", opt),
      language("language"),
      choice("status", "Status", { new: "New", answered: "Answered", closed: "Closed" }, { default: "new", tones: { new: "info", answered: "pos", closed: "neutral" } }),
      text("client_key", 64, "Retry key", { ...opt, unique: true }),
      at("created_at", "Sent", { ...opt, rules: stamp("now", onCreate) }),
    ],
  },
  {
    // The footer's newsletter box, without Forms & surveys: an address and its yes, found or made as a customer.
    ref: "news_signups",
    label: l("Newsletter sign-up"),
    labelPlural: l("Newsletter sign-ups"),
    keyField: "email",
    columns: [
      id,
      text("email", 254, "E-mail", { semantic: "email", rules: { normalize: "email", validation: { format: "email" } } }),
      language("language"),
      bool("news", "News e-mails", false),
      fk("customer_id", "customers", "Customer", opt),
      text("client_key", 64, "Retry key", { ...opt, unique: true }),
      at("created_at", "Signed up", { ...opt, rules: stamp("now", onCreate) }),
    ],
  },
  WITHDRAWALS,
  {
    ref: "messages",
    label: l("E-mail"),
    labelPlural: l("E-mails"),
    keyField: "kind",
    columns: [
      id,
      choice("kind", "Kind", EMAIL_KINDS),
      // `held`: a cancellation's receipt past the day's cap (Adminium 0.3.86 `dailyCap`), kept until staff let it go.
      choice("status", "Status", { queued: "Going out", sent: "Sent", failed: "Not sent", skipped: "Skipped", held: "Held: today's limit reached" }, {
        default: "queued",
        tones: { queued: "info", sent: "pos", failed: "danger", skipped: "neutral", held: "warn" },
      }),
      text("to_address", 254, "Sent to", { ...opt, semantic: "email" }),
      text("language", 16, "Language", opt),
      fk("order_id", "orders", "Order", opt),
      // The line a review request is about: what its link reviews (copied from the order's own `line_id`).
      fk("line_id", "order_lines", "Order line", opt),
      fk("return_id", "returns", "Return", opt),
      fk("enquiry_id", "enquiries", "Message", opt),
      fk("customer_id", "customers", "Customer", opt),
      fk("request_id", "restock_requests", "Back-in-stock request", opt),
      fk("signup_id", "news_signups", "Newsletter sign-up", opt),
      // OS-L: a cancellation's receipt, to the address the customer typed.
      fk("withdrawal_id", "withdrawals", "Cancellation", opt),
      at("due", "Due", opt),
      at("created_at", "Created", { ...opt, rules: stamp("now", onCreate) }),
      at("sent_at", "Sent", opt),
      text("error", 500, "What went wrong", opt),
      text("repeat_key", 64, "Resend key", opt),
      choice("skip_reason", "Why it was skipped", {
        overtaken: "A later e-mail took its place",
        paid: "Paid",
        void: "Void",
        "no-longer-needed": "No longer needed",
        "by-hand": "Skipped by hand",
      }, opt),
    ],
  },
  {
    // The points program as Offers & gift cards has it, in one row: Offers keeps its rules off every public page, and a
    // customer must read the terms before they say yes. The owner's desk writes the row as it opens, and marks it off once
    // Offers is gone or its points are (`src/desk/points.tsx`). It is set in Offers, never here.
    ref: "points_rules",
    label: l("Points program"),
    labelPlural: l("Points program"),
    keyField: "name",
    columns: [
      id,
      // One row, whichever screen wrote it first.
      text("name", 16, "Name", { default: "points", unique: true, rules: { personal: false } }),
      // 1 while points are on in Offers, empty otherwise: every order keeps it as it was when it was made.
      int("points_on", "Points are on", { ...opt, rules: { personal: false } }),
      choice("points_by", "Points are counted by", { money: "Money spent", order: "Order" }, opt),
      { ref: "points_each", type: "decimal", scale: 2, nullable: true, label: l("Points for each"), rules: { personal: false } },
      price("points_from", "Points from an order of", { ...opt, rules: { personal: false } }),
      int("points_months", "Months points are kept", { ...opt, rules: { personal: false } }),
      int("points_warn_days", "Days a customer is told before points end", { ...opt, rules: { personal: false } }),
      { ref: "points_terms", type: "text", nullable: true, label: l("Terms of the points program"), rules: { personal: false } },
      // 1 once Offers takes the moment an order was made and what of a refund is goods (1.0.62).
      int("points_rated", "Points at the rate of the day", { ...opt, rules: { personal: false } }),
    ],
  },
];

/**
 * Goods given to the buyer in person: a pickup, a sale at the counter, or an order unpacked while the van was out with
 * it that the driver handed over all the same. Never a parcel, never gift cards alone.
 */
function handOver() {
  return {
    to: "handed",
    roles: ["owner", "manager", "packer"],
    requires: {
      where: [
        { column: "kind", eq: "goods" },
        { column: "in_person", eq: 1 },
      ],
    },
  };
}

/** A move to cancelled: always with its reason. */
function cancel() {
  return { to: "cancelled", requires: { where: [{ column: "cancel_reason", isNull: false }] } };
}

settleEuSwitch(TABLES);

export const TABLE_REFS = TABLES.map((t) => t.ref);
