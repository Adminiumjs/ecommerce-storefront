/**
 * The manifest's words for the legal duties (plan 83, OS-L) in the seven
 * languages beside English, keyed by the English label as `labels.ts` looks
 * them up. Their own file, beside `words.ts`. Drafts until a native speaker
 * has read them.
 */
import type { Translation } from "./labels.ts";

export const LEGAL_WORDS: Record<string, Translation> = {
  "Cancellation": { "de-DE": "Widerruf", "fr-FR": "Rétractation", "da-DK": "Fortrydelse", "cs-CZ": "Odstoupení", "ar-EG": "انسحاب", "zh-CN": "撤销", "zh-TW": "撤銷" },
  "Cancellations": { "de-DE": "Widerrufe", "fr-FR": "Rétractations", "da-DK": "Fortrydelser", "cs-CZ": "Odstoupení", "ar-EG": "طلبات الانسحاب", "zh-CN": "撤销", "zh-TW": "撤銷" },
  "Cancellation received": { "de-DE": "Widerruf eingegangen", "fr-FR": "Rétractation reçue", "da-DK": "Fortrydelse modtaget", "cs-CZ": "Odstoupení přijato", "ar-EG": "تم استلام الانسحاب", "zh-CN": "已收到撤销", "zh-TW": "已收到撤銷" },
  "Checked": { "de-DE": "Geprüft", "fr-FR": "Vérifiée", "da-DK": "Tjekket", "cs-CZ": "Zkontrolováno", "ar-EG": "تمت المراجعة", "zh-CN": "已核对", "zh-TW": "已核對" },
  "Checked at": { "de-DE": "Geprüft am", "fr-FR": "Vérifiée le", "da-DK": "Tjekket den", "cs-CZ": "Zkontrolováno dne", "ar-EG": "تاريخ المراجعة", "zh-CN": "核对时间", "zh-TW": "核對時間" },
  "Checked by": { "de-DE": "Geprüft von", "fr-FR": "Vérifiée par", "da-DK": "Tjekket af", "cs-CZ": "Zkontroloval(a)", "ar-EG": "راجعه", "zh-CN": "核对人", "zh-TW": "核對人" },
  "E-mail for the receipt": { "de-DE": "E-Mail für die Bestätigung", "fr-FR": "E-mail pour l’accusé de réception", "da-DK": "E-mail til kvitteringen", "cs-CZ": "E-mail pro potvrzení", "ar-EG": "البريد الإلكتروني للإيصال", "zh-CN": "接收回执的邮箱", "zh-TW": "接收回執的電子郵件" },
  "EU consumer parts shown": { "de-DE": "EU-Verbraucherteile werden gezeigt", "fr-FR": "Mentions pour les consommateurs de l’UE affichées", "da-DK": "EU-forbrugerdele vises", "cs-CZ": "Části pro spotřebitele v EU zobrazeny", "ar-EG": "عرض أجزاء مستهلكي الاتحاد الأوروبي", "zh-CN": "显示欧盟消费者部分", "zh-TW": "顯示歐盟消費者部分" },
  "Legal notice": { "de-DE": "Impressum", "fr-FR": "Mentions légales", "da-DK": "Kontaktoplysninger og virksomhedsoplysninger", "cs-CZ": "Právní informace", "ar-EG": "البيانات القانونية", "zh-CN": "法律声明", "zh-TW": "法律聲明" },
  "Order number, as typed": { "de-DE": "Bestellnummer, wie eingegeben", "fr-FR": "Numéro de commande, tel que saisi", "da-DK": "Ordrenummer, som skrevet", "cs-CZ": "Číslo objednávky, jak bylo napsáno", "ar-EG": "رقم الطلب كما كُتب", "zh-CN": "订单号（按填写原样）", "zh-TW": "訂單編號（依填寫原樣）" },
  "Reference": { "de-DE": "Referenz", "fr-FR": "Référence", "da-DK": "Reference", "cs-CZ": "Číslo", "ar-EG": "المرجع", "zh-CN": "编号", "zh-TW": "編號" },
  "Sells to consumers in the EU": { "de-DE": "Verkauft an Verbraucher in der EU", "fr-FR": "Vend à des consommateurs dans l’UE", "da-DK": "Sælger til forbrugere i EU", "cs-CZ": "Prodává spotřebitelům v EU", "ar-EG": "يبيع للمستهلكين في الاتحاد الأوروبي", "zh-CN": "向欧盟消费者销售", "zh-TW": "向歐盟消費者銷售" },
  "Some items": { "de-DE": "Einige Artikel", "fr-FR": "Certains articles", "da-DK": "Nogle varer", "cs-CZ": "Některé položky", "ar-EG": "بعض السلع", "zh-CN": "部分商品", "zh-TW": "部分商品" },
  "Surface": { "de-DE": "Oberfläche", "fr-FR": "Surface", "da-DK": "Overflade", "cs-CZ": "Rozhraní", "ar-EG": "الواجهة", "zh-CN": "页面", "zh-TW": "頁面" },
  "The whole order": { "de-DE": "Die ganze Bestellung", "fr-FR": "Toute la commande", "da-DK": "Hele bestillingen", "cs-CZ": "Celá objednávka", "ar-EG": "الطلب بالكامل", "zh-CN": "整个订单", "zh-TW": "整筆訂單" },
  "What is cancelled": { "de-DE": "Was widerrufen wird", "fr-FR": "Ce qui est rétracté", "da-DK": "Hvad der fortrydes", "cs-CZ": "Od čeho se odstupuje", "ar-EG": "ما يُنسحب منه", "zh-CN": "撤销内容", "zh-TW": "撤銷內容" },
  "Which items, as typed": { "de-DE": "Welche Artikel, wie eingegeben", "fr-FR": "Quels articles, tel que saisi", "da-DK": "Hvilke varer, som skrevet", "cs-CZ": "Které položky, jak bylo napsáno", "ar-EG": "أي السلع كما كُتب", "zh-CN": "哪些商品（按填写原样）", "zh-TW": "哪些商品（依填寫原樣）" },
  "Withdrawal information": { "de-DE": "Widerrufsbelehrung", "fr-FR": "Informations sur la rétractation", "da-DK": "Oplysninger om fortrydelsesret", "cs-CZ": "Poučení o odstoupení od smlouvy", "ar-EG": "معلومات الانسحاب", "zh-CN": "撤销须知", "zh-TW": "撤銷須知" },
};
