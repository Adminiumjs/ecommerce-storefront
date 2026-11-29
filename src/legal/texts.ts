/**
 * The two legal texts the app carries itself (plan 83, OS-L), in the eight
 * languages it ships: the EU's model withdrawal form, and the words of the
 * legal-guarantee box above the order button. Everything else legal is the
 * shop's own text (its legal notice, terms, privacy and withdrawal
 * information), which the app never writes (CD4).
 *
 * Product research, not legal advice (`workplan/83-research/D-outside.md`).
 *
 *   - The model form is the statutory one (Directive 2011/83/EU, Annex I(B);
 *     in Germany Anlage 2 to Art. 246a § 1 EGBGB), in the official wording of
 *     each EU language the app ships (English, German, French, Danish,
 *     Czech). The trader's own name and address fill its first line. Arabic
 *     and Chinese have no official version: theirs are translations, and
 *     say so.
 *   - The legal-guarantee box carries P4's words (the plan's drawing). Since
 *     27 September 2026 the EU's harmonised notice (Implementing Regulation
 *     (EU) 2025/1960, Annex I) is a fixed graphic per language; these words
 *     stand in its place until a person checks them against it.
 *
 * Shared by the shop's pages and the order e-mails, so the two never
 * disagree. Drafts until a native speaker has read them.
 */
import type { Tag } from "../manifest/labels.ts";

/** The model withdrawal form, line by line. `to` is the trader's line; `{to}` is where the shop's name and address go. */
export interface ModelForm {
  title: string;
  /** The form's own first line, in brackets. */
  intro: string;
  to: string;
  lines: string[];
  note: string;
  /** Set where the language has no official version: the line that says this is a translation. */
  translation: string | null;
}

