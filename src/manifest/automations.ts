/**
 * The shop's rules: what Adminium does on its own when something happens.
 *
 *   - A gift-cards-only order, once paid, is sent: Offers & gift cards loads
 *     and mails its cards when the payment lands, and there is nothing to pack.
 *   - An order with nothing left to pay (a gift card, points, a voucher or a
 *     code took care of all of it) is paid the moment it is written, however
 *     it was to be paid. Every five minutes Adminium looks again, so one that
 *     still waits — written before this rule, or its page closed on the way —
 *     is paid then.
 *   - An order that goes with the shop's own van is shipped by itself: when
 *     Deliveries says the driver has set off for its door, or, where nobody
 *     pressed that, when it was handed over or could not be. The move wants a
 *     carrier, so the service's own name is written as one.
 *   - "Tell me when it's back": every 15 minutes Adminium visits the waiting
 *     requests, asks Inventory whether the variant is in (at least one whole
 *     unit), and stamps the request: the stamp is what sends its e-mail (the
 *     outbox's `back-in-stock` kind, once for the request, in the language it
 *     was asked in), and the next visit passes it by. Inventory off, not
 *     answering, or the variant counted by nothing: the answer is no, and
 *     nobody is mailed.
 */
import { l } from "./labels.ts";
import { STAGE } from "./van.ts";

const node = (id: string, kind: string, title: string, more: Record<string, unknown> = {}) => ({ id, kind, title: l(title), ...more });

/** Every five minutes: the orders in a waiting state with nothing left to pay. (Read from the figures themselves, so an order from before counts.) */
const stillWaiting = (state: "paying" | "awaiting_transfer", key: string, name: string) => ({
  key,
  name: l(name),
  description: l("Every 5 minutes, an order that waits for money with nothing left to pay is moved to Paid."),
  enabled: true,
  trigger: {
    kind: "schedule",
    schedule: { kind: "interval", everyMinutes: "5" },
    forEach: {
      table: "orders",
      where: [
        // By its first word, which every database finds alike; the step below asks for the whole state.
        { left: { field: "status" }, op: "contains", right: state.split("_")[0]! },
        // Less than half a cent: nothing. An order staff are still writing has no pieces yet, and nothing to pay either.
        { left: { field: "due" }, op: "lt", right: 0.005 },
        { left: { field: "pieces" }, op: "gt", right: 0 },
      ],
      once: false,
    },
  },
  graph: {
    version: 1,
    nodes: [
      node("t", "trigger", "Each waiting order with nothing left to pay"),
      node("still", "condition", "It still waits", { condition: { left: { field: "status" }, op: "is", right: state } }),
      node("paid", "action", "Mark it paid", { action: { kind: "record.update", values: { status: "paid" } } }),
    ],
  },
});

export const AUTOMATIONS = [
  {
    key: "nothing-left-to-pay",
    name: l("Nothing is left to pay on a new order: it is paid"),
    description: l("Moves a new order to Paid at once when a gift card, points, a voucher or a code took care of all of it."),
    enabled: true,
    trigger: {
      kind: "record",
      event: "created",
      table: "orders",
      when: [
        { left: { field: "covered" }, op: "is", right: 1 },
        // A sale at the counter is moved by the desk that takes it, in the same press.
        { left: { field: "counter" }, op: "is", right: "false" },
      ],
    },
    graph: {
      version: 1,
      nodes: [
        node("t", "trigger", "A new order with nothing left to pay"),
        node("still", "condition", "It still waits", { condition: { left: { field: "covered" }, op: "is", right: 1 } }),
        node("paid", "action", "Mark it paid", { action: { kind: "record.update", values: { status: "paid" } } }),
      ],
    },
  },
  stillWaiting("paying", "nothing-left-online", "An order to pay online waits with nothing left to pay: it is paid"),
  stillWaiting("awaiting_transfer", "nothing-left-transfer", "An order to pay by bank transfer waits with nothing left to pay: it is paid"),
  {
    key: "gift-order-sent",
    name: l("A gift-cards-only order is paid: it is sent"),
    description: l("Moves a paid order that sells only gift cards to Sent: Offers & gift cards mails each card when the payment lands."),
    enabled: true,
    trigger: {
      kind: "record",
      event: "updated",
      table: "orders",
      changedColumn: "status",
      when: [
        { left: { field: "status" }, op: "is", right: "paid" },
        { left: { field: "kind" }, op: "is", right: "gift" },
      ],
    },
    graph: {
      version: 1,
      nodes: [
        node("t", "trigger", "A gift-cards-only order is paid"),
        node("sent", "action", "Mark it sent", { action: { kind: "record.update", values: { status: "sent" } } }),
      ],
    },
  },
  {
    key: "van-order-shipped",
    name: l("Our own van set off with an order: it is shipped"),
    description: l("Moves a packed order to Shipped when Deliveries says the driver has set off for it, handed it over or could not. A failed delivery changes nothing else: staff decide."),
    enabled: true,
    trigger: {
      kind: "record",
      event: "updated",
      table: "orders",
      changedColumn: "delivery_stage",
      when: [
        { left: { field: "delivery_stage" }, op: "gt", right: STAGE.onVan },
        { left: { field: "status" }, op: "is", right: "packed" },
      ],
    },
    graph: {
      version: 1,
      nodes: [
        node("t", "trigger", "The van set off with a packed order"),
        node("shipped", "action", "Mark it shipped", { action: { kind: "record.update", values: { carrier: "{{record.service_label}}", status: "shipped" } } }),
      ],
    },
  },
  {
    key: "back-in-stock",
    name: l("A variant is back in stock: the customers who asked are told"),
    description: l("Every 15 minutes, each waiting back-in-stock request whose variant Inventory says is in is stamped and its customer e-mailed once."),
    enabled: true,
    trigger: {
      kind: "schedule",
      schedule: { kind: "interval", everyMinutes: "15" },
      forEach: { table: "restock_requests", where: [{ left: { field: "notified_at" }, op: "is_empty" }], once: false },
    },
    graph: {
      version: 1,
      nodes: [
        node("t", "trigger", "Each waiting back-in-stock request"),
        node("in", "condition", "Inventory says the variant is in", { condition: { left: { words: "inventory:stock", of: "variant_id" }, op: "is", right: "in" } }),
        node("stamp", "action", "Stamp it told", { action: { kind: "record.update", values: { notified_at: { now: true } } } }),
      ],
    },
  },
];
