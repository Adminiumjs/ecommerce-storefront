/**
 * What the shop's pages may read and write, through two browser keys.
 *
 * The `customer` key is the shop's: the catalogue (products on sale, their
 * colours, sizes, pictures and variants), filtered, searched, sorted and
 * paged by Adminium; the stock words of a variant (Inventory's "In stock",
 * "Only 3 left", "Sold out"); the shipping services and their prices; the
 * states shipped to and their tax; the shop's public settings; placing an
 * order with its lines, gift cards, codes and a gift card's payment in one
 * write, priced by Adminium and checked against the total the shopper saw;
 * a message to the shop, and the newsletter box. Once a customer signs in
 * with a code e-mailed to them: their own orders, returns and receipts, a
 * return asked, a review sent, "tell me when it's back".
 *
 * The `link` key opens one order by the code in its own link — the link its
 * e-mails carry, its code in the address's fragment — so the customer can
 * follow it, cancel it while it is not packed, and ask to send something
 * back, without signing in.
 *
 * Orders are placed through four doors: goods or gift cards alone, each to be
 * paid online (open while the shop takes payments online, to guests too) or
 * by bank transfer (open while it takes none and its owner said yes to
 * transfers, to a signed-in customer only, two unpaid at most).
 *
 * What never leaves through these keys: another customer's anything, the
 * desk's notes, the bank details (only on the customer's own transfer order),
 * Inventory's figures (only its words), the order's link code and retry key.
 */
import { withdrawEntry } from "@adminiumjs/legal-kit/manifest";
import { NEWS_TICK } from "./people.ts";
import { COUNTED, LETTERING_MOST, setting, THEME_SETTINGS } from "./tables.ts";

export const LINK_KEY = "link";
export const PUBLIC_KEYS = { [LINK_KEY]: {} };

/** Where the shop's own van is with an order, as its customer sees it. */
export const DELIVERY_SELECT = ["delivery_stage", "delivery_how", "delivered_at", "window_from", "window_to", "delivery_day", "again_on"];

/** What a customer sees of an order: its progress, their details, what it costs. Never the desk's note or who packed it. */
export const ORDER_SELECT = [
  "id",
  "number",
  "status",
  "kind",
  "pay_method",
  "name",
  "email",
  "pickup",
  "pickup_note",
  "ship_name",
  "address_line1",
  "address_line2",
  "city",
  "zip",
  "region_id",
  "state_code",
  "ship_country",
  "offer_id",
  "service_id",
  "tax_rate",
  "tax_mode",
  "vat_rate",
  "free_from",
  "goods",
  "discount",
  "net",
  "shipping",
  "before_tax",
  "tax",
  "vat",
  "gifts",
  "total",
  "paid",
  "due",
  "refunded",
  "pieces",
  "lettered_pieces",
  "self_cancel",
  "placed_at",
  "pay_by",
  "transfer_by",
  "transfer_note",
  "paid_at",
  "ships_by",
  "arrives_from",
  "arrives_to",
  "est_ships_by",
  "est_from",
  "est_to",
  "packed_at",
  "shipped_at",
  "carrier",
  "tracking",
  "cancelled_at",
  "cancel_reason",
  "link_expires",
  "customer_proved",
  // Our own van: its day, and how far the delivery is. How it ended is told as a figure: a reason the shop wrote for itself stays with the shop.
  "by_van",
  "van_day",
  "est_van_day",
  ...DELIVERY_SELECT,
];

/** A line's words, as the buyer's own order shows them (never in the answer to placing it, which goes to whoever placed it). */
export const LINE_WORDS = ["lettering", "line_label", "kept_back"];

/** What placing an order answers: its figures and progress, never the shopper's own details back. */
export const PLACED_SELECT = ORDER_SELECT.filter((c) => !["name", "email", "ship_name", "address_line1", "address_line2", "city", "zip", "transfer_note", ...DELIVERY_SELECT].includes(c));
/** A bank-transfer order's answer adds the bank details to pay into: the customer's own, for their own order. */
export const PLACED_TRANSFER_SELECT = [...PLACED_SELECT, "transfer_note"];

