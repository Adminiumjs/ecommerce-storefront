/**
 * The desk's door into the demo's Adminium: every row the screens read, and
 * each write made the way the real server makes it — an order or a return
 * moved only from the state the screen saw and only along its table's
 * states, stock taken on Packed and put back on a received return, an
 * online payment given back by itself on the shop's cancel, a refund that
 * counts against what its payment still keeps, a review published or hidden
 * with its reason.
 *
 * Signed in as Robin Ash, who owns the shop, so every screen is open.
 *
 * DEMO BUILD ONLY — nothing in a real build imports it.
 */
import type { AddOnRegistry } from "../add-ons/host.ts";
import type { RvHold, RvReason } from "../reviews-module/index.ts";
import type { DeskData, DeskDoor, DeskFacts, Drawn, PaymentPanel, Person, SkinPackage, StaffLandingPages, StaffPayments, Table } from "../desk/door.ts";
import { ApiError, type Id, type Row } from "../desk/wire.ts";
import { LOOK_COLUMNS } from "../shop/theme.ts";
import { DRAFT_ADDRESS, pagesAsked, STORY_ADDRESS } from "./pages.ts";
import { cents, money, n, same } from "./rules.ts";
import { STOCK, realTable } from "./sample.ts";
import { DemoRefusal, type By, type DemoWorld } from "./world.ts";

const copy = <T>(value: T): T => structuredClone(value);
const byNumber = (column: string) => (a: Row, b: Row) => n(a[column]) - n(b[column]) || Number(a.id) - Number(b.id);

/** The person the desk is signed in as: the sample's owner. */
export const DEMO_PERSON: Person = { name: "Robin Ash", roles: ["owner"], can: () => true };
const BY: By = { origin: "staff", name: DEMO_PERSON.name };

/** A refusal of the world's, as the desk's screens read one. */
function asApi(error: unknown): unknown {
  return error instanceof DemoRefusal ? new ApiError(error.status, error.code, error.message, error.params) : error;
}

async function run<T>(work: () => T): Promise<T> {
  await Promise.resolve();
  try {
    return work();
  } catch (error) {
    throw asApi(error);
  }
}

const strip = ({ _label, ...row }: Row): Row => copy(row) as Row;

/**
 * Why the demo's reviews wait, as Adminium's filter would note it: its copy check alone (the same words as another
 * person's review, five words or more). The demo shop checks each review first, as an updated shop does, so a note
 * is advice and holds nothing.
 */
