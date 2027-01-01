/**
 * The add-ons this shop works better with. It needs none: browsing, ordering,
 * paying, packing and shipping all work on Adminium alone.
 *
 * Five are needed by a feature and offered ticked: Inventory counts each
 * variant's stock (`stock`); Offers & gift cards takes codes and gift cards
 * and sells e-gift cards (`codes`, `gift-cards`) and keeps the customers'
 * points (`points`); Invoices & Receipts draws
 * the receipt and the packing slip (`receipts`, `packing-slips`); Forms &
 * surveys keeps the customers' reviews (`reviews`). A newsletter yes is
 * confirmed by Adminium's own mail where the shop is in the EU or the EEA,
 * with or without Forms (`people.ts`). Without one, its feature is off and the rest
 * of the shop works as before. Shipping labels buys real labels on the shop's
 * own Shippo account (`shipping-labels`). DHL stays a demo of the dispatch flow
 * (`labels`). Without either, staff type the carrier and tracking number.
 * Deliveries puts orders on the shop's own vans (`own-van`, `van.ts`).
 *
 * Every range names this round's add-ons release: Inventory's words for a
 * hold, Offers' cards sold online and their recall, Invoices' packing slip and
 * the receipt's delivery and payment rows, Forms' reviews, and DHL and
 * Barcode labels attached to this shop's 0.2 line.
 */
import { l } from "./labels.ts";
import { VAN_FEATURE_ENTRY, VAN_SUGGESTION } from "./van.ts";

export const ADD_ONS_RANGE = "^1.0.33";
/**
 * Inventory from the release whose movements name the order they were for. An older one refuses a posting that says so
 * (`paper`), and the order with it: the update names it, and Inventory goes first.
 */
export const INVENTORY_RANGE = "^1.0.65";
/** Forms 1.0.34 hides a review its author asked to take down (`author-asked`). */
export const FORMS_RANGE = "^1.0.34";

/**
 * Offers & gift cards from the release that keeps points. The rate of the day an order was made, and what of a refund is
 * for goods, it takes from 1.0.62: beside an older one the shop works as it did (`points_rated`), and can be updated first.
 */
export const OFFERS_RANGE = "^1.0.58";

export const ADD_ONS = {
  suggests: [
    { key: "inventory", range: INVENTORY_RANGE, checked: true, reason: l("Count each size and colour, hold what is ordered, and show shoppers \"Only 3 left\".") },
    { key: "offers", range: OFFERS_RANGE, checked: true, reason: l("Take discount codes and gift cards at checkout, sell e-gift cards, and let customers collect points.") },
    { key: "invoices", range: ADD_ONS_RANGE, checked: true, reason: l("Give customers a receipt, and print packing slips for a day's orders.") },
    { key: "forms", range: FORMS_RANGE, checked: true, reason: l("Take reviews from customers who bought.") },
    { key: "shipping-dhl", range: ADD_ONS_RANGE, reason: l("Try DHL's dispatch flow on the desk (a demo carrier this release).") },
    { key: "shipping-shippo", range: "^1.0.36", reason: l("Buy shipping labels on your own Shippo account.") },
    { key: "barcode-labels", range: ADD_ONS_RANGE, reason: l("Print SKU labels for the stockroom.") },
    { key: "live-chat", range: ADD_ONS_RANGE, reason: l("Answer shoppers in a chat window on the shop.") },
    VAN_SUGGESTION,
  ],
  features: [
    { id: "stock", label: l("Stock per size and colour"), requires: ["inventory"] },
    { id: "codes", label: l("Discount codes and offers"), requires: ["offers"] },
    { id: "gift-cards", label: l("Gift cards"), requires: ["offers"] },
    // The points an order brings, kept by Offers & gift cards for every app on the server.
    { id: "points", label: l("Points"), requires: ["offers"] },
    { id: "receipts", label: l("Receipts"), requires: ["invoices"] },
    { id: "packing-slips", label: l("Packing slips"), requires: ["invoices"] },
    { id: "reviews", label: l("Customer reviews"), requires: ["forms"] },
    { id: "labels", label: l("DHL dispatch (demo carrier)"), requires: ["shipping-dhl"] },
    { id: "shipping-labels", label: l("Shipping labels"), requires: ["shipping-shippo"] },
    { id: "sku-labels", label: l("SKU labels"), requires: ["barcode-labels"] },
    VAN_FEATURE_ENTRY,
  ],
};
