/**
 * The e-mails' words for the legal duties (plan 83, OS-L), in the eight
 * languages: the receipt "Cancel a contract" sends, and what the order
 * e-mails carry below the order (the shop's terms, its withdrawal
 * information, and the EU's model withdrawal form, `../legal/texts.ts`).
 * Their own file, so the e-mails' other words stay as they were; the layout
 * (`emails.ts`) reads them beside those.
 *
 * Every legal text is the shop's own, read from its settings
 * (`{{practice.terms}}`, `{{practice.withdrawal_info}}`): nothing here is
 * legal prose of the app's (CD4). An empty withdrawal text prints the
 * placeholder line (`notWritten`) while the EU parts are on, so the owner
 * sees what to fill; empty terms are left out.
 *
 * Product research, not legal advice. Drafts until a native speaker has
 * read them.
 */
import { MODEL_FORM, type ModelForm } from "../legal/texts.ts";
import type { Tag } from "./labels.ts";
import type { Words } from "./emails.ts";

/** The outbox kinds whose words are here. */
export const LEGAL_KINDS = ["withdrawal-receipt"] as const;
export type LegalKind = (typeof LEGAL_KINDS)[number];

export interface LegalEmailWords {
  "withdrawal-receipt": Words;
  /** The receipt's rows: what was sent, as typed. */
  reference: string;
  name: string;
  orderNumber: string;
  cancelling: string;
  whichItems: string;
  received: string;
  whyWithdrawal: string;
  /** Under an order e-mail's heading while the EU parts are on: keep it. */
  keepIt: string;
  termsTitle: string;
  withdrawTitle: string;
  /** In place of a text the shop has not written yet. */
  notWritten: string;
  /** The model form, in this language's official wording (or a translation, which its first line says it is). */
  form: EmailForm;
}

/** The shop's own name, address and e-mail, as the model form's first line wants them. */
const TRADER = "{{appName}}, {{practice.address_line1}}, {{practice.city}} {{practice.zip}}, {{practice.email}}";

/** The model form as an e-mail prints it: the trader's line filled, a translation saying so in its first line. */
export type EmailForm = Omit<ModelForm, "translation">;

const withTrader = ({ translation, ...form }: ModelForm): EmailForm => ({
  ...form,
  intro: translation === null ? form.intro : `${translation} ${form.intro}`,
  to: form.to.replace("{to}", TRADER),
});