export const LINE_SELECT = ["id", "order_id", "variant_id", "qty", "sku", "product_id", "product_name", "colour", "size", "variant_label", "each", "line", "discount", "returned_qty", "returnable", "reviewed_at", ...LINE_WORDS];
export const GIFT_SELECT = ["id", "order_id", "amount_id", "amount", "to_name", "to_email", "message", "sender"];
export const PAYMENT_SELECT = ["id", "order_id", "method", "amount", "returned", "kept", "card_last4", "paid_at", "provider"];
export const REFUND_SELECT = ["id", "payment_id", "order_id", "return_id", "method", "amount", "refund_state", "made_at"];
export const RETURN_SELECT = ["id", "number", "order_id", "order_number", "status", "reason", "note", "tracking", "staff_reason", "refund_goods", "shipping_refund", "refund_amount", "refunded_total", "asked_at", "approved_at", "declined_at", "received_at", "refunded_at"];
export const RETURN_LINE_SELECT = ["id", "return_id", "line_id", "qty", "sku", "product_name", "variant_label", "refund", "line_label"];

/**
 * A customer's receipt, for an order that was paid: it says the money was received, so Adminium draws none before. Asked
 * for while the order waits for its money, it is not there; one they had stays theirs, also after a cancel or a refund.
 */
const RECEIPT = [{ kind: "receipt", when: { status: COUNTED } }];

/**
 * The customer's own moves: a cancel while the order is not packed, with their own reason; and "paid" once a gift
 * card covered it all, while it waits for its money. The table's moves hold each: a paying order is cancelled by the
 * clock alone (its move waits for the deadline), and it is paid only when nothing is left to pay (`due ≤ 0`).
 */
const OWN_MOVES = {
  writable: ["status", "cancel_reason"],
  writableValues: { status: ["cancelled", "paid"], cancel_reason: ["customer"] },
  // Never a paid order holding pieces made with the customer's words: those may be printed the moment it is paid.
  writableWhen: { status: ["paying", "paid", "awaiting_transfer"], self_cancel: [1] },
};

/** The rows under an order, read where the order is. */
function underOrder(key?: string) {
  const keyed = key === undefined ? {} : { key };
  return [
    { table: "order_lines", ...keyed, methods: ["GET"], level: "verified", visibleWith: { table: "orders", via: "order_id" }, select: LINE_SELECT },
    { table: "gift_lines", ...keyed, methods: ["GET"], level: "verified", visibleWith: { table: "orders", via: "order_id" }, select: GIFT_SELECT },
    { table: "payments", ...keyed, methods: ["GET"], level: "verified", visibleWith: { table: "orders", via: "order_id" }, select: PAYMENT_SELECT },
    { table: "payment_refunds", ...keyed, methods: ["GET"], level: "verified", visibleWith: { table: "orders", via: "order_id" }, select: REFUND_SELECT },
    // The customer's own carrier number for the parcel coming back, typed once the return is approved.
    {
      table: "returns",
      ...keyed,
      methods: ["GET", "PATCH"],
      level: "verified",
      visibleWith: { table: "orders", via: "order_id" },
      select: RETURN_SELECT,
      writable: ["tracking"],
      writableWhen: { status: ["approved"] },
    },
    { table: "return_lines", ...keyed, methods: ["GET"], level: "verified", visibleWith: { table: "returns", via: "return_id" }, select: RETURN_LINE_SELECT },
  ];
}

// ── the catalogue ────────────────────────────────────────────────────────────

const ON_SALE = [{ column: "product_status", op: "eq", value: "active" }];

export const PRODUCT_SELECT = ["id", "name", "slug", "category_id", "category_name", "price", "blurb", "description", "specs", "size_guide_id", "size_name", "featured", "new_until", "position", "created_at", "variants_count", "takes_lettering", "lettering_max", "lettering_prompt", "lettering_hint"];
export const VARIANT_SELECT = ["id", "product_id", "colour_id", "size_id", "colour_code", "size_code", "colour_label", "size_label", "sku", "price_delta", "price", "active", "sold_out", "category_id"];
export const OPTION_SELECT = ["id", "product_id", "kind", "code", "label", "hex", "position"];
export const PICTURE_SELECT = ["id", "product_id", "colour_id", "picture", "alt", "position"];

