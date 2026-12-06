/**
 * The words both sides share: the app's own name (never the demo shop's: a
 * shop's name is its owner's, from its settings), and the two sides' names
 * as Adminium lists them.
 *
 * English is the source of truth; the seven translations must carry every one
 * of its keys or `messages/index.ts` fails to compile. Catalogue values (a
 * product's name, a colour) are the shop's own and are never translated here.
 */

export const chrome = {
  "en-US": {
    "app.name": "Online Shop",
    "nav.shop": "Shop",
    "nav.desk": "Shop desk",
  },
  "de-DE": {
    "app.name": "Onlineshop",
    "nav.shop": "Shop",
    "nav.desk": "Shop-Pult",
  },
  "fr-FR": {
    "app.name": "Boutique en ligne",
    "nav.shop": "Boutique",
    "nav.desk": "Comptoir de la boutique",
  },
  "da-DK": {
    "app.name": "Webshop",
    "nav.shop": "Butik",
    "nav.desk": "Butikkens skrivebord",
  },
  "cs-CZ": {
    "app.name": "E-shop",
    "nav.shop": "Obchod",
    "nav.desk": "Pult obchodu",
  },
  "ar-EG": {
    "app.name": "المتجر الإلكتروني",
    "nav.shop": "المتجر",
    "nav.desk": "مكتب المتجر",
  },
  "zh-CN": {
    "app.name": "网店",
    "nav.shop": "商店",
    "nav.desk": "店铺后台",
  },
  "zh-TW": {
    "app.name": "網店",
    "nav.shop": "商店",
    "nav.desk": "店鋪後台",
  },
};
