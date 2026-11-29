/**
 * The e-mails' words for the EU checkout (plan 83, OS-EU), in the eight
 * languages: the VAT an order's prices include, and an account's IBAN and
 * BIC. Their own file, so the e-mails' other words stay as they were; the
 * layout (`emails.ts`) reads them beside those. `{{…}}` are the outbox's
 * variables; Adminium writes the rate as a percentage in the reader's
 * language (`.percent`). Drafts until a native speaker has read them.
 */
import type { Tag } from "./labels.ts";

export interface EuEmailWords {
  /** The row under the total of an order whose prices include VAT. */
  vatIncl: string;
  iban: string;
  bic: string;
}

export const EU_EMAIL_WORDS: Record<Tag, EuEmailWords> = {
  "en-US": { vatIncl: "Incl. VAT {{order.vat_rate.percent}}", iban: "IBAN", bic: "BIC" },
  "de-DE": { vatIncl: "inkl. MwSt. {{order.vat_rate.percent}}", iban: "IBAN", bic: "BIC" },
  "fr-FR": { vatIncl: "Dont TVA {{order.vat_rate.percent}}", iban: "IBAN", bic: "BIC" },
  "da-DK": { vatIncl: "Heraf moms {{order.vat_rate.percent}}", iban: "IBAN", bic: "BIC" },
  "cs-CZ": { vatIncl: "Včetně DPH {{order.vat_rate.percent}}", iban: "IBAN", bic: "BIC" },
  "ar-EG": { vatIncl: "شاملة ضريبة القيمة المضافة {{order.vat_rate.percent}}", iban: "IBAN", bic: "BIC" },
  "zh-CN": { vatIncl: "含增值税 {{order.vat_rate.percent}}", iban: "IBAN", bic: "BIC" },
  "zh-TW": { vatIncl: "含加值稅 {{order.vat_rate.percent}}", iban: "IBAN", bic: "BIC" },
};
