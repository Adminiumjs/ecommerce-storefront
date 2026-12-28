/**
 * The shop's door into a real Adminium: the public API through the shop's
 * browser keys, one client each. The shop's own key (`customer`) reads the
 * catalogue, prices and places an order, and holds the customer's sign-in;
 * the `link` key opens the one order a link names.
 *
 * Every figure is Adminium's. A basket's and a checkout's figures are a dry
 * run of the order (`quote`); an order is saved once, carrying the total the
 * shopper was shown and a retry key, and a save that would come to another
 * total is refused with the figures it came to. A retry of an order already
 * made answers that order.
 *
 * Two reads the client has no words for yet are sent as they are: a product
 * list filtered through its variants (`via`) and counted, and nothing else.
 */
import { createPublicClient, pictureUrl, PublicApiError, type HeldSession, type ListOptions, type PublicClient, type PublicConfig, type PublicFilter } from "@adminiumjs/public-client";

import { AdminiumAfter } from "./after-door.ts";
import { legalAnswerOf, versionToSend, withLegal, type LegalAnswer, type ServedLegal } from "./legal-texts.ts";
import type { AfterPort } from "./after-port.ts";
import { ADD_ON_REFS, KEYS, linkRefs, shopRefs, type LinkRefs, type ShopRefs } from "./refs.ts";
import { browserKey, KEYS as BROWSER_KEYS } from "../browser-keys.ts";
import { readPages, type PageEntry, type PagesAt, type ServedPage } from "./pages-read.ts";
import type { SkinId } from "./looks/ids.ts";
import { checkTarget } from "./skin/routes.ts";
import { LOOK_COLUMNS, PICTURE_COLUMNS, PICTURES } from "./theme.ts";
import { countryCode } from "../address.ts";
import { isShippedTag, type ShippedTag } from "../i18n/locales.ts";
import { levelsOf, myPointsOf, promised, rewardsOf, rulesOf, shownRules } from "../points.ts";
import { taxModeOf } from "../vat.ts";
import { modeOf, reviewsSource, takenOf, type RvOpen, type RvSource, type RvSent, type RvTaken } from "../reviews-module/index.ts";
import {
  ShopError,
  type Applied,
  type Category,
  type Id,
  type NewsSaid,
  type OptionValue,
  type OrderBody,
  type OrderKind,
  type PayMethod,
  type PointsDoor,
  type PayOffer,
  type PayState,
  type Picture,
  type Placed,
  type Posting,
  type Product,
  type ProductDetail,
  type ProductPage,
  type ProductQuery,
  type Quote,
  type Refused,
  type Reviews,
  type Row,
  type ShopBase,
  type ShopConfig,
  type ShopFeatures,
  type ShopPayments,
  type ShopPort,
  type ShopSettings,
  type ShopSurface,
  type SortKey,
  type SurfaceGate,
  type Spec,
  type StockWord,
  type Variant,
  type WithdrawalReceipt,
  type WithdrawalValues,
} from "./port.ts";

export interface ShopServed {
  baseUrl: string;
  publishableKey: string;
  tables?: Record<string, string>;
  publicKeys?: Record<string, string>;
  /** The app's own settings, as `surface-config.json` serves them (its shipping days, its cut-off). */
  settings?: Record<string, unknown>;
  /** The write token of someone who manages payments, rehearsing the checkout here. Absent for anyone else. */
  rehearsalToken?: string;
  /** The add-ons installed for the app, as `surface-config.json` lists them. */
  addOns?: Record<string, { present?: boolean }>;
  /** This install's own skin package, as `surface-config.json` hands it: read by the skin kit, never here (`skin/kit.tsx`). */
  skin?: unknown;
  /**
   * One of the shop's built-in looks, by id, as a preview or throwaway server names it in `surface-config.json` (plan
   * 86 K2): worn for this page load instead of the owner's choice, stored nowhere. A skin package still draws over it.
   */
  look?: SkinId;
  /** The customer surface the page is on, as the config names it (Adminium 0.3.83); absent: the one shop, open to all. */
  surface?: ShopSurface;
  /** What the install takes of the legal texts (Adminium 0.3.86, `legal`); absent: it takes no version. */
  legal?: ServedLegal;
  /**
   * Where this install's live Landing pages are read (`_pages/`, two paths on the shop's host), while Adminium serves
   * any to it: a Landing pages add-on attached and on, on a surface open to everyone (0.3.91). Absent: no pages.
   */
  pages?: PagesAt;
}

export interface ShopDoorOptions {
  /** Test seam; `globalThis.fetch` otherwise. */
  fetch?: typeof fetch;
  /** Test seam: the human check, as the client takes it. */
  humanCheck?: boolean | { refs?: readonly string[]; claim?: boolean };
}

const PAGE = 100;

/** Where a client's session is kept for the tab, so a reload stays signed in. */
const sessionSlot = (purpose: string) => browserKey(`${BROWSER_KEYS.sessionPrefix}${purpose}`);

function keptSession(purpose: string): HeldSession | undefined {
  try {
    const raw = typeof sessionStorage === "undefined" ? null : sessionStorage.getItem(sessionSlot(purpose));
    if (raw === null) return undefined;
    const held = JSON.parse(raw) as HeldSession;
    return typeof held?.token === "string" && typeof held.expiresAt === "number" ? held : undefined;
  } catch {
    return undefined;
  }
}

function keepSession(purpose: string, session: HeldSession | null): void {
  try {
    if (typeof sessionStorage === "undefined") return;
    if (session === null) sessionStorage.removeItem(sessionSlot(purpose));
    else sessionStorage.setItem(sessionSlot(purpose), JSON.stringify(session));
  } catch {
    // not kept: the session lasts until the page goes
  }
}

// ── reading a row ───────────────────────────────────────────────────────────

const text = (value: unknown): string | null => (value === null || value === undefined || value === "" ? null : String(value));
const num = (value: unknown): number | null => (value === null || value === undefined || value === "" || Number.isNaN(Number(value)) ? null : Number(value));
/** A yes/no as every engine answers it (SQLite and MySQL may say 0 and 1). */
const yes = (value: unknown): boolean => value === true || value === 1 || value === "1" || value === "true";
const id = (value: unknown): Id | null => (value === null || value === undefined || value === "" ? null : (value as Id));
/** Money as Adminium sent it, as decimal text. */
const amount = (value: unknown): string => (value === null || value === undefined || value === "" ? "0" : String(value));
const byPosition = (a: { position: number; id: Id }, b: { position: number; id: Id }) => a.position - b.position || Number(a.id) - Number(b.id);