/** OS-L: the legal texts the shop's pages draw, and whether its EU parts show (worked out by Adminium: `eu_on`). */
export const LEGAL_SELECT = ["eu_on", "legal_notice", "withdrawal_info"];

/** The shop's public face: its words and promises, how it takes orders. Never the bank details: those are on the customer's own order. */
export const SETTINGS_SELECT = ["id", "shop_name", "email", "phone", "address_line1", "address_line2", "city", "state_code", "zip", "taking_orders", "pay_hold_minutes", "transfer_on", "transfer_days", "return_days", "refund_shipping_faulty", "max_pieces", "promise_1", "promise_2", "promise_3", "about", "privacy", "terms", "shipping_text", "returns_text", "review_link", "reviews_on", "reviews_public", "reviews_publish", "logo", "tab_icon", "home_title", "home_sub", "shop_language", "announcement_on", "announcement_text", "announcement_link", "skin", ...THEME_SETTINGS.map((c) => c.ref), "home_country", "tax_mode", "vat_rate", "email_optional", ...LEGAL_SELECT];

/**
 * What a look at one of the shop's products is counted under on the owner's Visitors tab (Adminium 0.3.98: "Products:
 * views", "Top: Products"): a read of one product's row, by its page, and never a list. Nothing else the shop reads is
 * a look at something for sale: an order, a return, a gift card's balance or a shopper's details never is.
 */
export const COUNTED_PRODUCTS = "Products";

const CATALOGUE = [
  {
    table: "products",
    methods: ["GET"],
    select: PRODUCT_SELECT,
    // A look at one product's page is counted for the Visitors tab, under the name the desk gives them.
    counted: COUNTED_PRODUCTS,
    filters: [{ column: "status", op: "eq", value: "active" }],
    filterable: [{ column: "id", ops: ["eq", "in"] }, "category_id", { column: "price", ops: ["gte", "lte"] }, "featured", "slug"],
    searchable: ["name", "category_name"],
    orderable: ["position", "created_at", "price", "name"],
    via: { entry: "variants", on: "product_id", columns: ["colour_code", "size_code", "sold_out"] },
    count: true,
    pagination: { defaultLimit: 12, maxLimit: 48, order: "position.asc" },
  },
  {
    table: "variants",
    methods: ["GET"],
    select: VARIANT_SELECT,
    filters: [...ON_SALE, { column: "active", op: "eq", value: true }],
    filterable: ["product_id", { column: "id", ops: ["eq", "in"] }],
    pagination: { defaultLimit: 60, maxLimit: 100, order: "id.asc" },
  },
  { table: "option_values", methods: ["GET"], select: OPTION_SELECT, filters: ON_SALE, filterable: ["product_id"], pagination: { defaultLimit: 100, maxLimit: 100, order: "position.asc" } },
  { table: "product_pictures", methods: ["GET"], select: PICTURE_SELECT, filters: ON_SALE, filterable: ["product_id"], pictures: ["picture"], pagination: { defaultLimit: 100, maxLimit: 100, order: "position.asc" } },
  { table: "categories", methods: ["GET"], select: ["id", "name", "slug", "icon", "picture", "position", "products_count"], pictures: ["picture"] },
  { table: "size_guides", methods: ["GET"], select: ["id", "name", "columns_json", "rows_json", "note"] },
  // Whether a variant is in: Inventory's own words, and how many are left only as its owner set it.
  { table: "variants", kind: "availability", methods: ["GET"], words: "inventory:stock" },
  { table: "shipping_services", methods: ["GET"], select: ["id", "code", "label", "transit_min", "transit_max", "position", "own_van"], filters: [{ column: "active", op: "eq", value: true }] },
  { table: "shipping_offers", methods: ["GET"], select: ["id", "service_id", "zone_id", "price", "free_from", "service_label", "transit_min", "transit_max", "pickup", "pickup_note", "email_optional", "own_van"], filters: [{ column: "active", op: "eq", value: true }] },
  { table: "regions", methods: ["GET"], select: ["id", "code", "name", "zone_id", "tax_rate", "country"], filters: [{ column: "active", op: "eq", value: true }], pagination: { defaultLimit: 60, maxLimit: 60, order: "name.asc" } },
  { table: "zones", methods: ["GET"], select: ["id", "code", "label"] },
  {
    table: "closures",
    methods: ["GET"],
    select: ["id", "from_date", "to_date", "reason"],
    filters: [
      { column: "active", op: "eq", value: true },
      { column: "to_date", op: "from-today" },
    ],
  },
  { table: "gift_amounts", methods: ["GET"], select: ["id", "amount", "position"], filters: [{ column: "active", op: "eq", value: true }] },
  // On every customer surface (Adminium 0.3.83), a closed one too: they carry the legal texts and whether the EU parts
  // show, and the shop's name and look the legal pages are drawn in beside them.
  { table: "settings", methods: ["GET"], select: SETTINGS_SELECT, pictures: ["logo", "tab_icon", "hero_picture", "story_picture"], everySurface: true },
];

