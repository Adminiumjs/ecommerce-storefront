/**
 * `manifest.json`, assembled from the modules beside this file.
 *
 * The manifest is what Adminium installs: the tables and their rules, the
 * pages, the roles, the shop's doors, the e-mails, the add-ons. It is written
 * from typed modules rather than by hand because it is long and says many
 * things more than once; the modules say each thing once. The file itself is
 * still the product's input, checked in, and `manifest-drift.test.ts` fails
 * when it and the modules disagree (`npm run manifest` writes it again).
 */
import { euLegalSwitch } from "@adminiumjs/legal-kit";

import { ADD_ONS } from "./add-ons.ts";
import { AUTOMATIONS } from "./automations.ts";
import { DOCUMENTS } from "./documents.ts";
import { emailTemplates } from "./emails.ts";
import { OUTBOX } from "./outbox.ts";
import { NAV_GROUPS, pages } from "./pages.ts";
import { PAYMENTS } from "./payments.ts";
import { PEOPLE } from "./people.ts";
import { PUBLIC_ACCESS, PUBLIC_KEYS } from "./public.ts";
import { ROLES } from "./roles.ts";
import { SETTINGS } from "./settings.ts";
import { TABLES } from "./tables.ts";
import { withVanPostings } from "./van.ts";
import { POINTS_TO_CHECK } from "../legal/points-to-check.ts";

export const VERSION = "0.2.48";

/**
 * The Adminium release that first reads everything below: shoppers' filters,
 * search, sort and count on the catalogue and filters through a product's
 * variants; a review taken from a shipped order line and kept by Forms &
 * surveys; a rule's condition that asks Inventory's stock words; and the
 * Payment panel that answers no money to a role whose limits hide it. 0.3.70
 * lets a review word say who proved who they are (an order's own link reviews
 * only an order placed signed in), counts only proved orders toward a first
 * order, lets a returned piece name the variant Adminium copied onto it
 * through the order's own link, filters a catalogue through variants that
 * also answer stock words, and bundles the 1.0.33 add-ons. 0.3.83 reaches a
 * person's copy through its row's parents (the buyer's words on the lines of
 * their orders and returns, erased with them) and holds a newsletter yes for
 * the click in a confirm mail where the shop is in the EU or the EEA. It also
 * reads `publicAccess[].everySurface`: the settings (the legal texts) and
 * "Cancel a contract" stay open on every customer surface. 0.3.85 judges a
 * new order that leaves `pickup` out by the column's database default (a
 * parcel), so an order made by CSV import or through the API needs no
 * `pickup` to name a parcel offer. 0.3.86 keeps the shop's legal texts per install
 * (`legal`, Studio › Legal texts), stamps the version a new order was placed
 * under (`legalVersion`), prints it in the order e-mails (`{{order.legal.*}}`),
 * holds a receipt past its daily cap (`dailyCap`) and keeps the legal lines in an
 * edited e-mail (`mustCarry`). 0.3.93 reads skin contract 1.5 (skin kit 1.2:
 * page titles as headings, the contract button's pinned corner) and says when
 * the server's admin chose a skin package for every shop (`"set": "server"`).
 * 0.3.96's skin kit (kit 1.3) reads skin contract 1.6, and on a server with
 * sites serves the owner's Landing pages in the site page format to a shop
 * that asks for it (`?pages=2`); an older one refuses a kit 1.3 contract.
 * 0.3.98 counts what shoppers look at, for the owner's Visitors tab: a look
 * at one product (`publicAccess[].counted`; an older one refuses the word),
 * the shop's own screens by their route names (`pageSeen`), and the visit
 * banner the skin kit draws from the server's own words. 0.3.99 reads the
 * words people changed in Adminium for this app over its own (the config's
 * `translations: { v, base }` and `_words/<part>/<tag>.json`), offers the
 * server's own languages on both sides (the config's `languages`), and serves
 * the legal kit's words written there in a language the kit does not ship
 * (`_words/legal`, read through the kit's `kitSetIn`). 0.4.15 lets an add-on
 * answer the row that asked it (`hears` on a posting): how an order learns
 * from Deliveries that the shop's own van brought it. 0.4.17 takes a ninth
 * suggested add-on, and saves a corrected address while Deliveries is switched
 * off, wherever Deliveries has no stop of the order. 0.4.29 lets an app say in
 * which states of an order its customer may open the receipt (`documents[].when`),
 * and asks for a choice where a role may not give a column's default.
 */
export const MIN_ADMINIUM = "0.4.29";

/**
 * The shop's legal texts, kept by Adminium for each install from 0.3.86 (Studio › Legal texts), numbered as
 * versions; the shop reads the newest from the public API and falls back to its own settings texts while Adminium
 * has none published. The terms and the withdrawal information are needed while the shop sells to consumers in the
 * EU; the business named on them is the owner's in Studio, else the shop's own settings, read live. The four texts
 * the shop kept in its settings before become the install's version 1 at the update, once.
 */
