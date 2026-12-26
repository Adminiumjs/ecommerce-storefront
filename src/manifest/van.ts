/**
 * The shop's own van: what the shop hands to Deliveries (the add-on that puts
 * orders on a round, gives the driver a phone and the customer a page) and
 * what it hears back.
 *
 * Three postings, and two on the order itself: an answer goes only to the
 * posting that made the stop, so `van` is posted once and hears, and
 * `van-address` is posted again whenever the address changes and hears
 * nothing. Their names sort in the order they are to run: the stop, its
 * address, its lines.
 */
import { l } from "./labels.ts";

export const DELIVERIES = "deliveries";
export const DELIVERIES_RANGE = "^1.0.58";
export const VAN_FEATURE = "own-van";

export const VAN_SUGGESTION = { key: DELIVERIES, range: DELIVERIES_RANGE, reason: l("Drive orders to customers yourself: rounds for the office, a phone for the driver, a page for the customer.") };
export const VAN_FEATURE_ENTRY = { id: VAN_FEATURE, label: l("Our own van"), requires: [DELIVERIES] };

/** An order's columns only Deliveries' answers fill, by what each hears. Nobody types one. */
export const HEARS = {
  delivery_state: "state",
  delivery_stage: "stage",
  delivered_at: "ended_at",
  delivery_note: "outcome",
  window_from: "window_from",
  window_to: "window_to",
  delivery_day: "run_day",
  again_on: "again_on",
} as const;
export const VAN_RECEIPT = "van_receipt";
export const HEARD = [...Object.keys(HEARS), VAN_RECEIPT];

/** Where a stop is, as Deliveries says it. */
export const DELIVERY_STATES: Record<string, string> = {
  waiting: "Not on a round yet",
  planned: "On a round",
  on_way: "On its way",
  in_doubt: "Being checked",
  delivered: "Delivered",
  failed: "Not delivered",
  withdrawn: "Taken back",
  cancelled: "Cancelled",
};
/** How far a stop is, the one figure to show: a stop taken back while the van is out keeps its state, and says 0 here. */
export const STAGE = { stopped: 0, waiting: 1, onVan: 2, onWay: 3, delivered: 4, failed: 5 } as const;

/** The parts of an order's address that may be corrected on the way, each followed by the stop. */
export const VAN_ADDRESS = ["ship_name", "address_line1", "address_line2", "zip", "city", "phone"];

const into = (action: string) => ({ addOn: DELIVERIES, ledger: "stops", action });
/** A stop is made when the order is packed (or shipped by hand, had it not been), and given back when it is unpacked or cancelled. */
const handedOver = { post: { on: { to: ["packed", "shipped"] } }, reverse: { on: { to: ["paid", "cancelled"], from: ["packed"] } } };
const vanOnly = { only: { column: "by_van", eq: true } };

/** What an order posts. */
export const VAN_ON_ORDERS = [
  { id: "van", needs: VAN_FEATURE, into: into("stop"), ...vanOnly, ...handedOver, map: { reference: "number", language: "language" }, receipt: VAN_RECEIPT, hears: HEARS },
  {
    id: "van-address",
    needs: VAN_FEATURE,
    into: into("address"),
    ...vanOnly,
    ...handedOver,
    onChange: "repost",
    map: { name: "ship_name", line1: "address_line1", line2: "address_line2", postcode: "zip", town: "city", country: "ship_country", phone: "phone", email: "email", wanted_day: "van_day" },
  },
];
/**
 * What an order's line posts: what to hand over. It has no condition of its own: a line of an order that has no stop
 * writes nothing. The buyer's words on a piece may be a child's name, so they are not told.
 */
export const VAN_ON_LINES = [{ id: "van-line", needs: VAN_FEATURE, via: "order_id", into: into("line"), ...handedOver, map: { name: "product_name", quantity: "qty", note: "variant_label" } }];

type Doc = Record<string, unknown>;
/** The tables with the van's postings on the order and its lines. */
export function withVanPostings<T extends { ref: string; postings?: Doc[] }>(tables: readonly T[]): T[] {
  const more: Record<string, Doc[]> = { orders: VAN_ON_ORDERS, order_lines: VAN_ON_LINES };
  return tables.map((table) => (more[table.ref] === undefined ? table : { ...table, postings: [...(table.postings ?? []), ...more[table.ref]!] }));
}