/** JSON a column holds, whether the engine sent it parsed or as text. */
function json(value: unknown): unknown {
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return null;
  }
}

function specs(value: unknown): Spec[] {
  const raw = json(value);
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((row): Spec[] => {
    if (Array.isArray(row) && row.length >= 2) return [[String(row[0]), String(row[1])]];
    if (row !== null && typeof row === "object") {
      const r = row as Record<string, unknown>;
      const k = r["label"] ?? r["name"] ?? r["k"];
      const v = r["value"] ?? r["v"];
      if (k !== undefined && v !== undefined) return [[String(k), String(v)]];
    }
    return [];
  });
}

export function productOf(row: Row): Product {
  return {
    id: row["id"] as Id,
    name: String(row["name"] ?? ""),
    slug: String(row["slug"] ?? ""),
    categoryId: id(row["category_id"]),
    categoryName: String(row["category_name"] ?? ""),
    price: amount(row["price"]),
    blurb: text(row["blurb"]),
    description: text(row["description"]),
    specs: specs(row["specs"]),
    sizeGuideId: id(row["size_guide_id"]),
    sizeName: text(row["size_name"]),
    featured: yes(row["featured"]),
    newUntil: text(row["new_until"])?.slice(0, 10) ?? null,
    createdAt: text(row["created_at"]),
    variantsCount: num(row["variants_count"]) ?? 0,
    lettering: letteringOf(row),
  };
}

/** A product's words rule: taken while it takes words with a limit above none (`lettering_max`, Adminium's). */
function letteringOf(row: Row): Product["lettering"] {
  // Adminium's own figure; a row that has none yet (the demo's sample) reads the limit it is worked out from.
  const max = num(row["lettering_max"]) ?? num(row["lettering_limit"]) ?? 0;
  if (!yes(row["takes_lettering"]) || max <= 0) return null;
  return { max, prompt: text(row["lettering_prompt"]), hint: text(row["lettering_hint"]) };
}

export function variantOf(row: Row): Variant {
  return {
    id: row["id"] as Id,
    productId: row["product_id"] as Id,
    colourId: id(row["colour_id"]),
    sizeId: id(row["size_id"]),
    colourCode: text(row["colour_code"]),
    sizeCode: text(row["size_code"]),
    colourLabel: text(row["colour_label"]),
    sizeLabel: text(row["size_label"]),
    sku: String(row["sku"] ?? ""),
    priceDelta: amount(row["price_delta"]),
    price: amount(row["price"]),
    soldOut: yes(row["sold_out"]),
  };
}

export const optionOf = (row: Row): OptionValue => ({
  id: row["id"] as Id,
  productId: row["product_id"] as Id,
  kind: row["kind"] === "size" ? "size" : "colour",
  code: String(row["code"] ?? ""),
  label: String(row["label"] ?? ""),
  hex: text(row["hex"]),
  position: num(row["position"]) ?? 0,
});

export const categoryOf = (row: Row): Category => ({
  id: row["id"] as Id,
  name: String(row["name"] ?? ""),
  slug: String(row["slug"] ?? ""),
  icon: text(row["icon"]),
  position: num(row["position"]) ?? 0,
  count: num(row["products_count"]) ?? 0,
  pictureUrl: null,
});

export function settingsOf(row: Row): ShopSettings {
  return {
    name: String(row["shop_name"] ?? ""),
    email: text(row["email"]),
    phone: text(row["phone"]),
    addressLine1: text(row["address_line1"]),
    addressLine2: text(row["address_line2"]),
    city: text(row["city"]),
    stateCode: text(row["state_code"]),
    zip: text(row["zip"]),
    takingOrders: row["taking_orders"] === undefined || row["taking_orders"] === null ? true : yes(row["taking_orders"]),
    emailOptional: yes(row["email_optional"]),
    payHoldMinutes: num(row["pay_hold_minutes"]),
    transferOn: yes(row["transfer_on"]),
    transferDays: num(row["transfer_days"]),
    returnDays: num(row["return_days"]),
    refundShippingFaulty: yes(row["refund_shipping_faulty"]),
    maxPieces: num(row["max_pieces"]),
    promises: [row["promise_1"], row["promise_2"], row["promise_3"]].map(text).filter((p): p is string => p !== null),
    about: text(row["about"]),
    privacy: text(row["privacy"]),
    terms: text(row["terms"]),
    euOn: yes(row["eu_on"]),
    legalNotice: text(row["legal_notice"]),
    shippingText: text(row["shipping_text"]),
    returnsText: text(row["returns_text"]),
    withdrawalInfo: text(row["withdrawal_info"]),
    reviewLink: text(row["review_link"]),
    // A row a release behind has no switch: its reviews show, as they did.
    reviewsOn: yes(row["reviews_on"]),
    reviewsPublic: row["reviews_public"] === undefined || row["reviews_public"] === null ? true : yes(row["reviews_public"]),
    reviewsPublish: modeOf(row["reviews_publish"]),
    logoUrl: null,
    tabIconUrl: null,
    homeTitle: text(row["home_title"]),
    homeSub: text(row["home_sub"]),
    shopLanguage: isShippedTag(text(row["shop_language"])) ? (text(row["shop_language"]) as ShippedTag) : null,
    announcement: { on: yes(row["announcement_on"]), text: text(row["announcement_text"])?.slice(0, 200) ?? null, link: checkTarget(text(row["announcement_link"])) },
    skin: text(row["skin"]),
    // The owner's look, unread (`theme.ts`): only the columns the row has, so an install a release behind reads as empty.
    look: Object.fromEntries(LOOK_COLUMNS.filter((column) => Object.hasOwn(row, column)).map((column) => [column, row[column]])),
    heroPictureUrl: null,
    storyPictureUrl: null,
    homeCountry: countryCode(row["home_country"]) || "US",
    taxMode: taxModeOf(row["tax_mode"]),
    vatRate: text(row["vat_rate"]),
  };
}