export const LEGAL = {
  kinds: ["legal_notice", "privacy", "terms", "withdrawal_info"],
  whenEu: ["terms", "withdrawal_info"],
  // `eu_on` itself (legal-kit's `euLegalSwitch`): from 0.3.87 Adminium reads its empty as "off".
  eu: euLegalSwitch(),
  identity: { table: "settings", name: "shop_name", address: ["address_line1", "address_line2", "town_line"], email: "email", phone: "phone" },
  import: { settings: { table: "settings", columns: { legal_notice: "legal_notice", privacy: "privacy", terms: "terms", withdrawal_info: "withdrawal_info" } } },
};

/** The skin contract the customer build speaks: the `contract` of `public/skin-contract.json`, held by its test. */
export const SKIN_CONTRACT = "1.8";

const ENV = {
  VITE_ADMINIUM_API_BASE_URL: { required: false, example: "https://admin.example.com" },
  VITE_ADMINIUM_PUBLISHABLE_KEY: { required: false, example: "adm_pub_..." },
};

/** The desk opens on one address; its screens are its own routes. */
export const STAFF_ROUTES = { desk: "/", orders: "/orders", packing: "/packing", returns: "/returns", reviews: "/reviews" };

/** The shop's side. An order's own link lands on `/o`, its code in the fragment. */
export const CUSTOMER_ROUTES = {
  home: "/",
  shop: "/shop",
  search: "/search",
  product: "/p",
  basket: "/basket",
  checkout: "/checkout",
  order: "/o",
  returns: "/o/return",
  find: "/find",
  signIn: "/sign-in",
  account: "/account",
  giftCards: "/gift-cards",
  // A gift card's balance: the key Offers & gift cards' own e-mail looks for.
  giftCard: "/gift-cards",
  shipping: "/help/shipping",
  sizes: "/help/sizes",
  contact: "/help/contact",
  about: "/about",
  privacy: "/privacy",
  terms: "/terms",
  // OS-L: the legal notice, the withdrawal information, and "Cancel a contract".
  legalNotice: "/legal-notice",
  withdrawal: "/withdrawal",
  withdraw: "/withdraw",
  // The screens the shop counts for the owner's Visitors tab by these names (Adminium 0.3.98), beside those above: the
  // thanks after a newsletter sign-up, and one of the owner's pages (`/pages/<address>`).
  newsThanks: "/news/thanks",
  page: "/pages",
  // Plan 91: every published review, and the page a review mail's link opens (`/review#<token>`, the outbox's
  // `reviewLinks.page`).
  reviews: "/reviews",
  review: "/review",
};

export function buildManifest(): Record<string, unknown> {
  return {
    kind: "app",
    manifestVersion: 1,
    key: "ecommerce-shop",
    name: "Online Shop",
    version: VERSION,
    publisher: { id: "adminium", name: "Adminium", url: "https://adminium.dev" },
    license: "MIT",
    description: {
      key: "mft.ecommerce.desc",
      fallback:
        "An online shop, front and back. Shoppers browse by size and colour, see what is in stock, pay on a secure page and follow their order; the desk packs, ships and takes returns — every price, tax, number and stock figure decided by your own database.",
    },
    categories: ["commerce"],
    compatibility: {
      minAdminiumVersion: MIN_ADMINIUM,
      engines: ["sqlite", "postgres", "mysql"],
    },
    capabilities: ["email-delivery", "file-storage"],
    frontends: [
      { side: "staff", kind: "spa", entry: "index.html", env: ENV, placement: "external", routes: STAFF_ROUTES, instances: true },
      // The skin contract its customer build speaks (`public/skin-contract.json`, plan 83 OS-C1).
      { side: "customer", kind: "spa", entry: "index.html", env: ENV, routes: CUSTOMER_ROUTES, instances: true, skin: { contract: SKIN_CONTRACT } },
    ],
    settings: SETTINGS,
    addOns: ADD_ONS,
    // Where an order keeps what a carrier needs. No phone or e-mail: a domestic label does not need them.
    shipping: {
      orders: [
        {
          table: "orders",
          reference: "number",
          address: { name: "ship_name", lines: ["address_line1", "address_line2"], city: "city", region: "state_code", postcode: "zip", country: "ship_country" },
          tracking: "label_tracking",
          carrier: "label_carrier",
          returns: { table: "returns", order: "order_id", status: "status", approved: ["approved"] },
        },
      ],
    },
    navGroups: NAV_GROUPS,
    requiredSchema: { prefixed: true, tables: withVanPostings(TABLES) },
    pages: pages(),
    roles: ROLES,
    publicKeys: PUBLIC_KEYS,
    publicAccess: PUBLIC_ACCESS,
    people: PEOPLE,
    payments: PAYMENTS,
    legal: LEGAL,
    points: POINTS_TO_CHECK,
    automations: AUTOMATIONS,
    documents: DOCUMENTS,
    outbox: OUTBOX,
    emailTemplates: emailTemplates(),
    // Northline's Tuesday: the shop's own rows; the stock items, links and opening stock Inventory adds; the codes Offers keeps.
    sampleData: { file: "seeds/ecommerce-shop.sample.json", addOns: { inventory: { file: "seeds/ecommerce-shop.inventory.sample.json" }, offers: { file: "seeds/ecommerce-shop.offers.sample.json" } } },
  };
}

/** The file's text: two-space JSON and a final newline. */
export function manifestText(): string {
  return `${JSON.stringify(buildManifest(), null, 2)}\n`;
}
