/**
 * THE BUYER'S WORDS ON A PIECE (a name on a sleeve, on a bag or a bottle).
 *
 * One cleaning and one count for every place that reads them, so the product
 * page, the basket, the checkout and the desk agree with Adminium's check:
 *
 *   - cleaned: the composed form (NFC: "Zoë" typed or pasted is one "Zoë"),
 *     no-break and other spaces as a plain space, every run of spaces, tabs
 *     and line breaks as one space, trimmed. What is sent and printed is the
 *     cleaned text, never what was typed around it;
 *   - counted as Adminium counts a length: by code point (`[...s]`), which is
 *     a person's count for every letter the shop's printers take.
 *
 * What the words may hold is Adminium's to say (letters of any script,
 * spaces, simple punctuation, four digits at most, never a link): the page
 * tells the shopper the same in words, and a refusal lands on its line.
 */
import type { Product } from "./port.ts";

/** The words as they are sent and printed. */
export function cleanWords(typed: string): string {
  return typed
    .normalize("NFC")
    .replace(/[\s  -   　]+/gu, " ")
    .trim();
}

/** How many characters the words are, as Adminium counts them. */
export function countWords(words: string): number {
  return [...words].length;
}

/** The most digits the words may hold (Adminium's door says the same). */
export const WORDS_DIGITS = 4;

/** The marks the words may hold beside letters, spaces and digits: what the door's plain-text check takes. */
const PLAIN = /^[\p{L}\p{M}\p{Nd} .,'’()&\-!?:;"¿¡«»„“”，。、！？：；「」『』・،؛؟]*$/u;

/** What is wrong with the words for this product, or null when they fit. */
export type WordsTrouble = "missing" | "long" | "marks" | "digits" | "off";

export function wordsTrouble(product: Pick<Product, "lettering">, typed: string | null): WordsTrouble | null {
  const words = cleanWords(typed ?? "");
  const rule = product.lettering ?? null;
  if (rule === null) return words === "" ? null : "off";
  if (words === "") return "missing";
  if (countWords(words) > rule.max) return "long";
  if (!PLAIN.test(words) || /[@/#<>=%]|:\/\/|www\./iu.test(words)) return "marks";
  if ((words.match(/\p{Nd}/gu)?.length ?? 0) > WORDS_DIGITS) return "digits";
  return null;
}

/** The basket's key for a line: its variant and its words, exactly (case and accents count: "Lena" and "LENA" are two). */
export function lineKeyOf(variantId: unknown, words: string | null | undefined): string {
  return `${String(variantId)}\u0000${cleanWords(words ?? "")}`;
}

/** Words to send, or null for a line without them. */
export function wordsToSend(words: string | null | undefined): string | null {
  const clean = cleanWords(words ?? "");
  return clean === "" ? null : clean;
}