/** The base rows as the public API answers them. */
export interface BaseRows {
  settings: Row[];
  categories: Row[];
  regions: Row[];
  zones: Row[];
  services: Row[];
  offers: Row[];
  closures: Row[];
  giftAmounts: Row[];
  sizeGuides: Row[];
  options: Row[];
}


/** `van`: whether the shop's own van can take an order now (Deliveries is there); its services are not offered otherwise. */
export function baseFrom(all: BaseRows, van = false): ShopBase {
  const offered = (row: Row) => van || !yes(row["own_van"]);
  const rows: BaseRows = { ...all, services: all.services.filter(offered), offers: all.offers.filter(offered) };
  const strings = (value: unknown): string[] => (Array.isArray(json(value)) ? (json(value) as unknown[]).map(String) : []);
  const settings = settingsOf(rows.settings[0] ?? {});
  return {
    settings,
    categories: rows.categories.map(categoryOf).sort(byPosition),
    regions: rows.regions
      .map((r) => ({ id: r["id"] as Id, code: String(r["code"] ?? ""), name: String(r["name"] ?? ""), zoneId: id(r["zone_id"]), taxRate: amount(r["tax_rate"]), country: countryCode(r["country"]) || settings.homeCountry }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    zones: rows.zones.map((z) => ({ id: z["id"] as Id, code: String(z["code"] ?? ""), label: String(z["label"] ?? "") })),
    services: rows.services.map((s) => ({ id: s["id"] as Id, code: String(s["code"] ?? ""), label: String(s["label"] ?? ""), transitMin: num(s["transit_min"]), transitMax: num(s["transit_max"]), position: num(s["position"]) ?? 0 })).sort(byPosition),
    offers: rows.offers.map((o) => ({ id: o["id"] as Id, serviceId: o["service_id"] as Id, zoneId: o["zone_id"] as Id, price: amount(o["price"]), freeFrom: text(o["free_from"]), serviceLabel: String(o["service_label"] ?? ""), transitMin: num(o["transit_min"]), transitMax: num(o["transit_max"]), pickup: o["pickup"] === true || o["pickup"] === 1, pickupNote: text(o["pickup_note"]), emailOptional: o["email_optional"] === true || o["email_optional"] === 1, ownVan: yes(o["own_van"]) })),
    closures: rows.closures.map((c) => ({ id: c["id"] as Id, from: String(c["from_date"] ?? "").slice(0, 10), to: String(c["to_date"] ?? "").slice(0, 10), reason: text(c["reason"]) })),
    giftAmounts: rows.giftAmounts.map((g) => ({ id: g["id"] as Id, amount: amount(g["amount"]), position: num(g["position"]) ?? 0 })).sort(byPosition),
    sizeGuides: rows.sizeGuides.map((g) => ({
      id: g["id"] as Id,
      name: String(g["name"] ?? ""),
      columns: strings(g["columns_json"]),
      rows: (Array.isArray(json(g["rows_json"])) ? (json(g["rows_json"]) as unknown[]) : []).map((r) => (Array.isArray(r) ? r.map(String) : [])),
      note: text(g["note"]),
    })),
    facets: rows.options.map(optionOf).sort(byPosition),
  };
}

/** A product list's order, as the shopper's sort names it; the row's key always breaks a tie. */
export const SORT_ORDER: Record<SortKey, string> = {
  featured: "position.asc",
  newest: "created_at.desc",
  low: "price.asc",
  high: "price.desc",
  name: "name.asc",
};

/** The filters a shopper's query sends, on the list and through its variants. */
export function productFilters(query: ProductQuery): { where: PublicFilter | null; via: PublicFilter | null } {
  const where: PublicFilter[] = [];
  if (query.categoryId !== undefined && query.categoryId !== null) where.push({ column: "category_id", op: "eq", value: query.categoryId });
  if (query.priceMin !== undefined && query.priceMin !== null) where.push({ column: "price", op: "gte", value: Number(query.priceMin) });
  if (query.priceMax !== undefined && query.priceMax !== null) where.push({ column: "price", op: "lte", value: Number(query.priceMax) });
  if (query.featured === true) where.push({ column: "featured", op: "eq", value: true });
  const via: PublicFilter[] = [];
  if (query.colour) via.push({ column: "colour_code", op: "eq", value: query.colour });
  if (query.size) via.push({ column: "size_code", op: "eq", value: query.size });
  return { where: where.length === 0 ? null : { and: where }, via: via.length === 0 ? null : { and: via } };
}

/** The client's refusal as the pages read one. */
/** The public API's refusals for a customer surface's own reasons, and what the shop draws for each. */
export const SURFACE_REFUSALS: Readonly<Record<string, SurfaceGate>> = {
  SURFACE_SIGN_IN_REQUIRED: "sign-in",
  SURFACE_NOT_MEMBER: "not-member",
  SURFACE_CLOSED: "closed",
};

/** The address of a request, however it was asked for. */
function addressOf(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.href;
  return input.url;
}

/** What the shop hears of its surface from Adminium's answers. */
export interface SurfaceEars {
  /** A request refused for the surface's own reason. */
  refused(gate: SurfaceGate): void;
  /**
   * A sign-in link (or its code) for another customer surface, refused here having spent nothing
   * (`409 SURFACE_ELSEWHERE` of `/public/claim/link/verify`): that surface's address, where the same link opens.
   */
  elsewhere(home: string): void;
}

/**
 * The shop's fetch, listening for what Adminium says of the surface: a refusal for the surface's own reason (read
 * from the answer itself, so it is heard whatever the client makes of a code it does not know) and the address a
 * sign-in link for another surface is refused with. The answer goes on to the client untouched.
 */
export function listenForSurface(base: typeof fetch, ears: SurfaceEars): typeof fetch {
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const res = await base(input, init);
    try {
      const copy = typeof res.clone === "function" ? res.clone() : null;
      if (copy !== null && (res.status === 401 || res.status === 403)) {
        const body = (await copy.json()) as { error?: { code?: unknown } } | null;
        const code = body?.error?.code;
        const gate = typeof code === "string" ? SURFACE_REFUSALS[code] : undefined;
        if (gate !== undefined) ears.refused(gate);
      } else if (copy !== null && res.status === 409 && /\/public\/claim\/link\/verify(?:[?#]|$)/.test(addressOf(input))) {
        const body = (await copy.json()) as { error?: { code?: unknown; params?: { home?: unknown } } } | null;
        const home = body?.error?.params?.home;
        if (body?.error?.code === "SURFACE_ELSEWHERE" && typeof home === "string" && home !== "") ears.elsewhere(home);
      }
    } catch {
      // not an answer the shop can read: the client says what it was
    }
    return res;
  }) as typeof fetch;
}

export function refusalOf(error: unknown): Refused | null {
  if (!(error instanceof PublicApiError)) return null;
  const params = (error as unknown as { params?: Row }).params ?? {};
  const changed = error.priceChanged;
  // The client names the legal texts' refusals itself (`LEGAL_VERSION_MOVED`, `LEGAL_VERSION_FIXED`, 0.3.87).
  return {
    code: error.code,
    status: error.status,
    column: typeof params["column"] === "string" ? params["column"] : null,
    child: typeof params["child"] === "string" ? params["child"] : null,
    index: typeof params["index"] === "number" ? params["index"] : null,
    reason: typeof params["reason"] === "string" ? params["reason"] : null,
    changed: changed === null ? null : { total: changed.total, lines: (changed.lines["order_lines"] ?? []).map((line) => line.data) },
    retryAfter: error.retryAfterSeconds,
    params,
  };
}

/** Runs a call, turning Adminium's refusal into a `ShopError` the pages read. */
export async function answer<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    const refused = refusalOf(error);
    if (refused !== null) throw new ShopError(refused, (error as Error).message);
    throw error;
  }
}