/** The points program: whether it is on, what an order brings, how long points are kept, and the terms a customer says yes to. */
export const POINTS_SELECT = ["id", "points_on", "points_by", "points_each", "points_from", "points_months", "points_warn_days", "points_terms", "points_rated"];

// ── placing an order ─────────────────────────────────────────────────────────

/**
 * A line's limits: a variant and its words a line, ten of it at most, so many pieces an order (a setting). The words
 * are plain text (letters of any script, spaces, simple punctuation, four digits at most, never a link) and no longer
 * than the product allows: none at all on a product that takes none (its `lettering_max` is 0). Forty lines: a club's
 * named shirts are a line each.
 */
export const LETTERING_FITS = { column: "lettering", length: true, lte: { via: "variant_id", column: "lettering_max" } };
const LINES = {
  via: "order_id",
  writable: ["variant_id", "qty", "lettering"],
  requires: ["variant_id"],
  select: LINE_SELECT.filter((c) => c !== "order_id" && !LINE_WORDS.includes(c)),
  max: 40,
  sumMax: { column: "qty", max: setting("max_pieces") },
  plainText: [{ column: "lettering", digits: 4, max: LETTERING_MOST }],
  agrees: [LETTERING_FITS],
};
/** A returned piece made with the buyer's words comes back only as faulty (its `refused_words` is then 0). */
const FAULTY_IF_WORDS = { column: "refused_words", eq: { value: 0 } };
/** A gift card bought: its amount the shop's own, a message of plain text; five an order at most. */
const GIFTS = {
  via: "order_id",
  writable: ["amount_id", "to_name", "to_email", "message"],
  requires: ["amount_id", "to_email"],
  select: GIFT_SELECT.filter((c) => c !== "order_id"),
  max: 5,
  plainText: ["to_name"],
};
const CODES = { via: "order_id", writable: ["typed"], select: ["id", "typed"], max: 4 };
/** One gift card paying, by its code: what it pays is the card's and the order's to say, never more than the goods. */
const CARD = { via: "order_id", writable: ["card_code"], select: ["id", "amount", "card_last4"], max: 1 };

type Kind = "goods" | "gift";

/**
 * The checkout's box (plan 91, Q10): ticked, the buyer's standing "no" to review requests, kept by Adminium's consent
 * log with the sentence they saw. A "no" is safe from a stranger: it only stops mail. Its own column on the order, by the
 * engine's rule (the customer's `news` is the newsletter's yes).
 */
export const NO_REVIEWS = {
  column: "no_review_request",
  purpose: "surveys",
  means: "no",
  wording: {
    version: 1,
    text: {
      "en-US": "Don't send me a review request after my order",
      "de-DE": "Senden Sie mir nach meiner Bestellung keine Bewertungsanfrage",
      "fr-FR": "Ne m'envoyez pas de demande d'avis après ma commande",
      "da-DK": "Send mig ikke en anmodning om anmeldelse efter min ordre",
      "cs-CZ": "Neposílejte mi po objednávce žádost o recenzi",
      "ar-EG": "لا ترسلوا لي طلب تقييم بعد طلبي",
      "zh-CN": "下单后请勿向我发送评价请求",
      "zh-TW": "下單後請勿傳送評價邀請給我",
    },
  },
} as const;
type Pay = "online" | "transfer";