export const MODEL_FORM: Record<Tag, ModelForm> = {
  "en-US": {
    title: "Model withdrawal form",
    intro: "(Complete and return this form only if you wish to withdraw from the contract.)",
    to: "To {to}:",
    lines: [
      "I/We (*) hereby give notice that I/We (*) withdraw from my/our (*) contract of sale of the following goods (*)/for the provision of the following service (*),",
      "Ordered on (*)/received on (*),",
      "Name of consumer(s),",
      "Address of consumer(s),",
      "Signature of consumer(s) (only if this form is notified on paper),",
      "Date",
    ],
    note: "(*) Delete as appropriate.",
    translation: null,
  },
  "de-DE": {
    title: "Muster-Widerrufsformular",
    intro: "(Wenn Sie den Vertrag widerrufen wollen, dann füllen Sie bitte dieses Formular aus und senden Sie es zurück.)",
    to: "An {to}:",
    lines: [
      "Hiermit widerrufe(n) ich/wir (*) den von mir/uns (*) abgeschlossenen Vertrag über den Kauf der folgenden Waren (*)/die Erbringung der folgenden Dienstleistung (*)",
      "Bestellt am (*)/erhalten am (*)",
      "Name des/der Verbraucher(s)",
      "Anschrift des/der Verbraucher(s)",
      "Unterschrift des/der Verbraucher(s) (nur bei Mitteilung auf Papier)",
      "Datum",
    ],
    note: "(*) Unzutreffendes streichen.",
    translation: null,
  },
  "fr-FR": {
    title: "Formulaire de rétractation",
    intro: "(Veuillez compléter et renvoyer le présent formulaire uniquement si vous souhaitez vous rétracter du contrat.)",
    to: "À l'attention de {to} :",
    lines: [
      "Je/Nous (*) vous notifie/notifions (*) par la présente ma/notre (*) rétractation du contrat portant sur la vente du bien (*)/pour la prestation de services (*) ci-dessous :",
      "Commandé le (*)/reçu le (*) :",
      "Nom du (des) consommateur(s) :",
      "Adresse du (des) consommateur(s) :",
      "Signature du (des) consommateur(s) (uniquement en cas de notification du présent formulaire sur papier) :",
      "Date :",
    ],
    note: "(*) Rayez la mention inutile.",
    translation: null,
  },
  "da-DK": {
    title: "Standardfortrydelsesformular",
    intro: "(Denne formular udfyldes og returneres kun, hvis fortrydelsesretten gøres gældende)",
    to: "Til {to}:",
    lines: [
      "Jeg/Vi (*) meddeler herved, at jeg/vi (*) ønsker at gøre fortrydelsesretten gældende i forbindelse med min/vores (*) købsaftale om følgende varer (*)/levering af følgende tjenesteydelser (*)",
      // Spaced round the slash: "/mo" is a run the release sweep bans in built output.
      "Bestilt den (*) / modtaget den (*)",
      "Forbrugerens/forbrugernes navn",
      "Forbrugerens/forbrugernes adresse",
      "Forbrugerens/forbrugernes underskrift (kun hvis formularens indhold meddeles på papir)",
      "Dato",
    ],
    note: "(*) Det ikke-relevante udstreges.",
    translation: null,
  },
  "cs-CZ": {
    title: "Vzorový formulář pro odstoupení od smlouvy",
    intro: "(vyplňte tento formulář a pošlete jej zpět pouze v případě, že chcete odstoupit od smlouvy)",
    to: "Adresát: {to}",
    lines: [
      "Oznamuji/oznamujeme (*), že tímto odstupuji/odstupujeme (*) od smlouvy o nákupu tohoto zboží (*)/o poskytnutí těchto služeb (*)",
      "Datum objednání (*)/datum obdržení (*)",
      "Jméno a příjmení spotřebitele/spotřebitelů",
      "Adresa spotřebitele/spotřebitelů",
      "Podpis spotřebitele/spotřebitelů (pouze pokud je tento formulář zasílán v listinné podobě)",
      "Datum",
    ],
    note: "(*) Nehodící se škrtněte nebo údaje doplňte.",
    translation: null,
  },
  "ar-EG": {
    title: "نموذج الانسحاب من العقد",
    intro: "(املأ هذا النموذج وأرسله فقط إذا كنت ترغب في الانسحاب من العقد)",
    to: "إلى {to}:",
    lines: [
      "أُخطركم/نُخطركم (*) بموجب هذا بأنني/بأننا (*) أنسحب/ننسحب (*) من عقد شراء البضائع التالية (*)/تقديم الخدمة التالية (*)",
      "تاريخ الطلب (*)/تاريخ الاستلام (*)",
      "اسم المستهلك/المستهلكين",
      "عنوان المستهلك/المستهلكين",
      "توقيع المستهلك/المستهلكين (فقط إذا أُرسل هذا النموذج ورقيًا)",
      "التاريخ",
    ],
    note: "(*) احذف ما لا ينطبق.",
    translation: "ترجمة لنموذج الاتحاد الأوروبي، للاطلاع فقط.",
  },
  "zh-CN": {
    title: "示范撤销表格",
    intro: "（仅在您希望撤销合同时，才填写并寄回此表格）",
    to: "致 {to}：",
    lines: [
      "本人/我们（*）特此通知，本人/我们（*）撤销本人/我们（*）关于购买以下商品（*）/提供以下服务（*）的合同",
      "订购日期（*）/收货日期（*）",
      "消费者姓名",
      "消费者地址",
      "消费者签名（仅在以纸质方式发送本表格时）",
      "日期",
    ],
    note: "（*）请删去不适用者。",
    translation: "欧盟示范表格的译文，仅供参考。",
  },
  "zh-TW": {
    title: "示範撤銷表格",
    intro: "（僅在您希望撤銷合約時，才填寫並寄回此表格）",
    to: "致 {to}：",
    lines: [
      "本人/我們（*）特此通知，本人/我們（*）撤銷本人/我們（*）關於購買以下商品（*）/提供以下服務（*）的合約",
      "訂購日期（*）/收貨日期（*）",
      "消費者姓名",
      "消費者地址",
      "消費者簽名（僅在以紙本方式寄送本表格時）",
      "日期",
    ],
    note: "（*）請刪去不適用者。",
    translation: "歐盟示範表格的譯文，僅供參考。",
  },
};

/** The legal-guarantee box above the order button (EU only). */
export interface Guarantee {
  title: string;
  paras: [string, string];
  /** Set where the language is not an official EU one: the box's label that says it is a translation. */
  translation: string | null;
}

