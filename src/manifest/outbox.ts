/**
 * The shop's e-mails: the `messages` table is the outbox, and every e-mail is
 * a row in it the console lists.
 *
 * To the customer, every one service mail (each is about their own order,
 * return, request or sign-up):
 *   order-paid              the order is paid: what it is, what it came to,
 *                           when it ships and arrives, and its own link. A
 *                           bank transfer the owner records sends it too;
 *   order-transfer          placed with payments off: the shop's bank
 *                           details, the reference, the day to pay by;
 *   transfer-reminder       the one nudge, three days after placing, while
 *                           the transfer has not come;
 *   transfer-cancelled      the transfer never came: the clock cancelled it;
 *   order-cancelled-unpaid  paying online, it was not paid in time;
 *   order-cancelled         cancelled as the customer asked (on their order's
 *                           page, or by asking the shop): what comes back;
 *   order-cancelled-by-us   the shop had to cancel it, and why;
 *   order-shipped           on its way: the service, the carrier, the
 *                           tracking number. Not one that goes with the
 *                           shop's own van: Deliveries tells its customer
 *                           (`orders.van_tells`), so nobody is told twice;
 *   gift-sent               a gift-cards-only order went: Offers & gift cards
 *                           mails each card to the person it is for, and the
 *                           buyer is told it went (never the code);
 *   return-*                one e-mail per step of a return: asked, approved,
 *                           received, refunded, or declined with the shop's
 *                           reason;
 *   back-in-stock           a variant asked about is in again: once, ever;
 *   review-request          plan 91: at 10 the day after the latest promised
 *                           arrival (shipped) or after the hand-over, "how
 *                           was it?", about the order's most expensive line;
 *                           one the shop's van brings, the day after it was
 *                           delivered, and never before;
 *   review-reminder         four days after the request, only while that
 *                           line has no review. Both are sent for the
 *                           `surveys` purpose: each carries Adminium's stop
 *                           link, and a "no" (the link, the checkout's box)
 *                           stops them. Only for an order the shop may ask
 *                           (`orders.review_ask`), while "Ask customers for a
 *                           review" is on and Forms & surveys keeps reviews;
 * and one marketing mail:
 *   news-welcome            "You're on the list", to a newsletter sign-up
 *                           that said yes. Adminium adds its unsubscribe link,
 *                           its headers and the postal address itself.
 * and to whoever used "Cancel a contract" (OS-L), at the address they typed:
 *   withdrawal-receipt      the receipt: what they sent, as they typed it,
 *                           and when it was received.
 * To the shop's own address in Settings (staff mail, no class):
 *   staff-new-order, staff-return, staff-enquiry.
 *
 * Two more e-mails a customer gets are not the app's: the code they sign in
 * (and find an order) with is Adminium's own, and a gift card's code is
 * Offers & gift cards' own e-mail to the person it is for.
 *
 * Each kind goes once for its row (the outbox is the log): a cancel the clock
 * or the desk makes again is never told twice. An e-mail about an order is
 * addressed to its customer and written in the language the order was placed
 * in; a reply to any of them reaches the shop's own mailbox.
 */

import { receiptProducer } from "@adminiumjs/legal-kit/manifest";

export const KINDS = [
  "order-paid",
  "order-transfer",
  "transfer-reminder",
  "transfer-cancelled",
  "order-cancelled-unpaid",
  "order-cancelled",
  "order-cancelled-by-us",
  "order-shipped",
  "order-new-number",
  "order-words-changed",
  "gift-sent",
  "return-asked",
  "return-approved",
  "return-received",
  "return-refunded",
  "return-declined",
  "back-in-stock",
  "review-request",
  "review-reminder",
  "news-welcome",
  "withdrawal-receipt",
  "staff-new-order",
  "staff-return",
  "staff-enquiry",
] as const;
export type Kind = (typeof KINDS)[number];