function quoteFrom(reply: { data: Row; children: Record<string, { data: Row }[]>; applied?: Applied[]; postings?: Posting[]; payment?: { amount: string; due: string } | null }): Quote {
  return {
    order: reply.data,
    lines: (reply.children["order_lines"] ?? []).map((l) => l.data),
    gifts: (reply.children["gift_lines"] ?? []).map((l) => l.data),
    applied: reply.applied ?? [],
    postings: reply.postings ?? [],
    payment: reply.payment ?? null,
  };
}

/**
 * The place-order door for an order of this kind, paid this way; goods collected at the shop have a door of their own,
 * and a guest's goods with no e-mail address (online only) one more each.
 */
export function placeRef(refs: ShopRefs, kind: OrderKind, pay: PayMethod, pickup = false, noEmail = false): string {
  if (kind === "goods" && pay === "online" && noEmail) return pickup ? refs.placePickupNoEmail : refs.placeGoodsNoEmail;
  if (kind === "goods" && pickup) return pay === "online" ? refs.placePickupOnline : refs.placePickupTransfer;
  if (kind === "goods") return pay === "online" ? refs.placeGoodsOnline : refs.placeGoodsTransfer;
  return pay === "online" ? refs.placeGiftOnline : refs.placeGiftTransfer;
}

/**
 * The door an order goes through, and the values it sends: `pickup` and `no_email` choose the door and are never sent,
 * as the door sets the one itself and the other is no column at all.
 */
function doorFor(refs: ShopRefs, kind: OrderKind, pay: PayMethod, body: OrderBody): { ref: string; values: Row } {
  const { pickup, no_email: noEmail, ...values } = body.values;
  return { ref: placeRef(refs, kind, pay, pickup === true, noEmail === true), values };
}

export class AdminiumShop implements ShopPort {
  readonly served: ShopServed;
  readonly refs: ShopRefs;
  readonly linkRefs: LinkRefs;
  private readonly fetchImpl: typeof fetch;
  /** The shop's own key: the catalogue, placing an order, and the customer's sign-in. */
  readonly client: PublicClient;
  /** The order's own link key: the session a link opens is held here. Null where Adminium serves none. */
  readonly linkClient: PublicClient | null;
  private config$: Promise<PublicConfig> | null = null;
  private afterDoor: AfterPort | null = null;
  /** Who is told of a refusal for the surface's own reason. */
  private refused: ((gate: SurfaceGate) => void) | null = null;
  /** Where the last sign-in link or code said it opens, when that is another surface; taken once. */
  private readonly said: { elsewhere: string | null } = { elsewhere: null };

  constructor(served: ShopServed, options: ShopDoorOptions = {}) {
    this.served = served;
    this.refs = shopRefs(served.tables);
    this.linkRefs = linkRefs(served.tables);
    // Every answer is listened to for what it says of the surface, before the client reads it.
    this.fetchImpl = listenForSurface(options.fetch ?? ((...args: Parameters<typeof fetch>) => globalThis.fetch(...args)), {
      refused: (gate) => this.refused?.(gate),
      elsewhere: (home) => {
        this.said.elsewhere = home;
      },
    });
    const make = (publishableKey: string, humanCheck: ShopDoorOptions["humanCheck"], purpose: string) => {
      const held = keptSession(purpose);
      return createPublicClient({
        baseUrl: served.baseUrl,
        publishableKey,
        fetch: this.fetchImpl,
        ...(humanCheck === undefined ? {} : { humanCheck }),
        ...(held === undefined ? {} : { session: held }),
        ...(served.rehearsalToken === undefined ? {} : { csrfToken: served.rehearsalToken }),
        onSessionChange: (session: HeldSession | null) => keepSession(purpose, session),
      } as Parameters<typeof createPublicClient>[0]);
    };
    // Placing an order, the two forms and signing in ask the human check: solved before they are sent.
    const r = this.refs;
    const asks = [r.placeGoodsOnline, r.placeGiftOnline, r.placeGoodsTransfer, r.placeGiftTransfer, r.enquiries, r.news, r.withdrawals];
    const client = make(served.publishableKey, options.humanCheck ?? { refs: asks, claim: true }, "customer");
    if (client === null) throw new Error("The shop's key could not be used.");
    this.client = client;
    const linkKey = served.publicKeys?.[KEYS.link];
    // Starting a payment always owes a visitor's key the human check, so this key must be able to answer it.
    this.linkClient = linkKey === undefined ? null : make(linkKey, options.humanCheck ?? {}, KEYS.link);
  }

  private clientConfig(): Promise<PublicConfig> {
    this.config$ ??= this.client.config().catch((error: unknown) => {
      this.config$ = null;
      throw error;
    });
    return this.config$;
  }

