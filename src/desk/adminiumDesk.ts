/**
 * The desk's door into a real Adminium: the data API as the person signed in
 * to it, the app served by Adminium at `/apps/ecommerce-shop/staff/`, riding
 * that person's session. Their roles and limits hold every read and write: a
 * packer reads an order's lines and address, never its money or e-mail, and
 * may mark it packed and shipped; only the owner refunds, cancels and records
 * a bank transfer.
 *
 * Everything the desk needs to start is in the staff `surface-config.json`:
 * the connection, the tables' real names, the shop's zone and money, the
 * app's settings, who is signed in and what they may do, the add-ons on.
 *
 * A move is a change of a state column, judged by the table's states: the
 * state the screen saw goes with it (`from`), so an order that moved on since
 * is refused rather than moved twice.
 *
 * Each engine spells a moment and a yes/no its own way (SQLite: the server's
 * wall time with no zone, and 0 or 1); every row is read back here as the
 * screens expect it, an ISO instant and a boolean.
 */
import { movePaidLabel, paidLabelHeaders } from "../add-ons/paid-label.tsx";
import { createEngineCarrier, type EngineCarrier } from "../add-ons/vendor/host/engine-carrier.ts";
import { engineSend } from "../add-ons/connected.ts";
import type { ShipFromValues, ShippingStatus, LegalNeed } from "./door.ts";
import { withInstall, type StaffConfig } from "./transport/staffConnection.ts";
import { SessionPortError, type SessionTransport } from "@adminiumjs/app-kit/staff";
import { carriedRules, levelsOf, nextOf, pointsAddress, ratesKept, standsFor, toCarry, type CustomerPoints } from "../points.ts";
import { momentOf } from "./time.ts";
import { deleteReview, readHolds, type RvHold, type RvReason } from "../reviews-module/index.ts";
import type { Action, BatchAsked, CardRows, CounterQuote, CounterSale, DeskData, DeskDoor, DeskFacts, Drawn, PanelPayment, PaymentPanel, Person, ReviewRows, SkinPackage, StaffLandingPages, StaffPayments, StockRows, Table } from "./door.ts";
import { ApiError, type Id, type Row } from "./wire.ts";
import { loadConnectedAddOns, type ConnectedProblem } from "../add-ons/connected.ts";
import { createRegistry, type AddOnRegistry } from "../add-ons/host.ts";

export /** A picture column's value as Adminium writes it (`file_…`) or as a content address (`…/api/v1/files/file_…/content`): the file's id. */
const FILE_REF = /^(?:(file_[0-9ABCDEFGHJKMNPQRSTVWXYZ]{26})$|.*\/api\/v1\/files\/(file_[0-9ABCDEFGHJKMNPQRSTVWXYZ]{26})\/content\/?(?:\?.*)?$)/;
export const fileIdOf = (value: string): string | null => {
  const m = FILE_REF.exec(value.trim());
  return m === null ? null : (m[1] ?? m[2] ?? null);
};

const APP_KEY = "ecommerce-shop";
const PAGE = 200;

/** The moments each table holds: SQLite hands them back without a zone. */
export const MOMENTS: Readonly<Partial<Record<Table | string, readonly string[]>>> = {
  settings: ["reviews_public_since"],
  products: ["created_at"],
  customers: ["news_since", "forgotten_at", "created_at"],
  orders: ["placed_at", "pay_by", "stock_until", "paid_at", "packed_at", "shipped_at", "delivered_at", "window_from", "window_to", "cancelled_at", "link_expires"],
  payments: ["paid_at"],
  payment_refunds: ["made_at"],
  returns: ["asked_at", "approved_at", "declined_at", "received_at", "refunded_at"],
  return_lines: ["void_at"],
  messages: ["due", "created_at", "sent_at"],
  withdrawals: ["received_at", "checked_at"],
  order_lines: ["reviewed_at"],
  reviews: ["submitted_at", "replied_at"],
};

/** The yes/no columns each table holds: SQLite and MySQL hand back 0 or 1. */
export const YES_NO: Readonly<Partial<Record<Table | string, readonly string[]>>> = {
  settings: ["taking_orders", "transfer_on", "refund_shipping_faulty", "sells_eu", "announcement_on", "reviews_on", "reviews_public", "reviews_publish_noted"],
  withdrawals: ["checked"],
  products: ["featured"],
  variants: ["active", "sold_out"],
  regions: ["active"],
  shipping_services: ["active", "own_van"],
  shipping_offers: ["active", "own_van"],
  closures: ["active"],
  customers: ["news"],
  orders: ["customer_proved", "link_stopped", "news", "pickup", "counter", "told_reviews", "no_review_request", "by_van"],
  payment_refunds: ["automatic"],
  return_lines: ["restock", "received"],
  items: ["active"],
};

const yesNo = (value: unknown): unknown => (value === null || value === undefined || typeof value === "boolean" ? value : value === 1 || value === "1" || value === "true");

/** The transport's refusal as the screens read one: its status, its code, what it said beside. */
function asApiError(error: unknown): unknown {
  if (error instanceof SessionPortError) {
    const details = error.details !== null && typeof error.details === "object" && !Array.isArray(error.details) ? (error.details as Record<string, unknown>) : {};
    return new ApiError(error.status, error.code, error.message, details);
  }
  return error;
}

