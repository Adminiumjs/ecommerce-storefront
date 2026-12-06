/**
 * The words of the built-in skins and the owner's theme layer (plan 84 §1c):
 * what a price holds, the text page's parts, and the skins' own names as the
 * desk shows them. Their own area, so the shop's other string files stay as
 * they were. English is the source; the seven others are drafts until a
 * native speaker has read them.
 */
const en = {
  "shop.price.vatNote": "incl. VAT, plus delivery",
  "shop.page.changed": "Last changed {date}",
  "shop.page.contents": "On this page",
  "skin.name.northline": "Outfitter",
  "skin.name.soft": "Soft",
  "skin.name.editorial": "Editorial",
  "skin.name.poster": "Poster",
  "skin.name.fieldkit": "Field Kit",
};

type Words = { [K in keyof typeof en]: string };

const de: Words = {
  "shop.price.vatNote": "inkl. MwSt., zzgl. Versand",
  "shop.page.changed": "Zuletzt geändert am {date}",
  "shop.page.contents": "Auf dieser Seite",
  "skin.name.northline": "Ausrüster",
  "skin.name.soft": "Soft",
  "skin.name.editorial": "Editorial",
  "skin.name.poster": "Poster",
  "skin.name.fieldkit": "Feldausrüstung",
};

const fr: Words = {
  "shop.price.vatNote": "TVA incluse, hors livraison",
  "shop.page.changed": "Dernière modification le {date}",
  "shop.page.contents": "Sur cette page",
  "skin.name.northline": "Équipementier",
  "skin.name.soft": "Soft",
  "skin.name.editorial": "Editorial",
  "skin.name.poster": "Poster",
  "skin.name.fieldkit": "Kit de terrain",
};

const da: Words = {
  "shop.price.vatNote": "inkl. moms, plus levering",
  "shop.page.changed": "Sidst ændret {date}",
  "shop.page.contents": "På denne side",
  "skin.name.northline": "Udstyrer",
  "skin.name.soft": "Soft",
  "skin.name.editorial": "Editorial",
  "skin.name.poster": "Poster",
  "skin.name.fieldkit": "Feltudstyr",
};

const cs: Words = {
  "shop.price.vatNote": "vč. DPH, plus doprava",
  "shop.page.changed": "Naposledy změněno {date}",
  "shop.page.contents": "Na této stránce",
  "skin.name.northline": "Výstrojce",
  "skin.name.soft": "Soft",
  "skin.name.editorial": "Editorial",
  "skin.name.poster": "Poster",
  "skin.name.fieldkit": "Polní výbava",
};

const ar: Words = {
  "shop.price.vatNote": "شامل ضريبة القيمة المضافة، والتوصيل إضافي",
  "shop.page.changed": "آخر تغيير {date}",
  "shop.page.contents": "في هذه الصفحة",
  "skin.name.northline": "المُجهِّز",
  "skin.name.soft": "Soft",
  "skin.name.editorial": "Editorial",
  "skin.name.poster": "Poster",
  "skin.name.fieldkit": "عُدّة الميدان",
};

const zhCN: Words = {
  "shop.price.vatNote": "含增值税，另加运费",
  "shop.page.changed": "最后更改于 {date}",
  "shop.page.contents": "本页内容",
  "skin.name.northline": "装备店",
  "skin.name.soft": "Soft",
  "skin.name.editorial": "Editorial",
  "skin.name.poster": "Poster",
  "skin.name.fieldkit": "野外装备",
};

const zhTW: Words = {
  "shop.price.vatNote": "含加值稅，另加運費",
  "shop.page.changed": "最後更改於 {date}",
  "shop.page.contents": "本頁內容",
  "skin.name.northline": "裝備店",
  "skin.name.soft": "Soft",
  "skin.name.editorial": "Editorial",
  "skin.name.poster": "Poster",
  "skin.name.fieldkit": "野外裝備",
};

export const skins = {
  "en-US": en,
  "de-DE": de,
  "fr-FR": fr,
  "da-DK": da,
  "cs-CZ": cs,
  "ar-EG": ar,
  "zh-CN": zhCN,
  "zh-TW": zhTW,
};
