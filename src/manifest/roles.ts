/**
 * Who may do what, enforced by Adminium on every read and write.
 *
 *   owner    everything: the console's section, the catalogue and its
 *            prices, the settings, the customers, the e-mails; refunds of
 *            what a customer paid online; recording a bank transfer; the
 *            desk; moderating the shop's reviews (Forms & surveys keeps
 *            them); finding and erasing a customer.
 *   packer   the desk's screens only, never the console or the Overview:
 *            the orders to pack and ship (who and where, never an e-mail
 *            address and never money), marking them packed and shipped with
 *            a carrier and a tracking number, a return received and whether
 *            each piece goes back in stock; buying a label with its price
 *            hidden, inside the owner's limits. Never a price, a refund, a
 *            customer, a payment, a cancel or "Mark as paid". Their desk
 *            carries the points program's rules over from Offers & gift cards.
 *
 * The desk shows or hides a button by the role, but the grants and limits
 * below are what refuse the write: a hidden button is not a lock. The
 * packer's column lists are what keep money out of their reads: one plain
 * read from another role would lift them, so the packer holds no other.
 */
import { PAGE_REFS } from "./pages.ts";
import { SHOP_CANCEL_REASONS, TABLE_REFS, TABLES } from "./tables.ts";
import { HEARD } from "./van.ts";

const grant = (table: string, ...actions: string[]) => actions.map((action) => `table:@${table}:${action}`);
const view = (page: string) => `page:@${page}:view`;
/** Seeing a table's personal columns. */
const pii = (table: string) => `table:@${table}:read_pii`;

/** The columns of a table Adminium decides: no role types them. */
const decided = (ref: string): Set<string> =>
  new Set(
    TABLES.find((t) => t.ref === ref)!
      .columns.filter((c) => {
        const rules = c.rules ?? {};
        return c.ref === "id" || ["rollup", "formula", "copy", "band", "stamp", "sequence", "format", "code", "lookup", "codeLast4"].some((rule) => rules[rule] !== undefined);
      })
      .map((c) => c.ref),
  );
/** Every column a person types on a table, less some. */
const typed = (ref: string, ...leaveOut: string[]): string[] =>
  TABLES.find((t) => t.ref === ref)!
    .columns.map((c) => c.ref)
    .filter((c) => !decided(ref).has(c) && !leaveOut.includes(c));

/** The customer's own on an order: their tick, the link's code, their retry key; and what an add-on or the payment decides. */
export const CUSTOMERS_OWN = ["news", "link_token", "client_key", "discount", "due", "customer_proved", "status", "kind", "pay_method", "no_review_request"];
/**
 * A line's review stamp is Adminium's (plan 91, MOD-6): set when its review is taken, never cleared by staff, so a line
 * is reviewed once. (Every other new review column is a stamp, a rollup or a formula, which no role types anyway.)
 */
export const REVIEW_DECIDED_ON_LINES = ["reviewed_at"];
/** Said by staff when they make an order, and only then: that they told the buyer about the review e-mail (MOD-6). */
export const REVIEW_SAID_AT_SALE = ["told_reviews"];
/** Adminium's to write: the country of the region an order ships to, and what a bought label says. */
export const SHIPPING_DECIDED = ["ship_country", "label_carrier", "label_tracking"];
/** What Deliveries says of an order's stop, and the receipt it answers by: Adminium's to write, nobody's to type. */
export const DELIVERIES_DECIDED = HEARD;
/** Whether points were on when the order was made: the program's row says it, nobody types it. */
export const POINTS_DECIDED = ["points_on"];
/** How an order's tax worked when it was placed: the shop's settings then, never typed on the order. */
export const TAX_DECIDED = ["tax_mode", "vat_rate"];

/** A gift card's whole code is typed and never read back. */
const PAYMENT_READS = TABLES.find((t) => t.ref === "payments")!.columns.map((c) => c.ref).filter((ref) => ref !== "card_code");

/** What the packer reads of an order: who, where, by when, how it ships. No e-mail and no money. */
export const PACKER_ORDER_READS = [
  "id",
  "number",
  "status",
  "kind",
  "name",
  "ship_name",
  "address_line1",
  "address_line2",
  "city",
  "zip",
  "ship_country",
  "region_id",
  "state_code",
  "zone_id",
  "offer_id",
  "service_id",
  "service_label",
  "pickup",
  "pickup_note",
  "pieces",
  "weight_g",
  "placed_at",
  "paid_at",
  "ships_by",
  "stock_until",
  "packed_at",
  "packed_by",
  "shipped_at",
  "shipped_by",
  "handed_at",
  "handed_by",
  "carrier",
  "tracking",
  "label_carrier",
  "label_tracking",
  "new_number_at",
  "cancelled_at",
  "staff_note",
  // Our own van: who takes it, when, and how it ended.
  "by_van",
  "van_day",
  ...HEARD,
  "delivery_how",
  "address_open",
  "in_person",
];
export const PACKER_LINE_READS = ["id", "order_id", "variant_id", "qty", "sku", "product_id", "category_id", "product_name", "colour", "size", "variant_label", "weight_g", "line_weight_g", "returned_qty", "lettering", "line_label", "kept_back"];
const PACKER_VARIANT_READS = ["id", "product_id", "colour_id", "size_id", "colour_code", "size_code", "colour_label", "size_label", "combo", "sku", "weight_g", "active", "sold_out", "category_id", "product_name", "product_status", "stock_label", "stock_head", "stock_name"];
const PACKER_PRODUCT_READS = ["id", "name", "slug", "category_id", "category_name", "size_guide_id", "size_name", "status", "position"];
const PACKER_RETURN_READS = ["id", "number", "order_id", "order_number", "status", "reason", "note", "tracking", "staff_note", "asked_at", "approved_at", "received_at", "received_by"];
const PACKER_RETURN_LINE_READS = ["id", "return_id", "line_id", "qty", "variant_id", "sku", "product_name", "variant_label", "restock", "void_at", "received", "received_at", "line_label", "line_kept_back"];