const q = (value: unknown) => encodeURIComponent(JSON.stringify(value));
const str = (value: unknown): string => (value === null || value === undefined ? "0" : String(value));

export interface DeskDoorOptions {
  /** The server's clock less the device's, as the config said it. */
  skew?: number;
  /** How the add-ons' list and bundles and the print copies are read: the browser's `fetch`, or a test's. */
  fetchImpl?: typeof fetch;
  /** The origin the desk was served from: where Adminium serves the add-ons' bundles. */
  origin?: string;
  importBundle?: (url: string) => Promise<unknown>;
  /** Prints one page holding many: the browser's own print, or a test's. */
  print?: (html: string) => Promise<boolean>;
}

export class AdminiumDesk implements DeskDoor {
  private readonly t: SessionTransport;
  private readonly cfg: StaffConfig;
  private readonly skew: number;
  private readonly fetchImpl: typeof fetch;
  private readonly options: DeskDoorOptions;
  private registry: Promise<AddOnRegistry> | null = null;
  private engineClient: EngineCarrier | null | undefined;
  /** Why an add-on Adminium listed for this app did not load (its slot stays empty). */
  addOnProblems: ConnectedProblem[] = [];

  constructor(transport: SessionTransport, config: StaffConfig, options: DeskDoorOptions = {}) {
    this.t = transport;
    this.cfg = config;
    this.skew = options.skew ?? 0;
    this.fetchImpl = withInstall(options.fetchImpl ?? globalThis.fetch.bind(globalThis), config.installId);
    this.options = options;
  }

  addOnRegistry(): Promise<AddOnRegistry> {
    this.registry ??= loadConnectedAddOns({
      appKey: APP_KEY,
      origin: this.options.origin ?? window.location.origin,
      request: this.fetchImpl,
      csrfToken: () => this.cfg.csrfToken,
      installId: this.cfg.installId,
      allowed: new Set(Object.keys(this.cfg.addOns)),
      ...(this.options.importBundle === undefined ? {} : { importBundle: this.options.importBundle }),
    }).then((loaded) => {
      this.addOnProblems = loaded.problems;
      return createRegistry(loaded.addOns);
    });
    return this.registry;
  }

  shippingClient(): EngineCarrier | null {
    if (this.engineClient !== undefined) return this.engineClient;
    const attached = ["shipping-shippo", "shipping-dhl"].find((key) => key in this.cfg.addOns);
    this.engineClient =
      attached === undefined
        ? null
        : createEngineCarrier({ send: engineSend(this.fetchImpl, this.options.origin ?? window.location.origin, () => this.cfg.csrfToken), appKey: APP_KEY, addOnKey: attached });
    return this.engineClient;
  }

  shippingStatus(): Promise<ShippingStatus> {
    return this.run(async () => (await this.t.get<{ data: ShippingStatus }>(`/api/v1/apps/${APP_KEY}/shipping`)).data);
  }

  saveShipFrom(values: ShipFromValues): Promise<ShippingStatus> {
    return this.run(async () => {
      await this.t.port.config();
      return (await this.t.mutate<{ data: ShippingStatus }>(`/api/v1/apps/${APP_KEY}/shipping/ship-from`, "PUT", values)).data;
    });
  }

  // ── the wire ──────────────────────────────────────────────────────────────

