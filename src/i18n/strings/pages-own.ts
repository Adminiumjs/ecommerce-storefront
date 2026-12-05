/**
 * The words of the owner's pages inside the shop (plan 84 §1c, A5): a Landing
 * page the owner made on the dashboard, shown at `/pages/<address>` inside the
 * shop's header and footer. The page's own words are the owner's, in the
 * page's language; the shop says only that it is reading one.
 *
 * Their own area, so the other lanes' words stay as they were.
 */
const en = {
  "ownPage.loading": "Loading the page",
};

const de: Record<keyof typeof en, string> = {
  "ownPage.loading": "Die Seite wird geladen",
};

const fr: Record<keyof typeof en, string> = {
  "ownPage.loading": "Chargement de la page",
};

const da: Record<keyof typeof en, string> = {
  "ownPage.loading": "Siden indlæses",
};

const cs: Record<keyof typeof en, string> = {
  "ownPage.loading": "Načítání stránky",
};

const ar: Record<keyof typeof en, string> = {
  "ownPage.loading": "جارٍ تحميل الصفحة",
};

const zhCN: Record<keyof typeof en, string> = {
  "ownPage.loading": "正在加载页面",
};

const zhTW: Record<keyof typeof en, string> = {
  "ownPage.loading": "正在載入頁面",
};

export const pagesOwn = {
  "en-US": en,
  "de-DE": de,
  "fr-FR": fr,
  "da-DK": da,
  "cs-CZ": cs,
  "ar-EG": ar,
  "zh-CN": zhCN,
  "zh-TW": zhTW,
};
