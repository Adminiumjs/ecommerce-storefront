/**
 * An IBAN and a BIC as the shop's bank details keep them, checked before the
 * owner saves them: the IBAN's own check digits (ISO 13616, mod 97) and its
 * length for its country, and the BIC's shape (ISO 9362). A check that
 * passes says the number was typed without a slip, not that the account is
 * there.
 */

/** Each country's IBAN length, where the shop is likely to bank (the others: 15 to 34). */
const LENGTHS: Record<string, number> = {
  AT: 20, BE: 16, BG: 22, CH: 21, CY: 28, CZ: 24, DE: 22, DK: 18, EE: 20, ES: 24, FI: 18, FR: 27, GB: 22, GR: 27, HR: 21,
  HU: 28, IE: 22, IS: 26, IT: 27, LI: 21, LT: 20, LU: 20, LV: 21, MT: 31, NL: 18, NO: 15, PL: 28, PT: 25, RO: 24, SE: 24,
  SI: 19, SK: 24,
};

/** The IBAN without spaces, in capitals ("de89 3704…" → "DE893704…"). */
export function compactIban(value: string): string {
  return value.replace(/[\s-]+/g, "").toUpperCase();
}

/** In groups of four, as it is printed: "DE89 3704 0044 0532 0130 00". */
export function groupedIban(value: string): string {
  return compactIban(value).replace(/(.{4})(?=.)/g, "$1 ");
}

/** Whether an IBAN's length fits its country and its check digits hold (the number mod 97 is 1). */
export function ibanOk(value: string): boolean {
  const iban = compactIban(value);
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban)) return false;
  const length = LENGTHS[iban.slice(0, 2)];
  if (length !== undefined && iban.length !== length) return false;
  const moved = iban.slice(4) + iban.slice(0, 4);
  let rest = 0;
  for (const ch of moved) {
    const n = ch >= "A" ? ch.charCodeAt(0) - 55 : Number(ch);
    rest = n > 9 ? (rest * 100 + n) % 97 : (rest * 10 + n) % 97;
  }
  return rest === 1;
}

/** Whether a BIC has its shape: bank, country, place, and the branch or none (8 or 11 characters). */
export function bicOk(value: string): boolean {
  return /^[A-Z]{4}[A-Z]{2}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(value.replace(/\s+/g, "").toUpperCase());
}