  private get serverZone(): string {
    return this.cfg.serverTimezone ?? "UTC";
  }
  private real(table: Table): string {
    return this.cfg.tables[table] ?? `ecommerce_shop_${table}`;
  }
  private realAddOn(addOn: string, table: string): string {
    return this.cfg.addOns[addOn]?.tables?.[table] ?? this.cfg.tables[`${addOn}:${table}`] ?? `${addOn.replace(/-/g, "_")}_${table}`;
  }
  /** Whether this person reads an add-on's table, as Adminium says it; a server that does not say is asked anyway. */
  private readsAddOn(addOn: string, table: string): boolean {
    if (!Object.keys(this.cfg.addOns).includes(addOn)) return false;
    return this.cfg.access === null || (this.cfg.access.tables[this.realAddOn(addOn, table)]?.includes("read") ?? this.cfg.access.tables[`${addOn}:${table}`]?.includes("read") ?? false);
  }
  private async conn(): Promise<string> {
    return this.cfg.connectionId ?? (await this.t.connection());
  }
  private async path(real: string, rest = ""): Promise<string> {
    return `/api/v1/data/${encodeURIComponent(await this.conn())}/${encodeURIComponent(real)}${rest}`;
  }
  private row(table: string, row: Row): Row {
    const out: Row = { ...row };
    for (const column of MOMENTS[table] ?? []) if (column in out) out[column] = momentOf(out[column], this.serverZone);
    for (const column of YES_NO[table] ?? []) if (column in out) out[column] = yesNo(out[column]);
    return out;
  }
  private async run<T>(work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error) {
      throw asApiError(error);
    }
  }
  private async listReal(short: string, real: string, query: { where?: unknown; order?: string } = {}): Promise<Row[]> {
    const rows: Row[] = [];
    const extra = `${query.where === undefined ? "" : `&where=${q(query.where)}`}${query.order === undefined ? "" : `&order=${encodeURIComponent(query.order)}`}`;
    for (let offset = 0; offset < 50 * PAGE; offset += PAGE) {
      const got = await this.t.get<{ data: Row[] }>(await this.path(real, `?limit=${String(PAGE)}&offset=${String(offset)}${extra}`));
      rows.push(...got.data.map((r) => this.row(short, r)));
      if (got.data.length < PAGE) break;
    }
    return rows;
  }
  /** A table the person may read, every row; none at all when their roles do not let them read it. */
  private async list(table: Table, order?: string): Promise<Row[]> {
    if (!this.who().can(table, "read")) return [];
    return this.listReal(table, this.real(table), order === undefined ? {} : { order });
  }
  /** An add-on's table the person may read; null when they may not, or it is not there. */
  private async listAddOn(addOn: string, table: string, query: { where?: unknown; order?: string } = {}): Promise<Row[] | null> {
    if (!this.readsAddOn(addOn, table)) return null;
    try {
      return await this.listReal(table, this.realAddOn(addOn, table), query);
    } catch (error) {
      if (error instanceof SessionPortError && (error.status === 403 || error.status === 404 || error.status === 412)) return null;
      throw error;
    }
  }
  private async create(table: Table, values: Record<string, unknown>): Promise<Row> {
    return this.row(table, (await this.t.mutate<{ data: Row }>(await this.path(this.real(table)), "POST", { values })).data);
  }
  private async change(table: Table, id: Id, values: Record<string, unknown>, from?: string, keep: readonly string[] = []): Promise<Row> {
    const body = from === undefined ? { values } : { values, from };
    return this.row(table, (await this.t.mutate<{ data: Row }>(await this.path(this.real(table), `/${encodeURIComponent(String(id))}`), "PATCH", body, { headers: paidLabelHeaders(keep) })).data);
  }

  // ── points ────────────────────────────────────────────────────────────────

  carryPoints(): Promise<void> {
    return this.run(async () => {
      // An install from before points has no row to keep the rules in, and a role that may not write it leaves it to another.
      const who = this.who();
      if (this.cfg.tables["points_rules"] === undefined || !who.can("points_rules", "read") || !who.can("points_rules", "update")) return;
      await this.t.port.config();
      const wanted = await this.pointsAsOffersHasThem();
      const [kept] = await this.list("points_rules");
      const change = toCarry(kept, wanted);
      if (change === null) return;
      if (kept !== undefined) {
        await this.change("points_rules", kept.id, change);
        return;
      }
      // Two desks opening at once: the row is one, and the one that comes second finds it there.
      await this.create("points_rules", change).catch(async (error: unknown) => {
        if ((await this.list("points_rules")).length === 0) throw error;
      });
      const [made] = await this.list("points_rules");
      const rest = made === undefined ? null : toCarry(made, wanted);
      if (rest !== null) await this.change("points_rules", made!.id, rest);
    });
  }

  private async pointsAsOffersHasThem(): Promise<Record<string, unknown>> {
    const offers = this.cfg.addOns["offers"];
    return carriedRules(offers === undefined ? null : ((await this.listAddOn("offers", "settings"))?.[0] ?? null), ratesKept(offers?.tables));
  }

  pointsWait(): Promise<boolean> {
    return this.run(async () => {
      const who = this.who();
      if (this.cfg.tables["points_rules"] === undefined || !who.can("points_rules", "read") || who.can("points_rules", "update") || !this.readsAddOn("offers", "settings")) return false;
      return (await this.pointsAsOffersHasThem())["points_on"] === 1 && Number((await this.list("points_rules"))[0]?.["points_on"] ?? 0) !== 1;
    });
  }

  customerPoints(email: string): Promise<CustomerPoints | null> {
    return this.run(async () => {
      const address = pointsAddress(email);
      if (address === null || !this.readsAddOn("offers", "points_members") || carriedRules((await this.listAddOn("offers", "settings"))?.[0] ?? null)["points_on"] !== 1) return null;
      const members = async (column: string, value: unknown) => (await this.listAddOn("offers", "points_members", { where: { column, op: "eq", value } })) ?? [];
      for (const found of await members("email", address)) {
        let row: Row | undefined = found;
        // Joined into another member: that one stands for them now.
        for (let step = 0; row !== undefined && !standsFor(row) && step < 5; step += 1) {
          const next = nextOf(row);
          row = next === null ? undefined : (await members("id", next))[0];
        }
        if (row === undefined || !standsFor(row)) continue;
        const level = levelsOf((await this.listAddOn("offers", "points_levels")) ?? []).find((one) => one.id === String(row["level_id"] ?? ""));
        return { name: (row["name"] as string | null) ?? null, balance: Number(row["balance"] ?? 0), level: level?.name ?? null };
      }
      return null;
    });
  }

  // ── who, and the desk ─────────────────────────────────────────────────────

  who(): Person {
    const prefix = `${APP_KEY}-`;
    const roles = (this.cfg.access?.roles ?? []).map((r) => r.slug).filter((slug) => slug.startsWith(prefix)).map((slug) => slug.slice(prefix.length));
    const access = this.cfg.access;
    return {
      name: this.cfg.user?.name ?? "",
      roles,
      can: (table: Table, action: Action) => access === null || (access.tables[table]?.includes(action) ?? access.tables[this.real(table)]?.includes(action) ?? false),
    };
  }

  facts(): DeskFacts {
    return {
      zone: this.cfg.timezone ?? this.cfg.serverTimezone ?? "UTC",
      currency: this.cfg.currency ?? "USD",
      addOns: Object.keys(this.cfg.addOns),
      addOnVersions: Object.fromEntries(Object.entries(this.cfg.addOns).flatMap(([key, { version }]) => (typeof version === "string" ? [[key, version]] : []))),
      addOnSettings: Object.fromEntries(Object.entries(this.cfg.addOns).map(([key, addOn]) => [key, { ...addOn.settings }])),
      appSettings: { ...this.cfg.settings },
      connectionId: this.cfg.connectionId,
    };
  }

  now(): number {
    return Date.now() + this.skew;
  }

  payments(): StaffPayments | null {
    return this.cfg.payments ?? null;
  }

  async signOut(): Promise<void> {
    await this.run(async () => {
      await this.t.port.config();
      await this.t.mutate("/api/v1/auth/logout", "POST", {});
    });
  }

  async savePrefs(prefs: { locale?: string; theme?: "system" | "light" | "dark" }): Promise<void> {
    // Adminium keeps a language as `de_DE`; the screens speak BCP 47 (`de-DE`).
    const body: Record<string, string> = {};
    if (prefs.locale !== undefined) body["locale"] = prefs.locale.replace("-", "_");
    if (prefs.theme !== undefined) body["theme"] = prefs.theme;
    if (Object.keys(body).length === 0) return;
    await this.run(async () => {
      await this.t.port.config();
      await this.t.mutate("/api/v1/me/prefs", "PATCH", body);
    });
  }

  load(): Promise<DeskData> {
    return this.run(async () => {
      // The session's write token comes with the first read.
      await this.t.port.config();
      const [settings, categories, sizeGuides, products, optionValues, pictures, variants, zones, regions, services, offers, closures, customers, orders, lines, giftLines, codes, payments, refunds, returns, returnLines, messages, withdrawals] = await Promise.all([
        this.list("settings"),
        this.list("categories", "position.asc,id.asc"),
        this.list("size_guides"),
        this.list("products", "position.asc,id.asc"),
        this.list("option_values", "product_id.asc,position.asc"),
        this.list("product_pictures", "product_id.asc,position.asc"),
        this.list("variants", "product_id.asc,id.asc"),
        this.list("zones"),
        this.list("regions"),
        this.list("shipping_services", "position.asc,id.asc"),
        this.list("shipping_offers"),
        this.list("closures", "from_date.asc"),
        this.list("customers", "id.asc"),
        this.list("orders", "id.desc"),
        this.list("order_lines", "order_id.asc,id.asc"),
        this.list("gift_lines", "order_id.asc,id.asc"),
        this.list("order_codes"),
        this.list("payments", "id.asc"),
        this.list("payment_refunds", "id.asc"),
        this.list("returns", "id.desc"),
        this.list("return_lines", "return_id.asc,id.asc"),
        this.list("messages", "id.asc"),
        this.list("withdrawals", "id.desc"),
      ]);
      const [stock, reviews, cards, legalNeeds] = await Promise.all([this.stock(), this.reviews(), this.cards(), this.legalNeeds()]);
      return { settings: settings[0] ?? null, categories, sizeGuides, products, optionValues, pictures, variants, zones, regions, services, offers, closures, customers, orders, lines, giftLines, codes, payments, refunds, returns, returnLines, messages, withdrawals, stock, reviews, cards, legalNeeds };
    });
  }

  /**
   * What this install's legal texts still need, as Adminium tells whoever may write them (0.3.86): the texts kept in
   * Studio › Legal texts, the business named on them, and the earlier texts copied in. Nothing for anyone else, or
   * when Adminium does not answer: the desk then warns of nothing rather than of texts it cannot see.
   */
  private async legalNeeds(): Promise<LegalNeed[]> {
    try {
      const reply = await this.t.get<{ data: { installs: { scope: string; key: string; missing: string[]; identityMissing: boolean; importFailed: boolean }[] } }>("/api/v1/legal/needs");
      const mine = reply.data.installs.filter((one) => one.key === APP_KEY && (this.cfg.installId === null || one.scope === this.cfg.installId));
      const needs = new Set<LegalNeed>();
      const KIND: Record<string, LegalNeed> = { legal_notice: "legalNotice", privacy: "privacy", terms: "terms", withdrawal_info: "withdrawal" };
      for (const one of mine) {
        for (const kind of one.missing) if (KIND[kind] !== undefined) needs.add(KIND[kind]!);
        if (one.identityMissing) needs.add("identity");
        if (one.importFailed) needs.add("import");
      }
      return (["legalNotice", "privacy", "terms", "withdrawal", "identity", "import"] as const).filter((need) => needs.has(need));
    } catch {
      return [];
    }
  }

  /** Offers' printed gift cards and their batches; null without Offers, before its batches, or for a role that reads none. */
  private async cards(): Promise<CardRows | null> {
    if (this.cfg.addOns["offers"]?.tables?.["card_batches"] === undefined && this.cfg.access !== null) return null;
    const batches = await this.listAddOn("offers", "card_batches", { order: "id.desc" });
    if (batches === null) return null;
    const cards = (await this.listAddOn("offers", "gift_cards", { where: { column: "batch_id", op: "not_null" }, order: "id.asc" }).catch(() => null)) ?? [];
    return { batches, cards, readsCodes: cards.some((c) => typeof c["code"] === "string") };
  }

  makeCards(asked: BatchAsked): Promise<{ batch: Row; print: string | null }> {
    return this.run(async () => {
      await this.t.port.config();
      const reply = await this.t.mutate<{ data: Row; once?: { column: string; value?: string; print?: string }[] }>(await this.path(this.realAddOn("offers", "card_batches")), "POST", {
        values: { count: asked.count, amount: asked.amount, active: asked.active, paid_by: asked.active ? asked.paidBy : null, ...(asked.note === null ? {} : { note: asked.note }) },
      });
      const print = reply.once?.find((o) => typeof o.print === "string")?.print ?? null;
      return { batch: reply.data, print };
    });
  }

  activateCard(code: string, paidBy: "cash" | "card" | "other"): Promise<Row> {
    return this.run(async () => {
      await this.t.port.config();
      return (await this.t.mutate<{ data: Row }>(await this.path(this.realAddOn("offers", "card_activations")), "POST", { values: { card_code: code, paid_by: paidBy } })).data;
    });
  }

  printCards(what: { batchId: Id; once: string | null } | { cardId: Id; position: number }): Promise<string> {
    return this.run(async () => {
      await this.t.port.config();
      const body =
        "batchId" in what
          ? { kind: "gift-card-sheet", table: "card_batches", key: what.batchId, ...(what.once === null ? {} : { once: what.once }) }
          : { kind: "gift-card-sheet-one", table: "gift_cards", key: what.cardId, values: { position: what.position } };
      const made = await this.t.mutate<{ printUrl?: string; contentUrl?: string }>("/api/v1/add-ons/offers/documents/render", "POST", body);
      const url = made.printUrl ?? made.contentUrl;
      if (url === undefined) throw new ApiError(500, "PRINT_REFUSED", "The cards could not be printed.");
      return url;
    });
  }

  /** Inventory's items, links, places and stock points, as the person's role reads them; null without Inventory. */
  private async stock(): Promise<StockRows | null> {
    const [items, links, places, points] = await Promise.all([
      this.listAddOn("inventory", "items"),
      this.listAddOn("inventory", "links"),
      this.listAddOn("inventory", "places"),
      this.listAddOn("inventory", "stock_points"),
    ]);
    if (items === null || links === null || points === null) return null;
    // Only the links that say which variant counts which item: the shop's own, not another app's.
    const variants = this.real("variants");
    return { items, links: links.filter((l) => String(l["source_table"] ?? "").endsWith(variants) || String(l["source_table"] ?? "") === "variants"), places: places ?? [], points };
  }

  /** Forms & surveys' reviews of this shop, through the owner's grant; null for anyone else. */
  private async reviews(): Promise<ReviewRows | null> {
    const where = { column: "app", op: "eq", value: APP_KEY };
    const [reviews, totals] = await Promise.all([this.listAddOn("forms", "reviews", { where, order: "submitted_at.desc" }), this.listAddOn("forms", "review_totals", { where })]);
    if (reviews === null) return null;
    // Why each waits, as Adminium's filter found it: nothing from an engine before it, or on a refusal.
    const holds = reviews.length === 0 ? new Map<string, RvHold>() : await readHolds((path) => this.t.get(path), await this.conn(), this.realAddOn("forms", "reviews"), reviews.map((r) => String(r.id))).catch(() => new Map<string, RvHold>());
    return { reviews, totals: totals ?? [], holds: Object.fromEntries(holds) };
  }

  // ── the writes ────────────────────────────────────────────────────────────

  moveOrder(order: Row, to: string, values: Record<string, unknown> = {}): Promise<Row> {
    return movePaidLabel({ table: "orders", id: String(order.id) }, (keep) => this.run(() => this.change("orders", order.id, { status: to, ...values }, String(order["status"]), keep)));
  }

  saveOrder(order: Row, values: Record<string, unknown>): Promise<Row> {
    return this.run(() => this.change("orders", order.id, values));
  }

  panel(order: Row): Promise<PaymentPanel | null> {
    return this.run(async () => {
      await this.t.port.config();
      const reply = await this.t.mutate<{ data: Record<string, unknown> | null }>("/api/v1/payments/panel", "POST", {
        connectionId: await this.conn(),
        table: this.real("orders"),
        recordId: String(order.id),
      });
      const p = reply.data;
      if (p === null || p === undefined) return null;
      const payments = Array.isArray(p["payments"]) ? (p["payments"] as Record<string, unknown>[]) : [];
      const refusal = (value: unknown): string | null => (value !== null && typeof value === "object" ? String((value as Record<string, unknown>)["message"] ?? "") || null : null);
      return {
        currency: String(p["currency"] ?? ""),
        total: str(p["total"]),
        due: str(p["due"]),
        paid: str(p["paid"]),
        mayRefund: p["mayRefund"] === true,
        mayRecord: p["mayRecord"] === true,
        waiting: Array.isArray(p["waiting"]) && p["waiting"].length > 0,
        payments: payments.map(
          (one): PanelPayment => ({
            amount: str(one["amount"]),
            method: String(one["method"] ?? ""),
            provider: typeof one["provider"] === "string" ? one["provider"] : null,
            test: one["test"] === true,
            paidOn: String(one["paidOn"] ?? ""),
            refundable: str(one["refundable"]),
            refundRefusal: refusal(one["refundRefusal"]),
          }),
        ),
      };
    });
  }

  /** The order's own values and its lines, as a counter sale writes them. */
  private async saleTree(sale: CounterSale): Promise<{ values: Record<string, unknown>; children: Record<string, { values: Record<string, unknown> }[]> }> {
    const values: Record<string, unknown> = {
      counter: true,
      pay_method: "cash",
      name: sale.name,
      language: sale.language,
      // Handed over now or collected later: no parcel, no address, no shipping.
      pickup: sale.delivery !== "ship",
      ...(sale.email === null ? {} : { email: sale.email }),
      ...(sale.phone === null ? {} : { phone: sale.phone }),
      ...(sale.note === null ? {} : { staff_note: sale.note }),
      ...(sale.email !== null && sale.toldReviews && sale.customerId !== null ? { told_reviews: true, customer_id: sale.customerId } : {}),
      ...(sale.delivery === "ship" && sale.ship !== null
        ? {
            ship_name: sale.ship.ship_name,
            address_line1: sale.ship.address_line1,
            ...(sale.ship.address_line2 === null ? {} : { address_line2: sale.ship.address_line2 }),
            zip: sale.ship.zip,
            city: sale.ship.city,
            ...(sale.ship.region_id === null ? {} : { region_id: sale.ship.region_id }),
            ...(sale.ship.offer_id === null ? {} : { offer_id: sale.ship.offer_id }),
          }
        : {}),
    };
    const lines = await this.t.relation(this.real("order_lines"), "order_id");
    return {
      values,
      children: { [lines]: sale.lines.map((l) => ({ values: { variant_id: l.variantId, qty: l.qty, ...(l.lettering === null || l.lettering === "" ? {} : { lettering: l.lettering }) } })) },
    };
  }

  quoteSale(sale: CounterSale): Promise<CounterQuote> {
    return this.run(async () => {
      await this.t.port.config();
      const tree = await this.saleTree(sale);
      const reply = await this.t.mutate<{ data: Row | null }>(await this.path(this.real("orders"), "/dry-run"), "POST", tree);
      const row: Record<string, unknown> = reply.data ?? {};
      const figure = (v: unknown) => (v === null || v === undefined || v === "" ? "0" : String(v));
      return { goods: figure(row["goods"]), discount: figure(row["discount"]), shipping: figure(row["shipping"]), tax: figure(row["tax"]), vat: row["vat"] === null || row["vat"] === undefined ? null : String(row["vat"]), total: figure(row["total"]) };
    });
  }

  sell(sale: CounterSale, total: string): Promise<Row> {
    return this.run(async () => {
      await this.t.port.config();
      const tree = await this.saleTree(sale);
      const payments = await this.t.relation(this.real("payments"), "order_id");
      // The cash taken, in the same save: the order is never left unpaid with its money in the till.
      const cash = { values: { method: "cash", amount: total, paid_at: new Date(this.now()).toISOString(), client_key: `${sale.key}-cash` } };
      const made = this.row(
        "orders",
        (
          await this.t.mutate<{ data: Row }>(await this.path(this.real("orders")), "POST", {
            ...tree,
            children: { ...tree.children, [payments]: [cash] },
            clientKey: sale.key,
            expect: { total },
          })
        ).data,
      );
      let order = made;
      if (String(order["status"]) === "paying") {
        order = await this.change("orders", order.id, { status: "paid" }, "paying").catch(async (error: unknown) => {
          // Adminium looks for orders with nothing left to pay by itself: one it made paid a moment before is as wanted.
          const now = this.row("orders", (await this.t.get<{ data: Row }>(await this.path(this.real("orders"), `/${encodeURIComponent(String(made.id))}`))).data);
          if (String(now["status"]) !== "paid") throw error;
          return now;
        });
      }
      if (sale.delivery === "now" && String(order["status"]) === "paid") order = await this.change("orders", order.id, { status: "handed" }, "paid");
      return order;
    });
  }

  recordTransfer(input: { order: Row; amount: string; paidOn: string; note: string | null; key: string }): Promise<Row> {
    return this.run(() =>
      this.create("payments", {
        order_id: input.order.id,
        method: "transfer",
        amount: input.amount,
        // The day the money arrived, at noon on the shop's clock: a day, not a moment anyone saw.
        paid_at: `${input.paidOn}T12:00:00`,
        ...(input.note === null ? {} : { note: input.note }),
        client_key: input.key,
      }),
    );
  }

  refund(input: { payment: Row; amount: string; reason: string; returnId?: Id | null; key: string }): Promise<Row> {
    return this.run(() =>
      this.create("payment_refunds", {
        payment_id: input.payment.id,
        amount: input.amount,
        reason: input.reason,
        client_key: input.key,
        ...(input.returnId === undefined || input.returnId === null ? {} : { return_id: input.returnId }),
      }),
    );
  }

  resend(message: Row): Promise<Row> {
    return this.run(async () => this.row("messages", (await this.t.mutate<{ data: Row }>(await this.path(this.real("messages"), `/${encodeURIComponent(String(message.id))}`), "PATCH", { values: { status: "queued" } })).data));
  }

  moveReturn(ret: Row, to: string, values: Record<string, unknown> = {}): Promise<Row> {
    return this.run(() => this.change("returns", ret.id, { status: to, ...values }, String(ret["status"])));
  }

  saveReturn(ret: Row, values: Record<string, unknown>): Promise<Row> {
    return this.run(() => this.change("returns", ret.id, values));
  }

  changeWords(order: Row, line: Row, values: { lettering: string; lettering_change_reason: string }): Promise<Row> {
    return this.run(async () => {
      const saved = await this.change("order_lines", line.id, values);
      await this.change("orders", order.id, { words_changed_at: new Date().toISOString() });
      return saved;
    });
  }

  saveReturnLine(line: Row, values: Record<string, unknown>): Promise<Row> {
    return this.run(() => this.change("return_lines", line.id, values));
  }

  saveProduct(product: Row, values: Record<string, unknown>): Promise<Row> {
    return this.run(() => this.change("products", product.id, values));
  }

  createOption(values: Record<string, unknown>): Promise<Row> {
    return this.run(() => this.create("option_values", values));
  }

  createVariant(values: Record<string, unknown>): Promise<Row> {
    return this.run(() => this.create("variants", values));
  }

  saveVariant(variant: Row, values: Record<string, unknown>): Promise<Row> {
    return this.run(() => this.change("variants", variant.id, values));
  }

  uploadProductPicture(file: File): Promise<{ ref: string; name: string }> {
    return this.run(() => this.upload("product_pictures", "picture", file));
  }

  createPicture(values: Record<string, unknown>): Promise<Row> {
    return this.run(() => this.create("product_pictures", values));
  }

  savePicture(picture: Row, values: Record<string, unknown>): Promise<Row> {
    return this.run(() => this.change("product_pictures", picture.id, values));
  }

  removePicture(picture: Row): Promise<void> {
    return this.run(async () => {
      await this.t.mutate<unknown>(await this.path(this.real("product_pictures"), `/${encodeURIComponent(String(picture.id))}`), "DELETE");
    });
  }

  /**
   * A file Adminium keeps is read through the person's session (`GET /files/:id/content`, which wants `read` on the
   * table the file hangs on) and shown from the browser's memory: an `<img>` alone could not say which install it
   * reads for. Read once per file: a file's bytes never change under its id.
   */
  async pictureSrc(value: string): Promise<string | null> {
    const id = fileIdOf(value);
    if (id === null) return /^(https?:|blob:|data:image\/)/.test(value.trim()) ? value.trim() : null;
    const known = this.shown.get(id);
    if (known !== undefined) return known;
    const read = (async () => {
      try {
        const res = await this.fetchImpl(`/api/v1/files/${encodeURIComponent(id)}/content`, { credentials: "same-origin" });
        if (!res.ok) return null;
        return URL.createObjectURL(await res.blob());
      } catch {
        return null;
      }
    })();
    this.shown.set(id, read);
    const src = await read;
    if (src === null) this.shown.delete(id);
    return src;
  }
  private readonly shown = new Map<string, Promise<string | null>>();

  saveReview(review: Row, values: Record<string, unknown>): Promise<Row> {
    return this.run(async () => {
      const real = this.realAddOn("forms", "reviews");
      return this.row("reviews", (await this.t.mutate<{ data: Row }>(await this.path(real, `/${encodeURIComponent(String(review.id))}`), "PATCH", { values })).data);
    });
  }

  deleteReview(review: Row, reason: RvReason): Promise<void> {
    return this.run(async () => {
      await this.t.port.config();
      await deleteReview((path, body) => this.t.mutate(path, "POST", body), await this.conn(), this.realAddOn("forms", "reviews"), String(review.id), reason);
    });
  }

  /** May this person delete a review: the bootstrap's `systemActions` holds `reviews.delete` (the Super Admin and the Admin). Discovery only; no on a refusal. */
  async mayDeleteReviews(): Promise<boolean> {
    try {
      const boot = await this.t.get<{ data?: { systemActions?: unknown } }>("/api/v1/bootstrap");
      const actions = boot.data?.systemActions;
      return Array.isArray(actions) && actions.includes("reviews.delete");
    } catch {
      return false;
    }
  }

  saveSettings(settings: Row, values: Record<string, unknown>): Promise<Row> {
    return this.run(() => this.change("settings", settings.id, values));
  }

  /** The shop beside the desk: Adminium serves an app's two sides as `/apps/<key>[/<slug>]/staff/` and `…/customer/`. */
  customerAddress(): string | null {
    if (typeof window === "undefined") return null;
    const m = /^(\/apps\/[^/]+\/(?:[^/]+\/)?)staff\//.exec(window.location.pathname);
    return m === null ? null : `${window.location.origin}${m[1]!}customer/`;
  }

  /**
   * The skin package the shop wears, by its name: what a shopper's page reads (`surface-config.json`), and whether
   * the server's admin chose it for every shop (`"set": "server"`, Adminium 0.3.93).
   */
  async skinPackage(): Promise<SkinPackage | null> {
    const at = this.customerAddress();
    if (at === null) return null;
    try {
      const res = await this.fetchImpl(`${at}surface-config.json`, { credentials: "same-origin", cache: "no-store" });
      if (!res.ok) return null;
      const skin = ((await res.json()) as { skin?: { key?: unknown; name?: unknown; set?: unknown } | null }).skin;
      const name = typeof skin?.name === "string" && skin.name !== "" ? skin.name : skin?.key;
      return typeof name === "string" && name !== "" ? { name, server: skin?.set === "server" } : null;
    } catch {
      return null;
    }
  }

  /** May this person open Studio › Skins: the bootstrap's `systemActions` holds `manifests.manage`. Discovery only; no on a refusal. */
  async mayOpenStudioSkins(): Promise<boolean> {
    try {
      const boot = await this.t.get<{ data?: { systemActions?: unknown } }>("/api/v1/bootstrap");
      const actions = boot.data?.systemActions;
      return Array.isArray(actions) && actions.includes("manifests.manage");
    } catch {
      return false;
    }
  }

  /** This install's Landing pages, every state, each with the dashboard's editor link where this person may open it. */
  landingPages(): Promise<StaffLandingPages> {
    return this.run(async () => {
      const reply = await this.t.get<{ data?: { addOns?: unknown; pages?: unknown } }>(`/api/v1/apps/${APP_KEY}/landing-pages`);
      const list = (value: unknown): Record<string, unknown>[] => (Array.isArray(value) ? value.filter((v): v is Record<string, unknown> => v !== null && typeof v === "object") : []);
      const words = (value: unknown): string | null => (typeof value === "string" && value !== "" ? value : null);
      return {
        addOns: list(reply.data?.addOns).map((one) => ({ key: words(one["key"]) ?? "", address: words(one["address"]) ?? "", name: words(one["name"]) ?? "", href: words(one["href"]) })),
        pages: list(reply.data?.pages).map((one) => ({ addOn: words(one["addOn"]) ?? "", key: words(one["key"]) ?? "", title: words(one["title"]) ?? "", address: words(one["address"]), state: words(one["state"]) ?? "draft", href: words(one["href"]) })),
      };
    });
  }

  /**
   * A picture for one of the settings row's picture columns: the file as the body, uploaded for that column (Adminium
   * checks its type and size against the column's own `file` rule) and attached when the column is written.
   */
  uploadPicture(column: string, file: File): Promise<{ ref: string; name: string }> {
    return this.run(() => this.upload("settings", column, file));
  }

  /** A file uploaded for a column of one of the app's tables (Adminium judges it by that column's `file` rule), not yet written. */
  private upload(table: Table, column: string, file: File): Promise<{ ref: string; name: string }> {
    return (async () => {
      const query = new URLSearchParams({ filename: file.name, connectionId: await this.conn(), table: this.real(table), column });
      const res = await this.fetchImpl(`/api/v1/files?${query.toString()}`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": file.type || "application/octet-stream", ...(this.cfg.csrfToken === null ? {} : { "x-adminium-csrf": this.cfg.csrfToken }) },
        body: file,
      });
      const body = (await res.json().catch(() => null)) as { ref?: unknown; data?: { filename?: unknown }; error?: { code?: unknown; message?: unknown } } | null;
      if (!res.ok || typeof body?.ref !== "string") throw new ApiError(res.status, typeof body?.error?.code === "string" ? body.error.code : "UPLOAD_REFUSED", typeof body?.error?.message === "string" ? body.error.message : `upload refused (${String(res.status)})`, {});
      return { ref: body.ref, name: typeof body.data?.filename === "string" ? body.data.filename : file.name };
    })();
  }

  saveWithdrawal(withdrawal: Row, values: { order_id?: Id | null; checked?: boolean; staff_note?: string | null }): Promise<Row> {
    return this.run(() => this.change("withdrawals", withdrawal.id, values));
  }

  render(input: { kind: string; ref: Table; pk: Id }): Promise<Drawn> {
    return this.run(async () => {
      const made = await this.t.mutate<{ contentUrl: string; printUrl?: string }>(`/api/v1/apps/${APP_KEY}/documents/render`, "POST", { kind: input.kind, ref: input.ref, pk: { id: input.pk } });
      return { contentUrl: made.contentUrl, printUrl: made.printUrl ?? null };
    });
  }

  /**
   * One print job of many print copies (C11b): each copy's page is read from
   * the same origin, and their bodies are laid one after the other, a page
   * break between, in one page the browser prints once.
   */
  async printAll(urls: string[]): Promise<boolean> {
    const bodies: string[] = [];
    let head = "";
    for (const url of urls) {
      const res = await this.fetchImpl(url, { credentials: "same-origin" });
      if (!res.ok) throw new ApiError(res.status, "PRINT_REFUSED", "A packing slip could not be read.");
      const doc = new DOMParser().parseFromString(await res.text(), "text/html");
      if (head === "") head = Array.from(doc.head.querySelectorAll("style")).map((s) => s.outerHTML).join("");
      bodies.push(`<section style="break-after:page">${doc.body.innerHTML}</section>`);
    }
    const html = `<!doctype html><html><head><meta charset="utf-8">${head}</head><body>${bodies.join("")}</body></html>`;
    return (this.options.print ?? printHtml)(html);
  }
}

/** Prints a page of HTML once, from a frame of its own that holds no script. */
function printHtml(html: string): Promise<boolean> {
  return new Promise((resolve) => {
    const frame = document.createElement("iframe");
    frame.setAttribute("sandbox", "allow-modals allow-same-origin");
    frame.setAttribute("aria-hidden", "true");
    frame.style.cssText = "position:fixed;inset-inline-start:-10000px;inline-size:1px;block-size:1px;border:0";
    frame.srcdoc = html;
    frame.onload = () => {
      try {
        frame.contentWindow?.print();
        resolve(true);
      } catch {
        resolve(false);
      } finally {
        setTimeout(() => frame.remove(), 60_000);
      }
    };
    document.body.append(frame);
  });
}