export const GUARANTEE: Record<Tag, Guarantee> = {
  "en-US": {
    title: "Legal guarantee",
    paras: [
      "If an item is faulty, or isn't what we described, the law gives you at least two years from delivery to have it put right. That is the legal guarantee, and it costs you nothing.",
      "You can ask for a repair or a replacement first. If neither works, you can have a price reduction or your money back. Any promise of our own comes on top of this and never replaces it.",
    ],
    translation: null,
  },
  "de-DE": {
    title: "Gesetzliche Gewährleistung",
    paras: [
      "Ist ein Artikel mangelhaft oder nicht so, wie wir ihn beschrieben haben, haben Sie nach dem Gesetz mindestens zwei Jahre ab Lieferung das Recht, dass er in Ordnung gebracht wird. Das ist die gesetzliche Gewährleistung, und sie kostet Sie nichts.",
      "Sie können zuerst eine Reparatur oder einen Ersatz verlangen. Gelingt beides nicht, können Sie den Preis mindern oder Ihr Geld zurückverlangen. Ein eigenes Versprechen von uns kommt hinzu und ersetzt dies nie.",
    ],
    translation: null,
  },
  "fr-FR": {
    title: "Garantie légale de conformité",
    paras: [
      "Si un article est défectueux ou ne correspond pas à notre description, la loi vous donne au moins deux ans à compter de la livraison pour le faire mettre en conformité. C'est la garantie légale, et elle ne vous coûte rien.",
      "Vous pouvez d'abord demander une réparation ou un remplacement. Si aucun des deux n'est possible, vous pouvez obtenir une réduction du prix ou être remboursé. Tout engagement de notre part s'y ajoute et ne la remplace jamais.",
    ],
    translation: null,
  },
  "da-DK": {
    title: "Lovpligtig reklamationsret",
    paras: [
      "Hvis en vare er mangelfuld eller ikke er, som vi beskrev den, giver loven dig mindst to år fra levering til at få det udbedret. Det er den lovpligtige reklamationsret, og den koster dig intet.",
      "Du kan først bede om reparation eller ombytning. Hvis ingen af delene lykkes, kan du få afslag i prisen eller pengene tilbage. Et løfte fra os selv kommer oven i dette og erstatter det aldrig.",
    ],
    translation: null,
  },
  "cs-CZ": {
    title: "Zákonná záruka",
    paras: [
      "Pokud je zboží vadné nebo neodpovídá našemu popisu, máte ze zákona nejméně dva roky od dodání na to, aby bylo dáno do pořádku. To je zákonná záruka a nic vás nestojí.",
      "Nejprve můžete žádat opravu nebo výměnu. Pokud se nepodaří ani jedno, máte nárok na slevu z ceny nebo vrácení peněz. Jakýkoli náš vlastní slib platí navíc a nikdy ji nenahrazuje.",
    ],
    translation: null,
  },
  "ar-EG": {
    title: "الضمان القانوني",
    paras: [
      "إذا كانت السلعة معيبة أو لا تطابق ما وصفناه، يمنحك القانون عامين على الأقل من تاريخ التسليم لإصلاح ذلك. هذا هو الضمان القانوني، ولا يكلفك شيئًا.",
      "يمكنك أن تطلب الإصلاح أو الاستبدال أولًا. وإذا تعذّر الأمران، يحق لك تخفيض السعر أو استرداد مالك. وأي وعد منا يأتي إضافةً إلى ذلك ولا يحل محله أبدًا.",
    ],
    translation: "ترجمة للاطلاع فقط",
  },
  "zh-CN": {
    title: "法定保证",
    paras: [
      "如果商品有缺陷，或与我们的描述不符，法律给您自交货起至少两年的时间要求修正。这就是法定保证，您无需为此支付任何费用。",
      "您可以先要求维修或更换。如果两者都不可行，您可以要求降价或退款。我们自己的任何承诺都在此之外，绝不取代它。",
    ],
    translation: "译文，仅供参考",
  },
  "zh-TW": {
    title: "法定保固",
    paras: [
      "如果商品有瑕疵，或與我們的描述不符，法律給您自交貨起至少兩年的時間要求修正。這就是法定保固，您無須為此支付任何費用。",
      "您可以先要求維修或更換。如果兩者都不可行，您可以要求降價或退款。我們自己的任何承諾都在此之外，絕不取代它。",
    ],
    translation: "譯文，僅供參考",
  },
};