export const LEGAL_EMAIL_WORDS: Record<Tag, LegalEmailWords> = {
  "en-US": {
    "withdrawal-receipt": {
      name: "Cancellation received",
      subject: "We received your cancellation {{withdrawal.number}}",
      preheader: "Received {{withdrawal.received_at}}. This is your receipt.",
      heading: "We received your cancellation",
      paras: ["This is your receipt. It repeats what you sent us, as you typed it."],
      after: ["{{appName}} checks it against the order and replies."],
    },
    reference: "Reference",
    name: "Name",
    orderNumber: "Order number",
    cancelling: "Cancelling",
    whichItems: "Which items",
    received: "Received",
    whyWithdrawal: "You're getting this e-mail because this address was given when a contract with {{appName}} was cancelled.",
    keepIt: "This e-mail confirms your order. Keep it: it holds the order, the shop's terms, how to withdraw and the form to do it.",
    termsTitle: "Terms of sale",
    withdrawTitle: "Your right to withdraw",
    notWritten: "The shop has not written this text yet.",
    form: withTrader(MODEL_FORM["en-US"]),
  },
  "de-DE": {
    "withdrawal-receipt": {
      name: "Widerruf eingegangen",
      subject: "Ihr Widerruf {{withdrawal.number}} ist bei uns eingegangen",
      preheader: "Eingegangen am {{withdrawal.received_at}}. Dies ist Ihre Eingangsbestätigung.",
      heading: "Ihr Widerruf ist bei uns eingegangen",
      paras: ["Dies ist Ihre Eingangsbestätigung. Sie wiederholt, was Sie uns geschickt haben, so wie Sie es eingegeben haben."],
      after: ["{{appName}} prüft ihn anhand der Bestellung und antwortet Ihnen."],
    },
    reference: "Referenz",
    name: "Ihr Name",
    orderNumber: "Bestellnummer",
    cancelling: "Widerrufen wird",
    whichItems: "Welche Artikel",
    received: "Eingegangen",
    whyWithdrawal: "Sie erhalten diese E-Mail, weil diese Adresse bei einem Widerruf eines Vertrags mit {{appName}} angegeben wurde.",
    keepIt: "Diese E-Mail bestätigt Ihre Bestellung. Bewahren Sie sie auf: Sie enthält die Bestellung, die Geschäftsbedingungen des Shops, die Widerrufsbelehrung und das Formular dafür.",
    termsTitle: "Allgemeine Geschäftsbedingungen",
    withdrawTitle: "Ihr Widerrufsrecht",
    notWritten: "Der Shop hat diesen Text noch nicht geschrieben.",
    form: withTrader(MODEL_FORM["de-DE"]),
  },
  "fr-FR": {
    "withdrawal-receipt": {
      name: "Rétractation reçue",
      subject: "Nous avons reçu votre rétractation {{withdrawal.number}}",
      preheader: "Reçue le {{withdrawal.received_at}}. Voici votre accusé de réception.",
      heading: "Nous avons reçu votre rétractation",
      paras: ["Voici votre accusé de réception. Il reprend ce que vous nous avez envoyé, tel que vous l'avez saisi."],
      after: ["{{appName}} la vérifie au regard de la commande et vous répond."],
    },
    reference: "Référence",
    name: "Nom",
    orderNumber: "Numéro de commande",
    cancelling: "Rétractation de",
    whichItems: "Quels articles",
    received: "Reçue",
    whyWithdrawal: "Vous recevez cet e-mail parce que cette adresse a été indiquée lors d'une rétractation d'un contrat avec {{appName}}.",
    keepIt: "Cet e-mail confirme votre commande. Conservez-le : il contient la commande, les conditions de la boutique, la façon de vous rétracter et le formulaire pour le faire.",
    termsTitle: "Conditions générales de vente",
    withdrawTitle: "Votre droit de rétractation",
    notWritten: "La boutique n'a pas encore rédigé ce texte.",
    form: withTrader(MODEL_FORM["fr-FR"]),
  },
  "da-DK": {
    "withdrawal-receipt": {
      name: "Fortrydelse modtaget",
      subject: "Vi har modtaget din fortrydelse {{withdrawal.number}}",
      preheader: "Modtaget {{withdrawal.received_at}}. Dette er din kvittering.",
      heading: "Vi har modtaget din fortrydelse",
      paras: ["Dette er din kvittering. Den gentager, hvad du sendte os, sådan som du skrev det."],
      after: ["{{appName}} tjekker den mod bestillingen og svarer dig."],
    },
    reference: "Referencenummer",
    name: "Navn",
    orderNumber: "Ordrenummer",
    cancelling: "Fortrydelse af",
    whichItems: "Hvilke varer",
    received: "Modtaget",
    whyWithdrawal: "Du får denne e-mail, fordi denne adresse blev oplyst, da en aftale med {{appName}} blev fortrudt.",
    keepIt: "Denne e-mail bekræfter din bestilling. Gem den: den indeholder bestillingen, butikkens betingelser, hvordan du fortryder og formularen til det.",
    termsTitle: "Salgsbetingelser",
    withdrawTitle: "Din fortrydelsesret",
    notWritten: "Butikken har ikke skrevet denne tekst endnu.",
    form: withTrader(MODEL_FORM["da-DK"]),
  },
  "cs-CZ": {
    "withdrawal-receipt": {
      name: "Odstoupení přijato",
      subject: "Přijali jsme vaše odstoupení {{withdrawal.number}}",
      preheader: "Přijato {{withdrawal.received_at}}. Toto je vaše potvrzení o přijetí.",
      heading: "Přijali jsme vaše odstoupení",
      paras: ["Toto je vaše potvrzení o přijetí. Opakuje, co jste nám poslali, tak jak jste to napsali."],
      after: ["{{appName}} ho porovná s objednávkou a odpoví vám."],
    },
    reference: "Číslo",
    name: "Jméno",
    orderNumber: "Číslo objednávky",
    cancelling: "Odstoupení od",
    whichItems: "Které položky",
    received: "Přijato",
    whyWithdrawal: "Tento e-mail dostáváte, protože tato adresa byla uvedena při odstoupení od smlouvy s {{appName}}.",
    keepIt: "Tento e-mail potvrzuje vaši objednávku. Uschovejte si ho: obsahuje objednávku, obchodní podmínky obchodu, poučení o odstoupení a formulář k tomu.",
    termsTitle: "Obchodní podmínky",
    withdrawTitle: "Vaše právo odstoupit od smlouvy",
    notWritten: "Obchod tento text zatím nenapsal.",
    form: withTrader(MODEL_FORM["cs-CZ"]),
  },
  "ar-EG": {
    "withdrawal-receipt": {
      name: "تم استلام الانسحاب",
      subject: "استلمنا طلب الانسحاب {{withdrawal.number}}",
      preheader: "استُلم في {{withdrawal.received_at}}. هذا إيصالك.",
      heading: "استلمنا طلب الانسحاب الخاص بك",
      paras: ["هذا إيصالك. يكرر ما أرسلته إلينا كما كتبته."],
      after: ["يراجعه {{appName}} مقابل الطلب ويرد عليك."],
    },
    reference: "المرجع",
    name: "الاسم",
    orderNumber: "رقم الطلب",
    cancelling: "الانسحاب من",
    whichItems: "أي السلع",
    received: "تاريخ الاستلام",
    whyWithdrawal: "تصلك هذه الرسالة لأن هذا العنوان ذُكر عند الانسحاب من عقد مع {{appName}}.",
    keepIt: "تؤكد هذه الرسالة طلبك. احتفظ بها: فهي تتضمن الطلب وشروط المتجر وطريقة الانسحاب والنموذج الخاص به.",
    termsTitle: "شروط البيع",
    withdrawTitle: "حقك في الانسحاب",
    notWritten: "لم يكتب المتجر هذا النص بعد.",
    form: withTrader(MODEL_FORM["ar-EG"]),
  },
  "zh-CN": {
    "withdrawal-receipt": {
      name: "已收到撤销",
      subject: "我们已收到您的撤销 {{withdrawal.number}}",
      preheader: "收到时间 {{withdrawal.received_at}}。这是您的回执。",
      heading: "我们已收到您的撤销",
      paras: ["这是您的回执。它按您填写的原样重复您发给我们的内容。"],
      after: ["{{appName}} 会对照订单核对后回复您。"],
    },
    reference: "编号",
    name: "姓名",
    orderNumber: "订单号",
    cancelling: "撤销内容",
    whichItems: "哪些商品",
    received: "收到时间",
    whyWithdrawal: "您收到此邮件，是因为在撤销与 {{appName}} 的合同时填写了此地址。",
    keepIt: "此邮件确认您的订单。请保存：其中包含订单、本店条款、撤销方法及撤销表格。",
    termsTitle: "销售条款",
    withdrawTitle: "您的撤销权",
    notWritten: "本店尚未撰写此文本。",
    form: withTrader(MODEL_FORM["zh-CN"]),
  },
  "zh-TW": {
    "withdrawal-receipt": {
      name: "已收到撤銷",
      subject: "我們已收到您的撤銷 {{withdrawal.number}}",
      preheader: "收到時間 {{withdrawal.received_at}}。這是您的回執。",
      heading: "我們已收到您的撤銷",
      paras: ["這是您的回執。它依您填寫的原樣重述您寄給我們的內容。"],
      after: ["{{appName}} 會對照訂單核對後回覆您。"],
    },
    reference: "編號",
    name: "姓名",
    orderNumber: "訂單編號",
    cancelling: "撤銷內容",
    whichItems: "哪些商品",
    received: "收到時間",
    whyWithdrawal: "您收到此郵件，是因為在撤銷與 {{appName}} 的合約時填寫了此地址。",
    keepIt: "此郵件確認您的訂單。請保存：其中包含訂單、本店條款、撤銷方式及撤銷表格。",
    termsTitle: "銷售條款",
    withdrawTitle: "您的撤銷權",
    notWritten: "本店尚未撰寫此文字。",
    form: withTrader(MODEL_FORM["zh-TW"]),
  },
};