/** Inventory's rows the desk reads to show each variant's stock: the packer without costs. */
const INVENTORY_READS = [
  { addOn: "inventory", table: "items", actions: ["read"], limit: { readable: ["id", "name", "sku", "unit_id", "active"] } },
  { addOn: "inventory", table: "links", actions: ["read"], limit: { readable: ["id", "source_table", "source_row", "kind", "item_id", "qty", "per", "action"] } },
  { addOn: "inventory", table: "places", actions: ["read"], limit: { readable: ["id", "name"] } },
  { addOn: "inventory", table: "stock_points", actions: ["read"], limit: { readable: ["id", "item_id", "place_id", "on_hand", "available", "reserved", "low", "state"] } },
];
/** The shop's reviews, kept by Forms & surveys: read and moderated, the shop's own only. */
const REVIEWS = [
  { addOn: "forms", table: "reviews", actions: ["read", "update"], limit: { writable: ["state", "hide_reason", "reply"] } },
  { addOn: "forms", table: "review_totals", actions: ["read"] },
];
/** What Offers & gift cards wrote on an order: what each code took off. */
const APPLIED_READ = { addOn: "offers", table: "applied", actions: ["read"], limit: { readable: ["source_table", "source_row", "source_line", "name", "kind", "amount", "typed", "at"] } };

/** The program's rules as Offers & gift cards keeps them: what the desk carries to the shop's pages (`points_rules`). */
const POINTS_RULES_READ = { addOn: "offers", table: "settings", actions: ["read"], limit: { readable: ["points_state", "points_by", "points_each", "points_from", "points_months", "points_warn_days", "points_terms"] } };
/** A customer's points beside their order: read, never changed. Who joins, swaps or leaves is the customer, on the shop's pages. */
const POINTS_READ = [
  POINTS_RULES_READ,
  { addOn: "offers", table: "points_members", actions: ["read", "read_pii"], limit: { readable: ["id", "name", "email", "state", "merged_into", "forgotten", "balance", "ever", "level_id"] } },
  { addOn: "offers", table: "points_levels", actions: ["read"], limit: { readable: ["id", "name", "from_points"] } },
];

/**
 * Gift cards printed in batches and sold one by one, in person (Offers & gift cards): a batch made and printed, a sold
 * card activated by its code, the batches' cards read with their codes, so a batch or one card may be printed again.
 * Never a card's recipient or the link its e-mail carries.
 */
const CARD_BATCHES = [
  {
    addOn: "offers",
    table: "card_batches",
    actions: ["read", "create"],
    limit: { readable: ["id", "label", "count", "amount", "active", "paid_by", "note", "by", "at", "made", "unsold"], creatable: ["count", "amount", "active", "paid_by", "note"] },
  },
  { addOn: "offers", table: "gift_cards", actions: ["read"], limit: { readable: ["id", "code", "label", "status", "face", "balance", "expires_on", "issued_at", "batch_id"] } },
  {
    addOn: "offers",
    table: "card_activations",
    actions: ["read", "create"],
    limit: { readable: ["id", "card_id", "label", "amount", "paid_by", "note", "by", "at"], creatable: ["card_code", "paid_by", "note"] },
  },
];

const REFUND_WRITTEN = ["payment_id", "return_id", "client_key", "amount", "reason"];

