/**
 * The manifest's words for the owner's theme layer over the chosen skin (plan
 * 84 §1c, A4: the desk's Skin pane; the dashboard's settings form shows the
 * same columns): the line under the name, the colours, the faces, the
 * corners, the home page's sections, the announcement link's words, the
 * footer's own lines and the home page's pictures, in the seven languages
 * beside English, keyed by the English label as `labels.ts` looks them up. A
 * face's name is its own in every language. The fleet's words (Online
 * Ordering's, Hotel Reservations'), so every app says them alike. Drafts until
 * a native speaker has read them.
 */
import type { Translation } from "./labels.ts";

/** A name kept as it is in every language: a typeface's. */
const same = (name: string): Translation => ({ "de-DE": name, "fr-FR": name, "da-DK": name, "cs-CZ": name, "ar-EG": name, "zh-CN": name, "zh-TW": name });

export const THEME_WORDS: Record<string, Translation> = {
  "Tagline": { "de-DE": "Slogan", "fr-FR": "Slogan", "da-DK": "Slogan", "cs-CZ": "Slogan", "ar-EG": "الشعار", "zh-CN": "标语", "zh-TW": "標語" },
  "Accent colour": { "de-DE": "Akzentfarbe", "fr-FR": "Couleur d’accent", "da-DK": "Accentfarve", "cs-CZ": "Zvýrazňující barva", "ar-EG": "لون التمييز", "zh-CN": "强调色", "zh-TW": "強調色" },
  "Accent colour, dark theme": { "de-DE": "Akzentfarbe, dunkles Design", "fr-FR": "Couleur d’accent, thème sombre", "da-DK": "Accentfarve, mørkt tema", "cs-CZ": "Zvýrazňující barva, tmavý motiv", "ar-EG": "لون التمييز، المظهر الداكن", "zh-CN": "强调色（深色主题）", "zh-TW": "強調色（深色主題）" },
  "Second accent": { "de-DE": "Zweite Akzentfarbe", "fr-FR": "Seconde couleur d’accent", "da-DK": "Anden accentfarve", "cs-CZ": "Druhá zvýrazňující barva", "ar-EG": "لون التمييز الثاني", "zh-CN": "第二强调色", "zh-TW": "第二強調色" },
  "Second accent, dark theme": { "de-DE": "Zweite Akzentfarbe, dunkles Design", "fr-FR": "Seconde couleur d’accent, thème sombre", "da-DK": "Anden accentfarve, mørkt tema", "cs-CZ": "Druhá zvýrazňující barva, tmavý motiv", "ar-EG": "لون التمييز الثاني، المظهر الداكن", "zh-CN": "第二强调色（深色主题）", "zh-TW": "第二強調色（深色主題）" },
  "Page background": { "de-DE": "Seitenhintergrund", "fr-FR": "Fond de page", "da-DK": "Sidebaggrund", "cs-CZ": "Pozadí stránky", "ar-EG": "خلفية الصفحة", "zh-CN": "页面背景", "zh-TW": "頁面背景" },
  "Page background, dark theme": { "de-DE": "Seitenhintergrund, dunkles Design", "fr-FR": "Fond de page, thème sombre", "da-DK": "Sidebaggrund, mørkt tema", "cs-CZ": "Pozadí stránky, tmavý motiv", "ar-EG": "خلفية الصفحة، المظهر الداكن", "zh-CN": "页面背景（深色主题）", "zh-TW": "頁面背景（深色主題）" },
  "Surface colour": { "de-DE": "Flächenfarbe", "fr-FR": "Couleur des surfaces", "da-DK": "Fladefarve", "cs-CZ": "Barva ploch", "ar-EG": "لون الأسطح", "zh-CN": "卡片底色", "zh-TW": "卡片底色" },
  "Surface colour, dark theme": { "de-DE": "Flächenfarbe, dunkles Design", "fr-FR": "Couleur des surfaces, thème sombre", "da-DK": "Fladefarve, mørkt tema", "cs-CZ": "Barva ploch, tmavý motiv", "ar-EG": "لون الأسطح، المظهر الداكن", "zh-CN": "卡片底色（深色主题）", "zh-TW": "卡片底色（深色主題）" },
  "Heading face": { "de-DE": "Schrift der Überschriften", "fr-FR": "Police des titres", "da-DK": "Skrift til overskrifter", "cs-CZ": "Písmo nadpisů", "ar-EG": "خط العناوين", "zh-CN": "标题字体", "zh-TW": "標題字型" },
  "Text face": { "de-DE": "Schrift des Texts", "fr-FR": "Police du texte", "da-DK": "Skrift til tekst", "cs-CZ": "Písmo textu", "ar-EG": "خط النص", "zh-CN": "正文字体", "zh-TW": "內文字型" },
  "Corners": { "de-DE": "Ecken", "fr-FR": "Coins", "da-DK": "Hjørner", "cs-CZ": "Rohy", "ar-EG": "الزوايا", "zh-CN": "圆角", "zh-TW": "圓角" },
  "Square": { "de-DE": "Eckig", "fr-FR": "Carrés", "da-DK": "Firkantede", "cs-CZ": "Hranaté", "ar-EG": "حادة", "zh-CN": "直角", "zh-TW": "直角" },
  "Slightly rounded": { "de-DE": "Leicht gerundet", "fr-FR": "Légèrement arrondis", "da-DK": "Let afrundede", "cs-CZ": "Mírně zaoblené", "ar-EG": "مستديرة قليلًا", "zh-CN": "小圆角", "zh-TW": "小圓角" },
  "Round": { "de-DE": "Rund", "fr-FR": "Ronds", "da-DK": "Runde", "cs-CZ": "Kulaté", "ar-EG": "مستديرة", "zh-CN": "大圆角", "zh-TW": "大圓角" },
  "The device's own": { "de-DE": "Die des Geräts", "fr-FR": "Celle de l’appareil", "da-DK": "Enhedens egen", "cs-CZ": "Písmo zařízení", "ar-EG": "خط الجهاز", "zh-CN": "设备自带字体", "zh-TW": "裝置內建字體" },
  "Serif": { "de-DE": "Serifenschrift", "fr-FR": "À empattements", "da-DK": "Med seriffer", "cs-CZ": "Patkové", "ar-EG": "خط بزوائد", "zh-CN": "衬线体", "zh-TW": "襯線體" },
  "Rounded": { "de-DE": "Abgerundet", "fr-FR": "Arrondie", "da-DK": "Afrundet", "cs-CZ": "Zaoblené", "ar-EG": "مستدير", "zh-CN": "圆体", "zh-TW": "圓體" },
  "Home page sections": { "de-DE": "Abschnitte der Startseite", "fr-FR": "Sections de la page d’accueil", "da-DK": "Forsidens afsnit", "cs-CZ": "Oddíly úvodní stránky", "ar-EG": "أقسام الصفحة الرئيسية", "zh-CN": "首页板块", "zh-TW": "首頁區塊" },
  "Announcement link label": { "de-DE": "Text des Links in der Ankündigung", "fr-FR": "Texte du lien de l’annonce", "da-DK": "Tekst på linket i meddelelsen", "cs-CZ": "Text odkazu v oznámení", "ar-EG": "نص رابط الإعلان", "zh-CN": "公告链接文字", "zh-TW": "公告連結文字" },
  "Footer contact lines": { "de-DE": "Kontaktzeilen in der Fußzeile", "fr-FR": "Lignes de contact du pied de page", "da-DK": "Kontaktlinjer i sidefoden", "cs-CZ": "Kontaktní řádky v zápatí", "ar-EG": "أسطر التواصل في التذييل", "zh-CN": "页脚联系信息", "zh-TW": "頁尾聯絡資訊" },
  "Footer links": { "de-DE": "Links in der Fußzeile", "fr-FR": "Liens du pied de page", "da-DK": "Links i sidefoden", "cs-CZ": "Odkazy v zápatí", "ar-EG": "روابط التذييل", "zh-CN": "页脚链接", "zh-TW": "頁尾連結" },
  "Hero picture": { "de-DE": "Titelbild", "fr-FR": "Image principale", "da-DK": "Forsidebillede", "cs-CZ": "Hlavní obrázek", "ar-EG": "الصورة الرئيسية", "zh-CN": "首屏图片", "zh-TW": "首屏圖片" },
  "Hero picture, described": { "de-DE": "Titelbild, beschrieben", "fr-FR": "Image principale, décrite", "da-DK": "Forsidebillede, beskrevet", "cs-CZ": "Hlavní obrázek, popis", "ar-EG": "وصف الصورة الرئيسية", "zh-CN": "首屏图片说明", "zh-TW": "首屏圖片說明" },
  "Story picture": { "de-DE": "Bild zur Geschichte", "fr-FR": "Image de l’histoire", "da-DK": "Billede til historien", "cs-CZ": "Obrázek k příběhu", "ar-EG": "صورة القصة", "zh-CN": "品牌故事图片", "zh-TW": "品牌故事圖片" },
  "Story picture, described": { "de-DE": "Bild zur Geschichte, beschrieben", "fr-FR": "Image de l’histoire, décrite", "da-DK": "Billede til historien, beskrevet", "cs-CZ": "Obrázek k příběhu, popis", "ar-EG": "وصف صورة القصة", "zh-CN": "品牌故事图片说明", "zh-TW": "品牌故事圖片說明" },
  "Manrope": same("Manrope"),
  "Nunito": same("Nunito"),
  "Pacifico": same("Pacifico"),
  "Fraunces": same("Fraunces"),
  "Libre Franklin": same("Libre Franklin"),
  "Bricolage Grotesque": same("Bricolage Grotesque"),
  "DM Sans": same("DM Sans"),
  "Archivo": same("Archivo"),
  "Barlow": same("Barlow"),
};