/**
 * An order's door. A pickup order (goods collected at the shop, owner 2026-12-01) is a door of its own: no address,
 * a phone number instead, and `pickup` set by the door, never by the shopper, so its shipping must be a pickup one
 * (`orders.offer_id`'s `same`).
 *
 * A guest's goods may go without an e-mail address where the shop allows it, for every order or with a service that
 * says so (owner, 2026-12-01): a door of its own, online only, that takes no e-mail and so finds and makes no customer
 * (Adminium's `identity` refuses a guest's create without an address). Whether it may is the order's own
 * `email_needed`, worked out from the shop's setting and the service: while it is 1 the e-mail stays required.
 */
function placeOrder(kind: Kind, pay: Pay, pickup = false, noEmail = false) {
  const goods = kind === "goods";
  const online = pay === "online";
  const sent = goods && !pickup;
  const email = noEmail ? [] : ["email"];
  return {
    table: "orders",
    methods: ["POST"],
    humanCheck: true,
    level: "verified",
    select: online ? PLACED_SELECT : PLACED_TRANSFER_SELECT,
    writable: [
      "name",
      ...email,
      "language",
      "client_key",
      // The legal texts version the page showed (Adminium 0.3.86 `legalVersion`): sent only where the install's config
      // says it takes one (`legal.legalVersion`), so a build serving an install not yet updated sends none.
      "legal_version",
      // The checkout's "no" to a review request: only where the order has an address to be asked at.
      ...(noEmail ? [] : ["no_review_request"]),
      // How points count, as the page said it to the customer. Offers & gift cards goes by it only where such a rate was
      // in force as the order was made, so what a browser writes here is worth nothing by itself.
      ...(noEmail ? [] : ["rate_each", "rate_by", "rate_from"]),
      ...(sent ? ["ship_name", "address_line1", "address_line2", "city", "zip", "region_id", "offer_id", "phone"] : []),
      ...(pickup ? ["ship_name", "region_id", "offer_id", "phone"] : []),
    ],
    requires: sent ? ["name", ...email, "ship_name", "address_line1", "city", "zip", "region_id", "offer_id"] : pickup ? ["name", ...email, "region_id", "offer_id", "phone"] : ["name", ...email],
    // Every goods order says whether it is collected: Adminium's `linkable.same` on offer_id reads the written values, not
    // the column's default, so an order that left `pickup` out matched no service at all (0.2.23, owner 2026-12-01).
    defaults: { kind, pay_method: pay, ...(goods ? { pickup } : {}), ...(online ? {} : { status: "awaiting_transfer" }) },
    requireSetting: [setting("taking_orders"), ...(online ? [] : [setting("transfer_on")])],
    // A guest may pay online; a bank transfer is a signed-in customer's, two unpaid at most.
    ...(online
      ? {
          claimedBy: { table: "customers", column: "customer_id", optional: true as const },
          ...(noEmail ? {} : { identity: { table: "customers", email: "email", link: "customer_id", fill: { name: "name", language: "language" } } }),
        }
      : { claimedBy: { table: "customers", column: "customer_id" } }),
    shareLink: "link_token",
    ...(noEmail ? {} : { consent: NO_REVIEWS }),
    anonymous: {
      // Ten orders a day from one address: an unpaid or abandoned order counts too, and three a day locked out a real
      // buyer whose pay page she had left twice (owner, 2026-12-01). The pace per visitor is still six an hour.
      ...(noEmail ? {} : { perValue: { columns: ["email"], n: 10 } }),
      perIpHour: 6,
      perKeyHour: 300,
      plainText: sent ? ["name", "ship_name", "city"] : pickup ? ["name", "ship_name"] : ["name"],
    },
    // One unpaid order at a time for a signed-in customer paying by transfer (its stock is held for days); two online.
    maxOpen: { column: "status", values: ["paying", "awaiting_transfer"], n: online ? 2 : 1 },
    children: goods ? { order_lines: { ...LINES, min: 1 }, gift_lines: GIFTS, order_codes: CODES, payments: CARD } : { gift_lines: { ...GIFTS, min: 1 }, order_codes: CODES, payments: CARD },
    dryRun: true,
    expect: "total",
    clientKey: "client_key",
    requirePayments: online ? "on" : "off",
    ...(online ? { pay: true as const } : {}),
  };
}