  /**
   * A read sent as it is, through a client's key and session: the words the
   * client does not send yet (`via`, a count). Refusals come back as the
   * client's own errors.
   */
  async raw<T>(client: PublicClient, key: string, path: string, init: RequestInit = {}): Promise<T> {
    return (await (await this.sent(client, key, path, init)).json().catch(() => null)) as T;
  }

  /** A file only the key and the session are given, with the name the server gave it (`name` where it gave none). */
  async file(client: PublicClient, key: string, path: string, name: string): Promise<{ blob: Blob; name: string }> {
    const res = await this.sent(client, key, path);
    const given = /filename="([^"]+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1];
    let said = name;
    try {
      if (given !== undefined) said = decodeURIComponent(given);
    } catch {
      said = given!;
    }
    return { blob: await res.blob(), name: said };
  }

  /** The answer to a request with the key and the session on it; a refusal is thrown as the client's own error. */
  private async sent(client: PublicClient, key: string, path: string, init: RequestInit = {}): Promise<Response> {
    const session = client.session();
    const headers: Record<string, string> = {
      authorization: `Bearer ${key}`,
      ...(init.body === undefined ? {} : { "content-type": "application/json" }),
      ...(session === null ? {} : { "x-adminium-public-session": session.token }),
      ...(init.method !== undefined && init.method !== "GET" && this.served.rehearsalToken !== undefined ? { "x-adminium-csrf": this.served.rehearsalToken } : {}),
    };
    let res: Response;
    try {
      res = await this.fetchImpl(`${this.served.baseUrl}${path}`, { ...init, headers });
    } catch (cause) {
      throw new PublicApiError("PUBLIC_NETWORK_UNAVAILABLE", 0, `could not reach ${this.served.baseUrl}: ${String(cause)}`, undefined, {});
    }
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { error?: { code?: string; message?: string; params?: Row; details?: Row } } | null;
      const err = body?.error ?? {};
      const retry = Number(res.headers.get("retry-after"));
      throw new PublicApiError((err.code ?? "PUBLIC_QUERY_REFUSED") as never, res.status, err.message ?? "refused", Number.isFinite(retry) && retry > 0 ? retry : undefined, err.params ?? err.details ?? {});
    }
    return res;
  }

  /** A page as large as the entry allows (its config's `limit`: 60 states, 48 products…), never more. */
  async pageSize(ref: string): Promise<number> {
    const config = await this.clientConfig().catch(() => null);
    const most = (config?.refs[ref] as { limit?: number } | undefined)?.limit;
    return typeof most === "number" && most > 0 ? Math.min(PAGE, most) : PAGE;
  }

  private async all(ref: string, options: ListOptions = {}): Promise<Row[]> {
    const rows: Row[] = [];
    // Adminium pages by cursor only when a cursor is sent: the first page asks with an empty one, or the reply is
    // an offset page with no next, and a table past one page (110 size options) was read only to its first.
    let cursor = "";
    const limit = await this.pageSize(ref);
    for (let i = 0; i < 20; i += 1) {
      const page = await this.client.list<Row>(ref, { ...options, limit, cursor });
      rows.push(...page.data);
      const next = page.cursor?.next ?? null;
      if (next === null || next === "" || page.data.length === 0) break;
      cursor = next;
    }
    return rows;
  }

  config(): Promise<ShopConfig> {
    return answer(async () => {
      const config = await this.clientConfig();
      return { timezone: config.timezone, currency: config.currency, now: (config as { now?: string }).now ?? null };
    });
  }

  base(): Promise<ShopBase> {
    return answer(async () => {
      const r = this.refs;
      const [settings, categories, regions, zones, services, offers, closures, giftAmounts, sizeGuides, options] = await Promise.all(
        [r.settings, r.categories, r.regions, r.zones, r.services, r.offers, r.closures, r.giftAmounts, r.sizeGuides, r.options].map((ref) => this.all(ref)),
      );
      const base = baseFrom({ settings: settings!, categories: categories!, regions: regions!, zones: zones!, services: services!, offers: offers!, closures: closures!, giftAmounts: giftAmounts!, sizeGuides: sizeGuides!, options: options! }, this.features().deliveries);
      // The logo is served like a product's picture: its address needs the shop's config, so it is set here, not in settingsOf.
      const row = settings![0];
      if (row !== undefined && text(row["logo"]) !== null) {
        const config = await this.clientConfig();
        base.settings.logoUrl = pictureUrl(this.served.baseUrl, config, r.settings, String(row["id"]), "logo", row["logo"]);
      }
      if (row !== undefined && text(row["tab_icon"]) !== null) {
        const config = await this.clientConfig();
        base.settings.tabIconUrl = pictureUrl(this.served.baseUrl, config, r.settings, String(row["id"]), "tab_icon", row["tab_icon"]);
      }
      // The home page's hero and story pictures (the theme layer's), served the same way.
      for (const slot of PICTURES) {
        const column = PICTURE_COLUMNS[slot].file;
        if (row === undefined || text(row[column]) === null) continue;
        const url = pictureUrl(this.served.baseUrl, await this.clientConfig(), r.settings, String(row["id"]), column, row[column]);
        if (slot === "hero") base.settings.heroPictureUrl = url;
        else base.settings.storyPictureUrl = url;
      }
      // A category's tile photo, served the same way.
      const pictured = categories!.filter((c) => text(c["picture"]) !== null);
      if (pictured.length > 0) {
        const config = await this.clientConfig();
        for (const c of pictured) {
          const held = base.categories.find((k) => String(k.id) === String(c["id"]));
          if (held !== undefined) held.pictureUrl = pictureUrl(this.served.baseUrl, config, r.categories, String(c["id"]), "picture", c["picture"]);
        }
      }
      return withLegal(base, await this.legalTexts());
    });
  }

  /**
   * Adminium's legal texts for this install (0.3.86, `GET /public/legal`, open on every surface): the newest published
   * version, its texts and the business. Null where Adminium keeps none for the shop (an older Adminium, a read that
   * failed): the shop then shows its own settings texts. Read once a page; `fresh` reads again.
   */
  private legalTexts(fresh = false): Promise<LegalAnswer | null> {
    if (fresh || this.legal$ === null) {
      this.legal$ = this.client.legal().then((texts) => legalAnswerOf({ data: texts }), () => null);
    }
    return this.legal$;
  }
  private legal$: Promise<LegalAnswer | null> | null = null;

  async rereadLegal(base: ShopBase): Promise<ShopBase> {
    return withLegal(base, await this.legalTexts(true));
  }

  /**
   * Where this order's door sends the version of the legal texts the shopper was shown, and which: only where the
   * install's own config says it takes one (`legal-texts.ts`), and only while a version was shown.
   */
  private async legalVersionFor(ref: string): Promise<{ column: string; value: string } | null> {
    const shown = (await this.legalTexts())?.version ?? null;
    if (shown === null) return null;
    if (this.served.legal !== undefined) return versionToSend(shown, this.served.legal, ref, null);
    // A build of its own (no `surface-config.json`): the key's `/public/config`, by the door's ref.
    const config = await this.clientConfig().catch(() => null);
    const byRef = config?.legal?.legalVersion ?? null;
    return versionToSend(shown, null, ref, byRef);
  }

  products(query: ProductQuery): Promise<ProductPage> {
    return answer(async () => {
      const { where, via } = productFilters(query);
      const p = new URLSearchParams();
      if (where !== null) p.set("where", JSON.stringify(where));
      if (via !== null) p.set("via", JSON.stringify(via));
      const q = (query.q ?? "").trim();
      if (q.length >= 2) p.set("q", q);
      p.set("order", SORT_ORDER[query.sort ?? "featured"]);
      p.set("limit", String(query.limit ?? 12));
      // Always a cursor, empty for the first page: without one Adminium answers an offset page with no next, and
      // the listing never offers more than its first page.
      p.set("cursor", query.cursor ?? "");
      const reply = await this.raw<{ data: Row[]; cursor?: { next: string | null }; count?: { rows: number; atLeast: boolean } }>(this.client, this.served.publishableKey, `/api/v1/public/records/${this.refs.products}?${p.toString()}`);
      return { products: reply.data.map(productOf), next: reply.cursor?.next ?? null, count: reply.count ?? null };
    });
  }

  /**
   * Every product row, read through `raw`. This entry answers with a `count`,
   * and the client (through 0.3.70) then takes the whole reply for one row and
   * loses every id, so products are never read with `client.list`.
   */
  async allProducts(): Promise<Row[]> {
    const limit = await this.pageSize(this.refs.products);
    const rows: Row[] = [];
    let cursor = "";
    for (let i = 0; i < 20; i += 1) {
      // An empty cursor asks for the first page by cursor, so the reply names the next (see `all`).
      const p = new URLSearchParams({ limit: String(limit), cursor });
      const reply: { data: Row[]; cursor?: { next: string | null } } = await this.raw(this.client, this.served.publishableKey, `/api/v1/public/records/${this.refs.products}?${p.toString()}`);
      rows.push(...reply.data);
      const next = reply.cursor?.next ?? null;
      if (next === null || next === "" || reply.data.length === 0) break;
      cursor = next;
    }
    return rows;
  }

  productBySlug(slug: string): Promise<Product | null> {
    return answer(async () => {
      const p = new URLSearchParams({ where: JSON.stringify({ column: "slug", op: "eq", value: slug }), limit: "1" });
      const reply = await this.raw<{ data: Row[] }>(this.client, this.served.publishableKey, `/api/v1/public/records/${this.refs.products}?${p.toString()}`);
      const row = reply.data[0];
      return row === undefined ? null : productOf(row);
    });
  }

  detail(productId: Id): Promise<ProductDetail> {
    return answer(async () => {
      const where: PublicFilter = { column: "product_id", op: "eq", value: productId };
      const [variants, options, pictures, config] = await Promise.all([this.all(this.refs.variants, { where }), this.all(this.refs.options, { where }), this.all(this.refs.pictures, { where }), this.clientConfig()]);
      return {
        variants: variants.map(variantOf),
        options: options.map(optionOf).sort(byPosition),
        pictures: this.picturesFrom(pictures, config),
      };
    });
  }

  variantsByIds(ids: readonly Id[]): Promise<Variant[]> {
    return answer(async () => {
      const out: Variant[] = [];
      const unique = [...new Set(ids.map(String))];
      for (let i = 0; i < unique.length; i += 50) {
        out.push(...(await this.all(this.refs.variants, { where: { column: "id", op: "in", value: unique.slice(i, i + 50) } })).map(variantOf));
      }
      return out;
    });
  }

  variantsOf(productIds: readonly Id[]): Promise<Variant[]> {
    return answer(async () => {
      const out: Variant[] = [];
      const unique = [...new Set(productIds.map(String))];
      for (let i = 0; i < unique.length; i += 50) {
        out.push(...(await this.all(this.refs.variants, { where: { column: "product_id", op: "in", value: unique.slice(i, i + 50) } })).map(variantOf));
      }
      return out;
    });
  }

  /** Picture rows as the shop shows them: in their order, each with the address it loads from. */
  private picturesFrom(rows: Row[], config: PublicConfig): Picture[] {
    return rows
      .map((row) => ({ row, position: num(row["position"]) ?? 0 }))
      .sort((a, b) => a.position - b.position)
      .map(({ row }): Picture => ({
        id: row["id"] as Id,
        productId: row["product_id"] as Id,
        colourId: id(row["colour_id"]),
        url: pictureUrl(this.served.baseUrl, config, this.refs.pictures, String(row["id"]), "picture", row["picture"]),
        alt: text(row["alt"]),
      }));
  }

  picturesOf(productIds: readonly Id[]): Promise<Picture[]> {
    return answer(async () => {
      const rows: Row[] = [];
      const unique = [...new Set(productIds.map(String))];
      for (let i = 0; i < unique.length; i += 50) {
        rows.push(...(await this.all(this.refs.pictures, { where: { column: "product_id", op: "in", value: unique.slice(i, i + 50) } })));
      }
      return rows.length === 0 ? [] : this.picturesFrom(rows, await this.clientConfig());
    });
  }

  coloursOf(productIds: readonly Id[]): Promise<OptionValue[]> {
    return answer(async () => {
      const out: OptionValue[] = [];
      const unique = [...new Set(productIds.map(String))];
      for (let i = 0; i < unique.length; i += 50) {
        const rows = await this.all(this.refs.options, { where: { column: "product_id", op: "in", value: unique.slice(i, i + 50) } });
        out.push(...rows.map(optionOf).filter((o) => o.kind === "colour"));
      }
      return out.sort(byPosition);
    });
  }

  stock(variantIds: readonly Id[]): Promise<Record<string, StockWord>> {
    return answer(async () => {
      const out: Record<string, StockWord> = {};
      const unique = [...new Set(variantIds.map(String))];
      for (let i = 0; i < unique.length; i += 60) {
        const rows = (await this.client.parentAvailability(this.refs.stock, { under: unique.slice(i, i + 60) })) as unknown as { id: Id; state: string; left?: number | string }[];
        for (const row of rows) {
          const state = row.state === "out" || row.state === "low" ? row.state : "in";
          out[String(row.id)] = { state, left: row.left === undefined || row.left === null ? null : Number(row.left) };
        }
      }
      return out;
    });
  }

  reviews(productId: Id): Promise<Reviews | null> {
    return answer(async () => {
      try {
        const where: PublicFilter = { column: "about_key", op: "eq", value: String(productId) };
        const [totals, list] = await Promise.all([
          this.client.list<Row>(ADD_ON_REFS.reviewTotals, { where, limit: 10 }),
          this.client.list<Row>(ADD_ON_REFS.reviews, { where, order: "submitted_at.desc", limit: 20 }),
        ]);
        const row = totals.data.find((t) => String(t["about_table"] ?? "").endsWith("products")) ?? totals.data[0];
        const count = num(row?.["count"]) ?? 0;
        return {
          count,
          sum: num(row?.["sum"]) ?? 0,
          bars: [5, 4, 3, 2, 1].map((n) => num(row?.[`c${n}`]) ?? 0) as Reviews["bars"],
          list: list.data.map((r) => ({ id: r["id"] as Id, stars: num(r["stars"]) ?? 0, title: text(r["title"]), body: text(r["body"]), name: text(r["shown_name"]), at: text(r["submitted_at"]) })),
        };
      } catch (error) {
        // Reviews off, or Forms not there: the page shows no reviews at all.
        if (error instanceof PublicApiError && (error.status === 404 || error.code === "PUBLIC_SWITCHED_OFF")) return null;
        throw error;
      }
    });
  }

  private reviewSource$: RvSource | null = null;

  reviewSource(): RvSource {
    this.reviewSource$ ??= reviewsSource((path) => this.raw(this.client, this.served.publishableKey, path), { reviews: ADD_ON_REFS.reviews, totals: ADD_ON_REFS.reviewTotals }, "products");
    return this.reviewSource$;
  }

  readReviewLink(token: string): Promise<RvOpen> {
    return answer(async () => (await this.raw<{ data: RvOpen }>(this.client, this.served.publishableKey, "/api/v1/public/review-link", { method: "POST", body: JSON.stringify({ token }) })).data);
  }

  /** A review sent through the mail's link: what Adminium did with it (on the site now, or waiting; never why). */
  sendReviewLink(token: string, review: RvSent): Promise<RvTaken> {
    return answer(async () => takenOf(await this.raw(this.client, this.served.publishableKey, "/api/v1/public/review-link/take", { method: "POST", body: JSON.stringify({ token, stars: review.stars, ...(review.title === null ? {} : { title: review.title }), body: review.body }) })));
  }

  quote(kind: OrderKind, pay: PayMethod, body: OrderBody): Promise<Quote> {
    const { ref, values } = doorFor(this.refs, kind, pay, body);
    return answer(async () => quoteFrom(await this.client.quote<Row>(ref, { values, children: body.children as never })));
  }

  place(kind: OrderKind, pay: PayMethod, body: OrderBody, clientKey: string, expectTotal: string): Promise<Placed> {
    const { ref, values } = doorFor(this.refs, kind, pay, body);
    return answer(async () => {
      // The legal texts the shopper was shown, where this install takes their version (Adminium 0.3.86).
      const legal = await this.legalVersionFor(ref);
      const made = await this.client.createTree<Row>(ref, {
        // And how points count, as the page said it: an order without an address is nobody's, and its door takes none.
        values: { ...values, client_key: clientKey, ...(legal === null ? {} : { [legal.column]: legal.value }), ...(values["email"] === undefined ? {} : this.promise) },
        children: body.children as never,
        expect: { total: expectTotal },
      });
      // The order's own link, a session on it already open: its page needs no claim.
      if (made.link !== null && this.linkClient !== null && made.link.session !== null && made.link.expiresAt !== null) {
        this.linkClient.adoptSession({ token: made.link.session, expiresAt: made.link.expiresAt, level: "verified" });
      }
      return {
        ...quoteFrom({ data: made.data, children: made.children, applied: made.applied, postings: [], payment: made.payment }),
        replayed: made.replayed,
        link: made.link === null ? null : { token: made.link.token },
        payUrl: made.payUrl ?? null,
      };
    });
  }

  payments(): ShopPayments {
    const refs = { link: this.linkRefs.order, mine: this.refs.myOrders };
    const through = (via: "link" | "mine") => {
      const client = via === "link" ? this.linkClient : this.client;
      if (client === null) throw new Error("This shop has no key for an order's own link.");
      return client;
    };
    return {
      available: async (): Promise<PayOffer> => {
        try {
          const said = await this.client.payments.available();
          return { online: said.online === true, test: said.test === true };
        } catch {
          return { online: false, test: false };
        }
      },
      start: (via, orderId) => answer(async () => (await through(via).payments.start(refs[via], String(orderId))).payUrl),
      state: (via, orderId) => answer(async (): Promise<PayState> => (await through(via).payments.state(refs[via], String(orderId))).state),
      covered: (via, orderId) => answer(() => through(via).update<Row>(refs[via], String(orderId), { status: "paid" })),
    };
  }

  restock(variantId: Id): Promise<void> {
    return answer(async () => {
      await this.client.create(this.refs.restock, { variant_id: variantId, language: documentLanguage() });
    });
  }

  newsSignup(email: string, language: string, clientKey: string): Promise<NewsSaid> {
    return answer(async () => {
      const row = await this.client.create<Row>(this.refs.news, { email, language, news: true, client_key: clientKey });
      // A yes sent and stored off is held for the click in Adminium's confirm mail (`NEWS_TICK.confirm`).
      return { waiting: row["news"] === false || row["news"] === 0 };
    });
  }

  enquiry(values: Row, clientKey: string): Promise<void> {
    return answer(async () => {
      await this.client.create(this.refs.enquiries, { ...values, client_key: clientKey });
    });
  }

  withdraw(values: WithdrawalValues, clientKey: string): Promise<WithdrawalReceipt> {
    return answer(async () => {
      const row = await this.client.create<Row>(this.refs.withdrawals, { ...values, client_key: clientKey });
      return { number: text(row["number"]), receivedAt: text(row["received_at"]) };
    });
  }

  /** How points count, as it was last read for the page; null where the shop's orders take no such word. */
  private promise: Record<string, unknown> | null = null;

  /** Offers & gift cards' points for the signed-in customer. */
  points(): PointsDoor {
    const a = ADD_ON_REFS;
    return {
      program: async () => {
        try {
          const refs = (await this.clientConfig()).refs;
          // Offers brings its entries to the shop's key while it is in use for the app (those for a signed-in customer
          // alone are not named to a visitor, so the ones anybody may know of are looked for).
          if (![a.pointsRewards, a.pointsLots, this.refs.pointsRules].every((ref) => ref in refs)) return null;
          this.promise = null;
          const kept = (await this.all(this.refs.pointsRules))[0];
          const carried = rulesOf(kept);
          if (carried === null) return null;
          // The rate as Offers shows it now, not as a desk last carried it; an Offers from before it showed it has no such entry.
          const shown = a.pointsSettings in refs ? (await this.all(a.pointsSettings))[0] : null;
          const rules = shown === null ? carried : shownRules(shown);
          if (rules === null) return null;
          if (shown != null && Number(kept?.["points_rated"] ?? 0) === 1) this.promise = promised(shown);
          const [levels, rewards] = await Promise.all([this.all(a.pointsLevels), this.all(a.pointsRewards)]);
          return { rules, levels: levelsOf(levels), rewards: rewardsOf(rewards) };
        } catch {
          return null;
        }
      },
      mine: (program, today) =>
        answer(async () => {
          const [members, lots, entries, vouchers] = await Promise.all([a.pointsMember, a.pointsLots, a.pointsEntries, a.pointsVouchers].map((ref) => this.all(ref)));
          return myPointsOf({ members: members!, lots: lots!, entries: entries!, vouchers: vouchers! }, program, today);
        }),
      act: (act, clientKey) => {
        const values =
          act.kind === "join" ? { ...(act.name === null || act.name.trim() === "" ? {} : { name: act.name.trim().slice(0, 80) }), language: act.language }
          : act.kind === "swap" ? { reward_id: Number(act.reward) }
          : act.kind === "undo" ? { voucher_id: Number(act.voucher) }
          : {};
        return answer(async () => {
          await this.client.createTree<Row>(a.pointsAct, { values: { kind: act.kind, ...values, client_key: clientKey } });
        });
      },
    };
  }

  features(): ShopFeatures {
    const on = (key: string) => this.served.addOns?.[key]?.present === true;
    return { forms: on("forms"), offers: on("offers"), inventory: on("inventory"), deliveries: on("deliveries") };
  }

  after(): AfterPort {
    this.afterDoor ??= new AdminiumAfter(this, this.said);
    return this.afterDoor;
  }

  surface(): ShopSurface | null {
    return this.served.surface ?? null;
  }

  onSurfaceRefused(listener: ((gate: SurfaceGate) => void) | null): void {
    this.refused = listener;
  }

  seen(screen: string): void {
    this.client.pageSeen(screen);
  }

  visits(): PublicClient {
    return this.client;
  }

  looked(productId: Id): void {
    // The product's one row, read by its key: Adminium counts that as a look at it. What it answers is not needed.
    void this.client.get(this.refs.products, String(productId)).catch(() => undefined);
  }

  /** The owner's live Landing pages, read beside the shop as plain data with the shop's own cookies only; none where Adminium serves none. */
  landingPages(): Promise<PageEntry[]> {
    const at = this.served.pages;
    return at === undefined ? Promise.resolve([]) : readPages(at, this.fetchImpl).list();
  }

  /** One live Landing page by its address: null for a draft, a page switched off and one never made alike. */
  landingPage(address: string): Promise<ServedPage | null> {
    const at = this.served.pages;
    return at === undefined ? Promise.resolve(null) : readPages(at, this.fetchImpl).page(address);
  }

  /**
   * The shop's settings through the entry every surface keeps open (its name, its look, its legal texts): what the
   * shop draws beside "closed" or "sign in", and on its legal pages. Nothing else is read; the logo's address only
   * where the config answers (a switched-off surface answers none).
   */
  essentials(): Promise<ShopBase> {
    return answer(async () => {
      const r = this.refs;
      const settings = await this.all(r.settings);
      const base = baseFrom({ settings, categories: [], regions: [], zones: [], services: [], offers: [], closures: [], giftAmounts: [], sizeGuides: [], options: [] });
      const row = settings[0];
      const config = row === undefined ? null : await this.clientConfig().catch(() => null);
      if (row !== undefined && config !== null) {
        if (text(row["logo"]) !== null) base.settings.logoUrl = pictureUrl(this.served.baseUrl, config, r.settings, String(row["id"]), "logo", row["logo"]);
        if (text(row["tab_icon"]) !== null) base.settings.tabIconUrl = pictureUrl(this.served.baseUrl, config, r.settings, String(row["id"]), "tab_icon", row["tab_icon"]);
      }
      return withLegal(base, await this.legalTexts());
    });
  }

  giftCard(code: string): Promise<{ balance: string; status: string; expiresOn: string | null } | null> {
    return answer(async () => {
      const page = await this.client.list<Row>(ADD_ON_REFS.giftCard, { code: code.trim().toUpperCase(), limit: 1 });
      const row = page.data[0];
      return row === undefined ? null : { balance: amount(row["balance"]), status: String(row["status"] ?? ""), expiresOn: text(row["expires_on"]) };
    });
  }
}

/** The page's language, as Adminium writes it on a row (the customer's e-mails follow it). */
export function documentLanguage(): string {
  return (typeof document === "undefined" ? null : document.documentElement.getAttribute("lang")) ?? "en-US";
}
