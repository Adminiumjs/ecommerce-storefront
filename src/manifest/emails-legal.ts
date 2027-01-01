/**
 * The order e-mails' legal parts and the cancellation's receipt, from
 * `@adminiumjs/legal-kit` (plan 84, LK): the kit words them in the eight
 * languages and builds the blocks; the shop places them.
 *
 * WHICH TEXTS AN ORDER'S E-MAIL PRINTS (Adminium 0.3.86, LS). An order keeps
 * the version of the legal texts it was placed under (`orders.legal_version`),
 * and its e-mails print THAT version's terms and withdrawal information
 * (`{{order.legal.*}}`), never a text published since, with the EU parts shown
 * as they stood when it was placed (`order.eu_at_order`). The model withdrawal
 * form names the shop's business as Adminium keeps it for this install
 * (`{{legal.business.*}}`: the owner's in Studio, else the shop's settings).
 *
 * AN ORDER WITH NO VERSION (placed before the update, or while nothing was
 * published) prints no terms and no withdrawal information at all: never
 * today's texts for it. Where the shop has texts now, one line says the terms
 * it was placed under came with its first confirmation and are sent again on
 * request (`legal-older`). The statutory model form still shows while the EU
 * parts were on at ordering: it is the same for every version.
 *
 * Every block an operator's edited copy must keep is in `MUST_CARRY`: Adminium
 * adds the shop's own back where an edit dropped one.
 *
 * Product research, not legal advice. Drafts until a native speaker has read
 * them.
 */
import { GUARANTEE_NOTICE, noticeLanguageOf, noticeLink, type Locale } from "@adminiumjs/legal-kit";
import { legalEmailIntro, legalEmailParts, versionSource, type EmailBlock, type IdentityVars } from "@adminiumjs/legal-kit/manifest";

import type { Tag } from "./labels.ts";

/** The business behind the shop, as Adminium keeps it for this install. */
export const IDENTITY: IdentityVars = { name: "{{legal.business.name}}", address: "{{legal.business.address|}}", email: "{{legal.business.email|}}" };

/** The texts of the version the order was placed under, the EU parts as they stood then. */
export const ORDER_LEGAL = versionSource("order.legal", "order.eu_at_order");

/** An order with no version, while the shop has texts now: where its terms are. */
export const OLDER_ORDER: Record<Tag, string> = {
  "en-US": "The terms this order was placed under came with its first confirmation. Reply to this e-mail and we'll send you a copy.",
  "de-DE": "Die Bedingungen, zu denen diese Bestellung aufgegeben wurde, waren in der ersten Bestätigung. Antworten Sie auf diese E-Mail, dann senden wir Ihnen eine Kopie.",
  "fr-FR": "Les conditions sous lesquelles cette commande a été passée figuraient dans sa première confirmation. Répondez à cet e-mail et nous vous en enverrons une copie.",
  "da-DK": "Betingelserne, som denne ordre blev afgivet på, fulgte med den første bekræftelse. Svar på denne e-mail, så sender vi dig en kopi.",
  "cs-CZ": "Podmínky, za kterých byla tato objednávka zadána, byly v jejím prvním potvrzení. Odpovězte na tento e-mail a pošleme vám kopii.",
  "ar-EG": "الشروط التي قُدِّم بموجبها هذا الطلب وصلتك مع تأكيده الأول. ردّ على هذه الرسالة وسنرسل لك نسخة منها.",
  "zh-CN": "此订单所依据的条款随首封确认邮件发送给您。回复本邮件，我们会再发一份给您。",
  "zh-TW": "此訂單所依據的條款隨首封確認郵件寄給您。回覆本郵件，我們會再寄一份給您。",
};

/** The ids of the legal blocks every copy of an order's confirmation keeps, whoever edited it. */
export const MUST_CARRY = ["keep-it", "terms-title", "terms", "withdraw-title", "withdraw", "form-title", "form", "guarantee-notice", "legal-older"];

/** Under the confirmation's heading while the EU parts were on at ordering: keep this e-mail. */
export function legalIntro(tag: Tag): EmailBlock {
  return legalEmailIntro(ORDER_LEGAL, tag as Locale);
}

/**
 * Below the order: the terms of the order's version (left out while it has none), and while the EU parts were on
 * at ordering the withdrawal information of that version, the model withdrawal form and the EU's notice on the legal
 * guarantee; for an order with no version,
 * one line instead of the texts.
 */
export function legalParts(tag: Tag): EmailBlock[] {
  const ofTheVersion = new Set(["withdraw-title", "withdraw"]);
  const parts = legalEmailParts(ORDER_LEGAL, tag as Locale, { identity: IDENTITY }).map((block) =>
    // Withdrawal information of a version the order has; an order with none prints none (never today's).
    ofTheVersion.has(block.id) ? { ...block, showWhen: { var: "order.legal.version" } } : block,
  );
  // The Commission's guidelines want the EU's notice on the legal guarantee named in the confirmation too, by its link.
  const notice = GUARANTEE_NOTICE[tag as Locale];
  const form = parts.find((block) => block.id === "form")!;
  const guarantee = { ...form, id: "guarantee-notice", data: { ...form.data, paras: [`${notice.name}: ${noticeLink(noticeLanguageOf(tag))}`] } };
  const older = { block: "email.text", id: "legal-older", data: { paras: [OLDER_ORDER[tag]], onlyWithout: "order.legal.version" }, showWhen: { var: "legal.version" } };
  return [...parts, guarantee, older];
}
