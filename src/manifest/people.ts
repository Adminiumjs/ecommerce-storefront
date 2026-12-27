/**
 * The shop's customers, as Adminium is told of them (`people`), and the tick
 * a customer gives at checkout or in the footer ("Send me news").
 *
 * A customer (`customers`) is the only people table: made by their first
 * order, sign-in or newsletter sign-up from the address they type, and signed
 * in to by a code e-mailed to it. `news` is the newsletter's consent, kept in
 * step with Adminium's consent log: a tick sets it, an unsubscribe clears it,
 * and "Delete my details" records the withdrawal before it empties it.
 *
 * A customer is also copied onto every order (the name and e-mail it was
 * placed with, the address it ships to), onto a gift card's line when they
 * are its recipient (found by the address), onto a message they sent and a
 * newsletter sign-up. Each copy is declared, so finding, exporting and erasing
 * a person reaches it; an order and its money are the shop's record of a
 * sale, which the law keeps (`keep` on their tables). An order that went with
 * the shop's own van is copied once more, onto its stop in Deliveries: that
 * is no record of the sale, and goes.
 */
import { withdrawalPeopleCopies } from "@adminiumjs/legal-kit/manifest";
import { LOCALES } from "./labels.ts";

/** The columns of an order line that hold the buyer's words (`tables.ts`): what erasing a customer blanks on their lines. */
export const WORDS_ON_A_LINE = ["lettering", "lettering_as_ordered", "lettering_shown", "line_label", "lettering_change_reason"] as const;

/**
 * The tick's words, as the consent log keeps them with a yes. The shop's own words, naming no shop: Adminium stores
 * this text as it stands, and every install's customers read it (version 1 named the sample's shop). The checkout and
 * the footer box show the shop's own name beside the box; the log keeps this sentence in the language ticked in.
 */
const NEWS_TEXT: Record<(typeof LOCALES)[number], string> = {
  "en-US": "Send me news and offers from this shop. You can stop them from any e-mail.",
  "de-DE": "Schickt mir Neuigkeiten und Angebote aus diesem Shop. Sie können sie in jeder E-Mail abbestellen.",
  "fr-FR": "Envoyez-moi les nouveautés et les offres de cette boutique. Vous pouvez les arrêter depuis n’importe quel e-mail.",
  "da-DK": "Send mig nyheder og tilbud fra denne butik. Du kan stoppe dem fra enhver e-mail.",
  "cs-CZ": "Posílejte mi novinky a nabídky z tohoto obchodu. Můžete je zastavit z kteréhokoli e-mailu.",
  "ar-EG": "أرسلوا لي أخبار هذا المتجر وعروضه. يمكنك إيقافها من أي رسالة بريد إلكتروني.",
  "zh-CN": "给我发送本店的新闻和优惠。您可以在任何一封邮件中退订。",
  "zh-TW": "寄給我本店的最新消息和優惠。您可以在任何一封郵件中取消訂閱。",
};

/**
 * The checkout's and the footer's tick (the newsletter box's create and the customer's own change), as the consent log
 * keeps it. A new wording is a new version. Where the shop is in the EU or the EEA (`by-country`: the pay page's shop
 * country, else the database's time zone) a yes waits for a click in the mail Adminium sends (double opt-in): until
 * then nothing is logged and `news` stays off, so the welcome goes on the click (`outbox.ts`). Elsewhere it counts at
 * once.
 */
export const NEWS_TICK = {
  column: "news",
  purpose: "newsletter",
  confirm: "by-country",
  wording: { version: 2, text: NEWS_TEXT },
};

export const PEOPLE = [
  {
    table: "customers",
    kind: "people",
    email: "email",
    name: "name",
    firstName: "firstWordOfName",
    language: "language",
    consent: { column: "news", purpose: "newsletter" },
    copies: [
      { table: "orders", column: "name", holds: "name", via: "customer_id" },
      { table: "orders", column: "email", holds: "email", via: "customer_id" },
      { table: "orders", column: "ship_name", holds: "name", via: "customer_id" },
      { table: "orders", column: "address_line1", holds: "details", via: "customer_id" },
      { table: "orders", column: "address_line2", holds: "details", via: "customer_id" },
      { table: "gift_lines", column: "to_name", holds: "name" },
      { table: "gift_lines", column: "to_email", holds: "email" },
      { table: "enquiries", column: "name", holds: "name" },
      { table: "enquiries", column: "email", holds: "email" },
      { table: "news_signups", column: "email", holds: "email", via: "customer_id" },
      // What the shop handed to its own van: the stop, who took the parcel, the photo of the door. Which of its rows are
      // the person's, Deliveries says (1.0.59 or newer).
      { posting: "van" },
      // A "Cancel a contract" declaration's name and address (legal-kit): found by the address, kept with the row the law
      // keeps for the contract's time, and said so on erase.
      ...withdrawalPeopleCopies(),
      // The words a customer had printed, and every column that holds them: not personal (the e-mails and the packing
      // slip print them), so reached through the order the line belongs to, and erased even from a kept order.
      // `lettering_shown` and `line_label` are stored formulas, written on a save: the erasure is no save, so they go
      // themselves. The owner's reason for a change may quote the words ("asked for Mila, not Mia"). A return asked
      // through the order's own link has no customer of its own: its lines are reached through the order.
      ...WORDS_ON_A_LINE.map((column) => ({ table: "order_lines", column, holds: "details", via: ["order_id", "customer_id"], evenIfKept: true })),
      { table: "return_lines", column: "line_label", holds: "details", via: ["return_id", "order_id", "customer_id"], evenIfKept: true },
    ],
  },
];