/** Mail to the shop's own address: no class. */
export const TO_SHOP: ReadonlySet<Kind> = new Set(["staff-new-order", "staff-return", "staff-enquiry"]);

/** The one marketing mail: it goes only to a yes in the consent log, and carries Adminium's unsubscribe. */
export const MARKETING: ReadonlySet<Kind> = new Set(["news-welcome"]);

/** The outbox's kinds, as the E-mails page names them (the `messages` table's `kind`). */
export const KIND_NAMES: Record<Kind, string> = {
  "order-paid": "Order paid",
  "order-transfer": "Order placed, to pay by bank transfer",
  "transfer-reminder": "Bank transfer reminder",
  "transfer-cancelled": "Cancelled: the bank transfer didn't come",
  "order-cancelled-unpaid": "Cancelled: not paid in time",
  "order-cancelled": "Cancelled as the customer asked",
  "order-cancelled-by-us": "Cancelled by the shop",
  "order-shipped": "Order shipped",
  "order-new-number": "Your parcel has a new tracking number",
  "order-words-changed": "Words changed on an order",
  "gift-sent": "Gift cards sent",
  "return-asked": "Return asked",
  "return-approved": "Return approved",
  "return-received": "Return received",
  "return-refunded": "Return refunded",
  "return-declined": "Return declined",
  "back-in-stock": "Back in stock",
  "review-request": "Review request",
  "review-reminder": "Review reminder",
  "news-welcome": "Newsletter welcome",
  "withdrawal-receipt": "Cancellation received",
  "staff-new-order": "Shop: a new order",
  "staff-return": "Shop: a return asked",
  "staff-enquiry": "Shop: a message",
};

/** The shop's own address (R5): without one, nothing is sent to the shop. */
const shop = { setting: { table: "settings", column: "email" } };

const onOrder = (to: string, where?: Record<string, unknown> | Record<string, unknown>[]) => ({ onChange: { table: "orders", column: "status", to, ...(where === undefined ? {} : { where }) } });
const onReturn = (to: string) => ({ onChange: { table: "returns", column: "status", to } });

/**
 * The clock cancels an unpaid order the same way however it was to be paid;
 * the e-mail says which. Each waits a few seconds, and the one for another
 * way to pay is dropped.
 */
const unpaidBy = (...others: ("online" | "transfer" | "cash")[]) => ({
  ...onOrder("cancelled", { column: "cancel_reason", eq: "unpaid" }),
  holdSeconds: 5,
  dropWhen: [{ column: "pay_method", in: others, reason: "no-longer-needed" }],
});

/**
 * A return is asked in one write signed in, and in two through the order's
 * own link (the return, then its pieces): its e-mails wait a minute, so they
 * list the pieces and the refund they come to.
 */
const ONCE_ITS_PIECES_ARE_IN = 60;

/** A new order that waits for a bank transfer, with something left to pay (a gift card, points or a voucher may pay it all). */
const WAITS_FOR_TRANSFER = { column: "asks_transfer", eq: 1 };
/** An order Deliveries does not write to the customer about: every one but those the shop's own van has. */
const NOT_WITH_THE_VAN = { column: "van_tells", isNull: true };

/** The review request's reminder: four days after the request, as Bookings (plan 91). */
export const REVIEW_REMINDER_DAYS = 4;

/**
 * Both review e-mails hear the move to shipped (dated from the latest promised arrival) or handed over (dated from the
 * hand-over), only for an order the shop may ask (`review_ask`), and only while the switch is on and Forms keeps
 * reviews. The reminder overtakes a request still waiting; one sent after the line was reviewed is skipped as reviewed.
 */
