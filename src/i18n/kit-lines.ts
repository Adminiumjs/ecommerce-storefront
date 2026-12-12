/**
 * The shop's screen words that are the legal kit's, not the shop's: the order
 * button, "Cancel a contract" and its confirm, the checkout's fixed lines, and
 * the line that a piece made to the buyer's words has no right of withdrawal.
 *
 * The law fixes these (the order button, BGB 312j(3); the two withdrawal
 * buttons, BGB 356a; the checkout's start and summary lines), so every app
 * says them alike and none words them. They are not in `translations/`:
 * `t()` reads each one here, through the kit's resolver (`kitSetIn`). In the
 * kit's own languages that is its words, locked there whatever anyone wrote;
 * in a language the server added (Adminium 0.3.99), the kit's English with the
 * words a person wrote on the server for every app laid over it, by the kit's
 * ids (`buttons.order`, `checkout.total`), which the page reads from its
 * config's `_words/legal` (`useI18n().legal`). A line nobody wrote stays
 * English, so none is ever missing. Product research, not legal advice.
 */
import { BUTTON_WORDS, CHECKOUT_WORDS, kitSetIn, NO_WITHDRAWAL, WITHDRAWAL_BUTTONS } from "@adminiumjs/legal-kit";

/** The kit's words a person wrote on the server, by the kit's ids. */
export type WrittenKitWords = Readonly<Record<string, string>>;

type Line = (tag: string, written?: WrittenKitWords) => string;

const withdrawal = (tag: string, written: WrittenKitWords) => kitSetIn(WITHDRAWAL_BUTTONS, "withdrawalButtons", tag, written);
const checkout = (tag: string, written: WrittenKitWords) => kitSetIn(CHECKOUT_WORDS, "checkout", tag, written);

/** Each screen key the kit words, and its line in a language. */
export const KIT_LINES = {
  "legal.band.cancel": (tag, written = {}) => withdrawal(tag, written).start,
  "legal.wd.title": (tag, written = {}) => withdrawal(tag, written).start,
  "legal.wd.confirm": (tag, written = {}) => withdrawal(tag, written).confirm,
  "legal.co.delivers": (tag, written = {}) => checkout(tag, written).delivers,
  "legal.co.pays": (tag, written = {}) => checkout(tag, written).pays,
  "legal.co.countries": (tag, written = {}) => checkout(tag, written).deliversTo,
  "legal.co.payOnline": (tag, written = {}) => checkout(tag, written).ways.online,
  "legal.co.points": (tag, written = {}) => checkout(tag, written).points.order,
  "legal.co.total": (tag, written = {}) => checkout(tag, written).total,
  "legal.orderButton": (tag, written = {}) => kitSetIn(BUTTON_WORDS, "buttons", tag, written).order,
  "words.noteEu": (tag, written = {}) => kitSetIn(NO_WITHDRAWAL, "noWithdrawal", tag, written).madeToDesign,
} as const satisfies Record<string, Line>;

export type KitLineKey = keyof typeof KIT_LINES;

export const isKitLine = (key: string): key is KitLineKey => Object.hasOwn(KIT_LINES, key);

/** A kit line in a language, with the words written on the server for it laid over the kit's English. */
export const kitLine = (key: KitLineKey, tag: string, written: WrittenKitWords = {}): string => KIT_LINES[key](tag, written);
