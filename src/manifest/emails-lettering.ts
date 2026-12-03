/**
 * The e-mails' words for pieces made with the buyer's own words (a name on a
 * sleeve), in the eight languages: the two lines an order e-mail carries when
 * the order holds such pieces, and the e-mail the customer gets when the shop
 * changed the words on their word. Their own file, as the legal duties' are
 * (`emails-legal.ts`); the layout (`emails.ts`) reads them beside the others.
 *
 * Such a piece is made to the buyer's own specification, so outside the right
 * of withdrawal (§ 312g(2) no. 1 BGB) from the contract on, not from when the
 * making starts (CJEU C-529/19); a faulty piece keeps every right it had.
 * Product research, not legal advice. Drafts until a native speaker has read
 * them.
 */
import { NO_WITHDRAWAL } from "@adminiumjs/legal-kit";

import type { Tag } from "./labels.ts";
import type { Words } from "./emails.ts";

/** The outbox kinds whose words are here. */
export const LETTERING_KINDS = ["order-words-changed"] as const;
export type LetteringKind = (typeof LETTERING_KINDS)[number];

export interface LetteringEmailWords {
  "order-words-changed": Words;
  /** Under the return days, when the order holds pieces made with words. */
  madeWithWords: string;
  /** Under it, while the EU parts were on when the order was placed: legal-kit's locked made-to-design line (V15). */
  noWithdrawal: string;
}

export const LETTERING_EMAIL_WORDS: Record<Tag, LetteringEmailWords> = {
  "en-US": {
    "order-words-changed": {
      name: "Words changed on an order",
      subject: "We changed the words on order {{order.number}}",
      preheader: "As you asked: here is what we'll print.",
      heading: "We changed the words, as you asked",
      paras: ["Here is order {{order.number}} with the words we'll print. If anything is wrong, reply to this e-mail before we pack it."],
    },
    madeWithWords: "Pieces made with your words can't be sent back unless they're faulty.",
    noWithdrawal: NO_WITHDRAWAL["en-US"].madeToDesign,
  },
  "de-DE": {
    "order-words-changed": {
      name: "Beschriftung einer Bestellung geändert",
      subject: "Wir haben die Beschriftung in Bestellung {{order.number}} geändert",
      preheader: "Wie gewünscht: Das drucken wir.",
      heading: "Wir haben die Beschriftung geändert, wie gewünscht",
      paras: ["Hier ist Bestellung {{order.number}} mit der Beschriftung, die wir drucken. Stimmt etwas nicht, antworten Sie bitte auf diese E-Mail, bevor wir packen."],
    },
    madeWithWords: "Stücke mit Ihrer Beschriftung können nicht zurückgegeben werden, außer sie sind mangelhaft.",
    noWithdrawal: NO_WITHDRAWAL["de-DE"].madeToDesign,
  },
  "fr-FR": {
    "order-words-changed": {
      name: "Texte modifié sur une commande",
      subject: "Nous avons modifié le texte de la commande {{order.number}}",
      preheader: "Comme demandé : voici ce que nous imprimerons.",
      heading: "Nous avons modifié le texte, comme demandé",
      paras: ["Voici la commande {{order.number}} avec le texte que nous imprimerons. Si quelque chose ne va pas, répondez à cet e-mail avant que nous l'emballions."],
    },
    madeWithWords: "Les articles portant votre texte ne peuvent pas être renvoyés, sauf s'ils sont défectueux.",
    noWithdrawal: NO_WITHDRAWAL["fr-FR"].madeToDesign,
  },
  "cs-CZ": {
    "order-words-changed": {
      name: "Změněný text v objednávce",
      subject: "Změnili jsme text v objednávce {{order.number}}",
      preheader: "Podle vašeho přání: tohle vytiskneme.",
      heading: "Text jsme změnili, jak jste si přáli",
      paras: ["Zde je objednávka {{order.number}} s textem, který vytiskneme. Pokud něco nesedí, odpovězte na tento e-mail dřív, než ji zabalíme."],
    },
    madeWithWords: "Kusy s vaším textem nelze vrátit, pokud nejsou vadné.",
    noWithdrawal: NO_WITHDRAWAL["da-DK"].madeToDesign,
  },
  "da-DK": {
    "order-words-changed": {
      name: "Ændret tekst på en ordre",
      subject: "Vi har ændret teksten på ordre {{order.number}}",
      preheader: "Som du bad om: det her trykker vi.",
      heading: "Vi har ændret teksten, som du bad om",
      paras: ["Her er ordre {{order.number}} med den tekst, vi trykker. Hvis noget er forkert, så svar på denne e-mail, før vi pakker den."],
    },
    madeWithWords: "Varer med din tekst kan ikke sendes retur, medmindre de er fejlbehæftede.",
    noWithdrawal: NO_WITHDRAWAL["cs-CZ"].madeToDesign,
  },
  "ar-EG": {
    "order-words-changed": {
      name: "تغيير الكلمات في طلب",
      subject: "غيّرنا الكلمات في الطلب {{order.number}}",
      preheader: "كما طلبت: هذا ما سنطبعه.",
      heading: "غيّرنا الكلمات كما طلبت",
      paras: ["إليك الطلب {{order.number}} مع الكلمات التي سنطبعها. إن كان هناك خطأ، فرُدّ على هذه الرسالة قبل أن نغلّف الطلب."],
    },
    madeWithWords: "لا يمكن إرجاع القطع التي تحمل كلماتك إلا إذا كانت معيبة.",
    noWithdrawal: NO_WITHDRAWAL["ar-EG"].madeToDesign,
  },
  "zh-CN": {
    "order-words-changed": {
      name: "订单上的文字已更改",
      subject: "我们已更改订单 {{order.number}} 上的文字",
      preheader: "按您的要求：我们将印这些文字。",
      heading: "已按您的要求更改文字",
      paras: ["这是订单 {{order.number}}，以及我们将印上的文字。如有不对，请在我们打包前回复此邮件。"],
    },
    madeWithWords: "印有您文字的商品不能退回，除非存在质量问题。",
    noWithdrawal: NO_WITHDRAWAL["zh-CN"].madeToDesign,
  },
  "zh-TW": {
    "order-words-changed": {
      name: "訂單上的文字已更改",
      subject: "我們已更改訂單 {{order.number}} 上的文字",
      preheader: "依您的要求：我們會印上這些文字。",
      heading: "已依您的要求更改文字",
      paras: ["這是訂單 {{order.number}}，以及我們會印上的文字。如有錯誤，請在我們包裝前回覆此郵件。"],
    },
    madeWithWords: "印有您文字的商品不能退回，除非有瑕疵。",
    noWithdrawal: NO_WITHDRAWAL["zh-TW"].madeToDesign,
  },
};