const OWNER = {
    key: "owner",
    name: "Owner",
    permissions: [
      "app:@:staff",
      ...TABLE_REFS.flatMap((table) =>
        // The e-mails are the shop's record of what was sent; a payment and a refund are records of money: nobody deletes them.
        // A cancellation is the customer's declaration (OS-L): read and checked, never made or removed by staff.
        table === "withdrawals" ? grant(table, "read", "update") : ["messages", "payments", "payment_refunds"].includes(table) ? grant(table, "read", "create", "update") : grant(table, "read", "create", "update", "delete"),
      ),
      ...PAGE_REFS.flatMap((page) => [view(page), `page:@${page}:edit`]),
      ...["orders", "customers", "enquiries", "messages", "gift_lines", "news_signups", "withdrawals"].map(pii),
      "privacy:@:people",
      // This shop's own legal texts and business, in Studio › Legal texts (Adminium 0.3.86): never another install's.
      "legal:@:edit",
      // Giving back money a customer paid online for one of the shop's orders, and only those (shown at install).
      "payments:@:refund",
      // Buying a label and asking for its refund, on this shop's own carrier account (asked at install).
      "shipping:@:book",
      "shipping:@:cancel",
    ],
    limits: {
      orders: {
        // The review tick is said when the sale is made (the counter's "told them"), never changed after (MOD-6).
        writable: typed("orders", ...CUSTOMERS_OWN, ...SHIPPING_DECIDED, ...TAX_DECIDED, ...DELIVERIES_DECIDED, ...POINTS_DECIDED, ...REVIEW_SAID_AT_SALE).concat(["status"]),
        // An order taken at the counter says it was, and that it is paid in cash: the shop's own way to pay, not a door's.
        creatable: typed("orders", ...CUSTOMERS_OWN, ...SHIPPING_DECIDED, ...TAX_DECIDED, ...DELIVERIES_DECIDED, ...POINTS_DECIDED).concat(["pay_method"]),
        creatableValues: { pay_method: ["cash"] },
        writableValues: { cancel_reason: SHOP_CANCEL_REASONS },
      },
      // "Mark as paid": a bank transfer the owner records, with its amount, day and note. Money online is Adminium's.
      // Cash taken at the counter for an order taken there.
      payments: { readable: PAYMENT_READS, creatable: ["order_id", "method", "amount", "paid_at", "note", "client_key"], creatableValues: { method: ["transfer", "cash"] }, writable: ["note"] },
      payment_refunds: { creatable: REFUND_WRITTEN, writable: ["reason"] },
      // What the customer typed stays as typed: staff link the order, check it, and note.
      withdrawals: { writable: ["order_id", "checked", "staff_note"] },
      order_lines: { writable: typed("order_lines", ...REVIEW_DECIDED_ON_LINES), creatable: typed("order_lines", ...REVIEW_DECIDED_ON_LINES) },
    },
    tables: [...INVENTORY_READS, ...REVIEWS, APPLIED_READ, ...POINTS_READ, ...CARD_BATCHES],
};

/**
 * The manager: the owner's whole desk, and nothing but the desk. The person who
 * runs the shop day to day (and sells at the stall) without the console: the
 * screens-only flag sends them to the desk on sign-in and Adminium refuses them
 * the dashboard. What only the dashboard uses stays the owner's: the console's
 * pages, finding and erasing a customer on the privacy page, and the legal
 * texts in Studio.
 */
const MANAGER = {
  key: "manager",
  name: "Manager (desk only)",
  screensOnly: true,
  permissions: OWNER.permissions.filter((p) => !p.startsWith("page:@") && p !== "privacy:@:people" && p !== "legal:@:edit"),
  limits: OWNER.limits,
  tables: OWNER.tables,
};

export const ROLES = [
  OWNER,
  MANAGER,
  {
    key: "packer",
    name: "Packer",
    screensOnly: true,
    permissions: [
      "app:@:staff",
      ...["settings", "categories", "products", "variants", "option_values", "product_pictures", "shipping_services", "zones", "regions", "closures", "orders", "order_lines", "returns", "return_lines", "points_rules"].flatMap((table) => grant(table, "read")),
      pii("orders"),
      ...grant("orders", "update"),
      ...grant("returns", "update"),
      ...grant("return_lines", "update"),
      // The points program's row, kept for the shop's pages by whichever desk is open.
      ...grant("points_rules", "create", "update"),
      // A label with its price hidden, inside the limits the owner sets. With none set, the owner books.
      "shipping:@:book",
    ],
    limits: {
      orders: {
        readable: PACKER_ORDER_READS,
        writable: ["status", "carrier", "tracking", "staff_note"],
        writableValues: { status: ["packed", "shipped", "paid", "handed"] },
        writableFrom: { status: ["paid", "packed"] },
      },
      order_lines: { readable: PACKER_LINE_READS },
      products: { readable: PACKER_PRODUCT_READS },
      variants: { readable: PACKER_VARIANT_READS },
      settings: { readable: ["id", "shop_name", "address_line1", "address_line2", "city", "state_code", "zip", "home_country", "phone", "return_days"] },
      returns: { readable: PACKER_RETURN_READS, writable: ["status", "staff_note"], writableValues: { status: ["received"] }, writableFrom: { status: ["approved"] } },
      return_lines: { readable: PACKER_RETURN_LINE_READS, writable: ["restock", "received"] },
    },
    tables: [...INVENTORY_READS.map((entry) => (entry.table === "stock_points" ? { ...entry, limit: { readable: ["id", "item_id", "place_id", "on_hand", "available", "reserved", "low", "state"] } } : entry)), POINTS_RULES_READ],
  },
];