const reviewMail = (kind: "review-request" | "review-reminder", move: "shipped" | "handed" | "delivered") => ({
  kind,
  link: "order_id",
  gate: { feature: "reviews", setting: { table: "settings", column: "reviews_on" } },
  // An order with the shop's van is asked once it was delivered, never by the day it should have come.
  ...(move === "delivered"
    ? { onChange: { table: "orders", column: "delivery_state", to: "delivered", where: { column: "review_ask", eq: 1 } } }
    : onOrder(move, move === "shipped" ? [{ column: "review_ask", eq: 1 }, NOT_WITH_THE_VAN] : { column: "review_ask", eq: 1 })),
  due: { date: { shipped: "arrives_to", handed: "handed_at", delivered: "delivered_at" }[move], days: kind === "review-request" ? 1 : 1 + REVIEW_REMINDER_DAYS, at: "10:00" },
  supersede: "review",
  dropWhen: [{ column: "review_ask", eq: 0, reason: "no-longer-needed" }],
});

/** The two review e-mails: a "no" to the `surveys` purpose stops them, and each prints its line's review link. */
export const REVIEW_KINDS = ["review-request", "review-reminder"] as const satisfies readonly Kind[];

export const OUTBOX = {
  table: "messages",
  columns: {
    kind: "kind",
    status: "status",
    to: "to_address",
    language: "language",
    due: "due",
    sentAt: "sent_at",
    error: "error",
    skipReason: "skip_reason",
    repeatKey: "repeat_key",
  },
  links: { order: "order_id", line: "line_id", return: "return_id", enquiry: "enquiry_id", request: "request_id", signup: "signup_id", customer: "customer_id", withdrawal: "withdrawal_id" },
  recipient: {
    via: "customer_id",
    table: "customers",
    email: "email",
    name: "name",
    // Written in the language the order (the return, the request) was placed in, whatever the customer's row says.
    language: { column: "language" },
    // An order nobody's customer row holds carries its own name and address.
    fallback: { via: "order_id", email: "email", name: "name", language: "language" },
  },
  // A reply to any of them reaches the shop's own mailbox, as the e-mails promise (N3-F8).
  settings: { table: "settings", name: "shop_name", phone: "phone", replyTo: "email" },
  // An order's own link opens its page on the shop's side, its code in the fragment (`/o#<code>`).
  pages: { manage: "/o", booking: "/" },
  kinds: Object.fromEntries(KINDS.map((kind) => [kind, `ecommerce-shop-${kind}`])),
  classes: Object.fromEntries(KINDS.filter((kind) => !TO_SHOP.has(kind)).map((kind) => [kind, MARKETING.has(kind) ? "marketing" : "service"])),
  // The review e-mails are the only ones a customer may refuse (plan 91, Q10): the stop link, the checkout's box.
  purposes: Object.fromEntries(REVIEW_KINDS.map((kind) => [kind, "surveys"])),
  // Each prints `{{reviewLink}}`: a link that reviews its one line and nothing else, opening the shop's `/review`.
  reviewLinks: { kinds: [...REVIEW_KINDS], link: "line", page: "/review" },
  producers: [
    // Paid, online or by a transfer the owner recorded: the receipt and the dates. A gift-cards-only order has its own.
    { kind: "order-paid", link: "order_id", ...onOrder("paid", { column: "kind", eq: "goods" }) },
    // Payments off: the order waits for a bank transfer from the moment it is written. Not one with nothing left to pay.
    { kind: "order-transfer", link: "order_id", onCreate: { table: "orders", where: WAITS_FOR_TRANSFER } },
    // The one reminder, on the third day at nine, unless it is paid or cancelled by then.
    {
      kind: "transfer-reminder",
      link: "order_id",
      onCreate: { table: "orders", where: WAITS_FOR_TRANSFER },
      due: { date: "placed_at", days: 3, at: "09:00" },
      dropWhen: [
        { column: "due", lte: 0, reason: "paid" },
        { column: "status", eq: "cancelled", reason: "void" },
      ],
    },
    { kind: "transfer-cancelled", link: "order_id", ...unpaidBy("online", "cash") },
    { kind: "order-cancelled-unpaid", link: "order_id", ...unpaidBy("transfer") },
    // The customer cancelled it on their order's page, or asked the shop to: "you asked us to, and we have".
    { kind: "order-cancelled", link: "order_id", ...onOrder("cancelled", { column: "cancel_reason", in: ["customer", "asked"] }) },
    { kind: "order-cancelled-by-us", link: "order_id", ...onOrder("cancelled", { column: "cancel_reason", in: ["address", "stock", "other"] }) },
    { kind: "order-shipped", link: "order_id", ...onOrder("shipped", NOT_WITH_THE_VAN) },
    // Never by a carrier's word alone: staff press to tell the customer, and that press stamps this column.
    { kind: "order-new-number", link: "order_id", onChange: { table: "orders", columns: ["new_number_at"], changed: true, where: { column: "new_number_at", isNull: false } } },
    // The owner changed the words on a line, as the customer asked: the desk stamps the order, and that sends this.
    { kind: "order-words-changed", link: "order_id", onChange: { table: "orders", columns: ["words_changed_at"], changed: true, where: { column: "words_changed_at", isNull: false } } },
    // A gift-cards-only order is sent once it is paid; each card's code goes from Offers & gift cards to its person.
    { kind: "gift-sent", link: "order_id", gate: { feature: "gift-cards" }, ...onOrder("sent") },
    { kind: "return-asked", link: "return_id", onCreate: { table: "returns" }, holdSeconds: ONCE_ITS_PIECES_ARE_IN },
    { kind: "return-approved", link: "return_id", ...onReturn("approved") },
    { kind: "return-received", link: "return_id", ...onReturn("received") },
    { kind: "return-refunded", link: "return_id", ...onReturn("refunded") },
    { kind: "return-declined", link: "return_id", ...onReturn("declined") },
    // The back-in-stock rule stamps the request when Inventory says the variant is in: that stamp sends this, once.
    {
      kind: "back-in-stock",
      link: "request_id",
      onChange: { table: "restock_requests", columns: ["notified_at"], changed: true, where: { column: "notified_at", isNull: false } },
    },
    // Plan 91: "How was it?", the day after it should have arrived (or after the hand-over), and one reminder.
    reviewMail("review-request", "shipped"),
    reviewMail("review-reminder", "shipped"),
    reviewMail("review-request", "handed"),
    reviewMail("review-reminder", "handed"),
    reviewMail("review-request", "delivered"),
    reviewMail("review-reminder", "delivered"),
    // The newsletter box said yes: welcome, once (one message a sign-up, whichever of the two hears it). The consent
    // log is what lets it go. Where the yes waits for the click in Adminium's confirm mail (`NEWS_TICK.confirm`), the
    // sign-up is made with `news` off and the click turns it on as a change of the row: the welcome goes then. Where
    // the yes counts at once, the sign-up is made with `news` on: the welcome goes on the create.
    { kind: "news-welcome", link: "signup_id", onChange: { table: "news_signups", column: "news", to: true } },
    { kind: "news-welcome", link: "signup_id", onCreate: { table: "news_signups", where: { column: "news", eq: true } } },
    // OS-L: "Cancel a contract" was sent. The receipt goes at once to the address typed, whatever was typed: the same
    // e-mail whether an order of that number exists or not (D9). Legal-kit's producer: at most 50 a day for the shop;
    // one past it is kept, held, until staff let it go (the customer is answered the same).
    receiptProducer(),
    // To the shop: an order to pack, a return to decide, a message to answer.
    // Not one the shop took itself at the counter: whoever took it was there.
    { kind: "staff-new-order", link: "order_id", ...onOrder("paid", { column: "counter", eq: false }), recipient: shop },
    { kind: "staff-return", link: "return_id", onCreate: { table: "returns" }, holdSeconds: ONCE_ITS_PIECES_ARE_IN, recipient: shop },
    { kind: "staff-enquiry", link: "enquiry_id", onCreate: { table: "enquiries" }, recipient: shop },
  ],
};