export function demoHolds(reviews: readonly Row[]): Record<string, RvHold> {
  const words = (row: Row): string => String(row["body"] ?? "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const out: Record<string, RvHold> = {};
  for (const review of reviews) {
    const body = words(review);
    if (body.split(" ").length < 5) continue;
    const copied = reviews.some((other) => other.id !== review.id && String(other["shown_name"] ?? "") !== String(review["shown_name"] ?? "") && words(other) === body);
    if (copied) out[String(review.id)] = { id: String(review.id), reasons: ["copied"], private: null, mode: "check", held: false };
  }
  return out;
}

export class DemoDesk implements DeskDoor {
  private readonly world: DemoWorld;

  constructor(world: DemoWorld) {
    this.world = world;
  }

  who(): Person {
    return DEMO_PERSON;
  }

  facts(): DeskFacts {
    const w = this.world;
    return {
      zone: w.zone,
      currency: w.currency,
      addOns: [...w.addOns],
      // DHL's demo carrier: it books nothing, and its booking is marked as the demo's (C4); the pickup is the sample's.
      addOnSettings: w.addOns.has("shipping-dhl") ? { "shipping-dhl": { demo_transport: true, collection_cutoff: "15:00" } } : {},
      appSettings: { cutoff: "14:00", ship_days: "mon,tue,wed,thu,fri" },
      connectionId: null,
    };
  }

  now(): number {
    return this.world.now;
  }

  /** The demo takes payments online and no money moves; Robin may give money back, which the demo does at once. */
  payments(): StaffPayments {
    return { on: true, online: true, test: false, refund: true };
  }

  /** DHL's client half compiled into the demo, answering from its demo carrier: no real booking is made. */
  async addOnRegistry(): Promise<AddOnRegistry> {
    return (await import("../add-ons/registry.ts")).DESK_REGISTRY;
  }

  load(): Promise<DeskData> {
    return run((): DeskData => {
      const w = this.world;
      const all = (table: string) => w.all(table).map(strip);
      const variants = realTable("variants");
      return {
        // Every column of the row, as Adminium's data API reads it: one the demo never set reads as empty.
        settings: { ...Object.fromEntries(LOOK_COLUMNS.map((column) => [column, null])), ...strip(w.settings()) },
        categories: all("categories").sort(byNumber("position")),
        sizeGuides: all("size_guides"),
        products: all("products").sort(byNumber("position")),
        optionValues: all("option_values").sort((a, b) => n(a["product_id"]) - n(b["product_id"]) || n(a["position"]) - n(b["position"])),
        pictures: all("product_pictures"),
        variants: all("variants").sort((a, b) => n(a["product_id"]) - n(b["product_id"]) || Number(a.id) - Number(b.id)),
        zones: all("zones"),
        regions: all("regions"),
        services: all("shipping_services").sort(byNumber("position")),
        offers: all("shipping_offers"),
        closures: all("closures"),
        customers: all("customers"),
        orders: all("orders").sort((a, b) => Number(b.id) - Number(a.id)),
        lines: all("order_lines").sort((a, b) => n(a["order_id"]) - n(b["order_id"]) || Number(a.id) - Number(b.id)),
        giftLines: all("gift_lines"),
        codes: all("order_codes"),
        payments: all("payments"),
        refunds: all("payment_refunds"),
        returns: all("returns").sort((a, b) => Number(b.id) - Number(a.id)),
        returnLines: all("return_lines"),
        messages: all("messages"),
        withdrawals: this.who().can("withdrawals", "read") ? all("withdrawals").sort((a, b) => Number(b.id) - Number(a.id)) : [],
        stock: w.addOns.has("inventory")
          ? { items: all(`${STOCK}items`), links: all(`${STOCK}links`).filter((l) => l["source_table"] === variants), places: all(`${STOCK}places`), points: all(`${STOCK}stock_points`) }
          : null,
        reviews: w.addOns.has("forms") ? { reviews: all("forms.reviews").sort((a, b) => String(b["submitted_at"]).localeCompare(String(a["submitted_at"]))), totals: all("forms.review_totals"), holds: demoHolds(all("forms.reviews")) } : null,
      };
    });
  }

  // ── orders ────────────────────────────────────────────────────────────────

  moveOrder(order: Row, to: string, values: Record<string, unknown> = {}): Promise<Row> {
    return run(() => strip(this.world.moveOrder(order.id, String(order["status"]), to, values, BY)));
  }

  saveOrder(order: Row, values: Record<string, unknown>): Promise<Row> {
    return run(() => {
      const allowed = Object.fromEntries(Object.entries(values).filter(([k]) => ["staff_note", "carrier", "tracking", "link_stopped"].includes(k)));
      const row = this.world.update("orders", order.id, allowed);
      this.world.changed();
      return strip(row);
    });
  }

  panel(order: Row): Promise<PaymentPanel | null> {
    return run((): PaymentPanel => {
      const w = this.world;
      const held = w.get("orders", order.id) ?? order;
      const payments = w.all("payments").filter((p) => same(p["order_id"], held.id));
      return {
        currency: w.currency,
        total: String(held["total"]),
        due: String(held["due"]),
        paid: String(held["paid"]),
        mayRefund: true,
        mayRecord: held["status"] === "awaiting_transfer",
        waiting: held["status"] === "paying" && w.payStates.get(String(held.id)) === "confirming",
        payments: payments
          .filter((p) => p["method"] === "online")
          .map((p) => ({ amount: String(p["amount"]), method: "card", provider: (p["provider"] as string | null) ?? null, test: false, paidOn: String(p["paid_at"] ?? "").slice(0, 10), refundable: money(cents(p["kept"])), refundRefusal: null })),
      };
    });
  }

  recordTransfer(input: { order: Row; amount: string; paidOn: string; note: string | null; key: string }): Promise<Row> {
    return run(() => {
      const w = this.world;
      const again = w.all("payments").find((p) => p["client_key"] === input.key);
      if (again !== undefined) return strip(again);
      const row = w.insert("payments", { order_id: input.order.id, method: "transfer", amount: money(cents(input.amount)), paid_at: new Date(Date.parse(`${input.paidOn}T19:00:00Z`)).toISOString(), note: input.note, made_by: DEMO_PERSON.name, client_key: input.key });
      w.changed();
      return strip(row);
    });
  }

  refund(input: { payment: Row; amount: string; reason: string; returnId?: Id | null; key: string }): Promise<Row> {
    return run(() => {
      const w = this.world;
      const again = w.all("payment_refunds").find((r) => r["client_key"] === input.key);
      if (again !== undefined) return strip(again);
      const payment = w.get("payments", input.payment.id);
      if (payment === undefined) throw new DemoRefusal(404, "NOT_FOUND", "No such payment.");
      if (cents(input.amount) > cents(payment["kept"])) throw new DemoRefusal(409, "BALANCE_EXCEEDED", "More than the payment keeps.", { reason: "BALANCE_EXCEEDED" });
      // Given back at once, the way it came: a bank transfer is sent by hand, so its row only records it.
      const row = w.insert("payment_refunds", {
        payment_id: payment.id,
        order_id: payment["order_id"],
        return_id: input.returnId ?? null,
        method: payment["method"],
        amount: money(cents(input.amount)),
        reason: input.reason.trim() === "" ? null : input.reason.trim(),
        client_key: input.key,
        made_at: w.nowIso(),
        made_by: DEMO_PERSON.name,
        automatic: false,
        refund_state: "done",
        provider_ref: payment["method"] === "online" ? w.code("re_demo_", 24) : null,
      });
      if (payment["method"] === "gift_card") {
        const card = w.get("offers.gift_cards", payment["card_id"]);
        if (card !== undefined) card["balance"] = money(cents(card["balance"]) + cents(input.amount));
      }
      w.changed();
      return strip(row);
    });
  }

  resend(message: Row): Promise<Row> {
    return run(() => {
      const w = this.world;
      const held = w.get("messages", message.id);
      if (held === undefined) throw new DemoRefusal(404, "NOT_FOUND", "No such e-mail.");
      // Sent again at once: the demo's outbox has nothing to wait for.
      Object.assign(held, { status: "sent", sent_at: w.nowIso() });
      w.changed();
      return strip(held);
    });
  }

  // ── returns ───────────────────────────────────────────────────────────────

  moveReturn(ret: Row, to: string, values: Record<string, unknown> = {}): Promise<Row> {
    return run(() => strip(this.world.moveReturn(ret.id, String(ret["status"]), to, values, BY)));
  }

  saveReturn(ret: Row, values: Record<string, unknown>): Promise<Row> {
    return run(() => {
      const row = this.world.update("returns", ret.id, Object.fromEntries(Object.entries(values).filter(([k]) => ["shipping_refund", "staff_note", "tracking"].includes(k))));
      this.world.changed();
      return strip(row);
    });
  }

  changeWords(order: Row, line: Row, values: { lettering: string; lettering_change_reason: string }): Promise<Row> {
    return run(() => {
      const row = this.world.update("order_lines", line.id, { lettering: values.lettering, lettering_change_reason: values.lettering_change_reason });
      const words = values.lettering === "" ? null : values.lettering;
      this.world.update("order_lines", line.id, { lettering_shown: words === null ? null : `\u2068“${words}”\u2069`, line_label: [row["variant_label"], words === null ? null : `\u2068“${words}”\u2069`].filter((x) => x !== null && x !== undefined && x !== "").join(" · ") || null });
      this.world.update("orders", order.id, { words_changed_at: this.world.nowIso() });
      this.world.changed();
      return strip(this.world.get("order_lines", line.id)!);
    });
  }

  saveReturnLine(line: Row, values: Record<string, unknown>): Promise<Row> {
    return run(() => {
      const row = this.world.update("return_lines", line.id, Object.fromEntries(Object.entries(values).filter(([k]) => ["restock", "void_at", "received"].includes(k))));
      this.world.changed();
      return strip(row);
    });
  }

  // ── the catalogue ─────────────────────────────────────────────────────────

  saveProduct(product: Row, values: Record<string, unknown>): Promise<Row> {
    return run(() => {
      const row = this.world.update("products", product.id, values);
      this.world.changed();
      return strip(row);
    });
  }

  createOption(values: Record<string, unknown>): Promise<Row> {
    return run(() => {
      const w = this.world;
      if (w.all("option_values").some((o) => same(o["product_id"], values["product_id"]) && o["kind"] === values["kind"] && o["code"] === values["code"])) throw new DemoRefusal(409, "UNIQUE_VIOLATION", "That one is there already.");
      const row = w.insert("option_values", values);
      w.changed();
      return strip(row);
    });
  }

  /** A new variant, and with Inventory on, a stock item of its own linked to it (the variants' `adopt` posting). */
  createVariant(values: Record<string, unknown>): Promise<Row> {
    return run(() => {
      const w = this.world;
      if (w.all("variants").some((v) => v["sku"] === values["sku"])) throw new DemoRefusal(409, "UNIQUE_VIOLATION", "That SKU is taken.");
      const row = w.insert("variants", { active: true, sold_out: false, price_delta: null, ...values });
      w.changed();
      if (w.addOns.has("inventory")) {
        const item = w.insert(`${STOCK}items`, { name: row["stock_name"], sku: row["sku"], active: true });
        w.insert(`${STOCK}links`, { source_table: realTable("variants"), source_row: row.id, kind: "item", item_id: item.id, qty: 1, per: "unit", action: "use" });
        w.changed();
      }
      return strip(row);
    });
  }

  saveVariant(variant: Row, values: Record<string, unknown>): Promise<Row> {
    return run(() => {
      const row = this.world.update("variants", variant.id, values);
      this.world.changed();
      return strip(row);
    });
  }

  /** A picture chosen in the demo: kept in the page, its address the column's value. */
  uploadProductPicture(file: File): Promise<{ ref: string; name: string }> {
    return run(() => ({ ref: URL.createObjectURL(file), name: file.name }));
  }

  createPicture(values: Record<string, unknown>): Promise<Row> {
    return run(() => {
      const row = this.world.insert("product_pictures", { colour_id: null, position: 0, ...values });
      this.world.changed();
      return strip(row);
    });
  }

  savePicture(picture: Row, values: Record<string, unknown>): Promise<Row> {
    return run(() => {
      const row = this.world.update("product_pictures", picture.id, values);
      this.world.changed();
      return strip(row);
    });
  }

  removePicture(picture: Row): Promise<void> {
    return run(() => {
      this.world.remove("product_pictures", picture.id);
      this.world.changed();
    });
  }

  /** The demo keeps a picture as the page's own address. */
  async pictureSrc(value: string): Promise<string | null> {
    return value.trim() === "" ? null : value;
  }

  saveReview(review: Row, values: Record<string, unknown>): Promise<Row> {
    return run(() => {
      const w = this.world;
      const reply = typeof values["reply"] === "string" ? { replied_at: w.nowIso() } : {};
      const row = w.update("forms.reviews", review.id, { ...values, ...reply });
      w.changed();
      return strip(row);
    });
  }

  /** A review deleted for good: it leaves the totals (worked out again from what is published), as in Adminium. */
  deleteReview(review: Row, _reason: RvReason): Promise<void> {
    return run(() => {
      this.world.remove("forms.reviews", review.id);
      this.world.changed();
    });
  }

  /** The demo's owner runs the install: they may delete. */
  async mayDeleteReviews(): Promise<boolean> {
    return true;
  }

  /** OS-L: a cancellation linked, checked or noted; its check stamped by the world's clock, as Adminium stamps it. */
  saveWithdrawal(withdrawal: Row, values: { order_id?: Id | null; checked?: boolean; staff_note?: string | null }): Promise<Row> {
    return run(() => {
      const w = this.world;
      const stamp = values.checked === true ? { checked_at: w.nowIso(), checked_by: this.who().name } : {};
      const row = w.update("withdrawals", withdrawal.id, { ...values, ...stamp });
      w.changed();
      return strip(row);
    });
  }

  saveSettings(settings: Row, values: Record<string, unknown>): Promise<Row> {
    return run(() => {
      const row = this.world.update("settings", settings.id, values);
      this.world.changed();
      return strip(row);
    });
  }

  /** The demo's shop is on the same page: its Skin pane previews there (`skinPreview.ts`), never in a tab. */
  customerAddress(): string | null {
    return null;
  }

  /** The demo wears no skin package of its own. */
  async skinPackage(): Promise<SkinPackage | null> {
    return null;
  }

  /**
   * Northline's Landing pages, as an install with the add-on answers them (`?pages=1`, `./pages.ts`): "Our story"
   * live and "Winter guide" a draft. No dashboard in the demo, so no editor link.
   */
  landingPages(): Promise<StaffLandingPages> {
    return run((): StaffLandingPages => {
      if (!pagesAsked()) return { addOns: [], pages: [] };
      return {
        addOns: [{ key: "landing-pages", address: "landing-pages", name: "Landing pages", href: null }],
        pages: [
          { addOn: "landing-pages", key: "1", title: "Our story", address: STORY_ADDRESS, state: "live", href: null },
          { addOn: "landing-pages", key: "2", title: "Winter guide", address: DRAFT_ADDRESS, state: "draft", href: null },
        ],
      };
    });
  }

  /** A picture chosen in the demo's Skin pane: kept in the page, its address the column's value. */
  uploadPicture(_column: string, file: File): Promise<{ ref: string; name: string }> {
    return run(() => ({ ref: URL.createObjectURL(file), name: file.name }));
  }

  /**
   * A packing slip, as Invoices would draw it: the order's number, its
   * address and its lines, a page made in the browser so it opens without
   * a server.
   */
  render(input: { kind: string; ref: Table; pk: Id }): Promise<Drawn> {
    return run((): Drawn => {
      const w = this.world;
      const order = w.get("orders", input.pk);
      const esc = (v: unknown) => String(v ?? "").replace(/[<>&"]/g, (c) => `&#${String(c.charCodeAt(0))};`);
      const lines = w.all("order_lines").filter((l) => same(l["order_id"], input.pk));
      const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(order?.["number"])}</title><style>body{font:14px system-ui,sans-serif;margin:32px}td{padding:4px 12px 4px 0}</style></head><body><h1>${esc(w.settings()["shop_name"])} · ${esc(order?.["number"])}</h1><p>${esc(order?.["ship_name"])}<br>${esc(order?.["address_line1"])}<br>${esc(order?.["city"])}, ${esc(order?.["state_code"])} ${esc(order?.["zip"])}</p><table>${lines.map((l) => `<tr><td>${esc(l["qty"])} ×</td><td>${esc(l["product_name"])}</td><td>${esc(l["variant_label"])}</td><td>${esc(l["sku"])}</td></tr>`).join("")}</table></body></html>`;
      const url = typeof URL.createObjectURL === "function" ? URL.createObjectURL(new Blob([html], { type: "text/html" })) : `data:text/html,${encodeURIComponent(html)}`;
      return { contentUrl: url, printUrl: url };
    });
  }

  /** The demo prints nothing: the slips open one by one instead. */
  async printAll(_urls: string[]): Promise<boolean> {
    return false;
  }
}