/**
 * A return asked for a shipped order: its pieces chosen from the order's lines, no more than were bought less
 * what other returns still hold. Signed in, the order must be the customer's own; through the order's own link,
 * it is that order.
 */
function askReturn() {
  return {
    table: "returns",
    methods: ["POST"],
    level: "verified",
    claimedBy: { table: "customers", column: "customer_id" },
    select: RETURN_SELECT,
    writable: ["order_id", "reason", "note", "tracking", "client_key"],
    requires: ["order_id", "reason"],
    agrees: [{ column: "customer_id", eq: { via: "order_id", column: "customer_id" } }],
    children: {
      return_lines: {
        via: "return_id",
        writable: ["line_id", "qty"],
        agrees: [FAULTY_IF_WORDS],
        select: RETURN_LINE_SELECT.filter((c) => c !== "return_id"),
        min: 1,
        max: 20,
      },
    },
    clientKey: "client_key",
  };
}

/**
 * "Cancel a contract", for anyone, signed in or not (§ 356a BGB; product research, not legal advice), as legal-kit
 * builds it (`withdrawEntry`): what was typed, stored as typed, `received_at` stamped by Adminium. NO LOOKUP (D9):
 * nothing is read back but the reference and the time, so the answer is the same whether an order of that number
 * exists or not. Open on every customer surface, behind the human check, capped at 2 a day per address, 3 an hour
 * per visitor and 30 an hour for the shop.
 */
const WITHDRAW = withdrawEntry() as {
  table: "withdrawals";
  methods: string[];
  humanCheck: true;
  everySurface: true;
  select: string[];
  writable: string[];
  requires: string[];
  anonymous: { perValue: { columns: string[]; n: number }; perIpHour: number; perKeyHour: number; plainText: string[] };
  clientKey: string;
};

export const PUBLIC_ACCESS = [
  // ── the customer who signs in with a code e-mailed to them ──────────────────
  {
    table: "customers",
    methods: ["GET", "PATCH"],
    select: ["id", "name", "email", "language", "news"],
    // "Stop news e-mails" and saying yes again: the same tick, logged as Adminium's consent log keeps it.
    writable: ["name", "language", "news"],
    consent: NEWS_TICK,
    claim: { verify: "email-link", email: "email" },
    humanCheck: true,
    // "Delete my details" stops every link their orders were e-mailed with, takes back the newsletter, and drops
    // their waiting back-in-stock requests. Their orders stay, as tax law asks. `copies`: what is not kept by law goes with
    // them, a newsletter sign-up and their stops in Deliveries, and `in_deliveries` says so.
    forget: { columns: ["email", "name", "news", "in_deliveries"], stamp: "forgotten_at", links: true, copies: true },
  },
  { table: "orders", methods: ["GET", "PATCH"], level: "verified", claimedBy: { table: "customers", column: "customer_id" }, select: ORDER_SELECT, documents: RECEIPT, ...OWN_MOVES },
  ...underOrder(),
  askReturn(),
  // "Tell me when it's back": a signed-in customer's own requests, one a variant.
  {
    table: "restock_requests",
    methods: ["GET", "POST"],
    level: "verified",
    claimedBy: { table: "customers", column: "customer_id" },
    select: ["id", "variant_id", "sku", "asked_at", "notified_at"],
    writable: ["variant_id", "language"],
    requires: ["variant_id"],
  },

  // ── the catalogue ────────────────────────────────────────────────────────────
  ...CATALOGUE,

  // ── placing an order ─────────────────────────────────────────────────────────
  placeOrder("goods", "online"),
  placeOrder("gift", "online"),
  placeOrder("goods", "transfer"),
  placeOrder("gift", "transfer"),
  // After these, so the doors above keep their names (`_verified_2` … `_verified_5`): these are `_verified_6` and `_verified_7`.
  placeOrder("goods", "online", true),
  placeOrder("goods", "transfer", true),
  // Then the guest doors with no e-mail (`_verified_8` parcel, `_verified_9` pickup): online only.
  placeOrder("goods", "online", false, true),
  placeOrder("goods", "online", true, true),

  // The points program's rules, beside Offers & gift cards' own entries for a customer's points.
  { table: "points_rules", methods: ["GET"], select: POINTS_SELECT },

  // ── a message to the shop, and the newsletter box ────────────────────────────
  {
    table: "enquiries",
    methods: ["POST"],
    humanCheck: true,
    select: ["id", "topic", "status"],
    writable: ["name", "email", "topic", "message", "order_number", "language", "client_key"],
    requires: ["name", "email", "topic", "message"],
    anonymous: { perValue: { columns: ["email"], n: 3 }, perIpHour: 3, perKeyHour: 60, plainText: ["name"] },
    clientKey: "client_key",
  },
  {
    table: "news_signups",
    methods: ["POST"],
    humanCheck: true,
    level: "verified",
    // `news` read back: off after a yes means it waits for the click in Adminium's confirm mail, and the box says so.
    select: ["id", "news"],
    writable: ["email", "language", "news", "client_key"],
    requires: ["email"],
    // Anybody may say yes from the box, no sign-in code first (owner, 2026-11-30: the code was one step too many,
    // and a sign-in code reaches only an address that is already a customer's). Adminium finds or makes the
    // customer for the address; where the shop is in the EU or the EEA it mails the address a confirm button and
    // logs the yes on the click (double opt-in, `NEWS_TICK.confirm`), elsewhere at once. A signed-in customer's yes
    // is theirs.
    claimedBy: { table: "customers", column: "customer_id", optional: true },
    identity: { table: "customers", email: "email", link: "customer_id", fill: { language: "language" } },
    consent: NEWS_TICK,
    anonymous: { perValue: { columns: ["email"], n: 3 }, perIpHour: 5, perKeyHour: 120 },
    clientKey: "client_key",
  },

  // ── "Cancel a contract" (OS-L) ───────────────────────────────────────────────
  WITHDRAW,

  // ── one order, by its own link ───────────────────────────────────────────────
  {
    table: "orders",
    key: LINK_KEY,
    methods: ["GET", "PATCH"],
    select: ORDER_SELECT,
    claim: { by: "token", column: "link_token", expires: "link_expires", stopped: "link_stopped", own: true, address: "email" },
    documents: RECEIPT,
    ...OWN_MOVES,
  },
  ...underOrder(LINK_KEY),
  // Through the order's own link a return is asked in two writes: the return, then each of its pieces, while it is
  // still asked. (A row's own link makes only rows under the row it opens, one at a time.)
  {
    table: "returns",
    key: LINK_KEY,
    methods: ["POST"],
    level: "verified",
    visibleWith: { table: "orders", via: "order_id" },
    select: RETURN_SELECT,
    writable: ["order_id", "reason", "note", "tracking"],
    requires: ["order_id", "reason"],
  },
  // A returned piece names its variant (copied from its line, for Inventory's "back in stock"): every key that makes
  // one reads the variants it may name, on sale or not. Only what a returns page shows of one.
  { table: "variants", key: LINK_KEY, methods: ["GET"], select: ["id", "product_id", "sku", "colour_label", "size_label"], filterable: [{ column: "id", ops: ["eq", "in"] }] },
  {
    table: "return_lines",
    key: LINK_KEY,
    methods: ["POST"],
    level: "verified",
    visibleWith: { table: "returns", via: "return_id" },
    select: RETURN_LINE_SELECT,
    writable: ["return_id", "line_id", "qty"],
    requires: ["return_id", "line_id", "qty"],
    agrees: [FAULTY_IF_WORDS],
  },
];
