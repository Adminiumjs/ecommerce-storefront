/**
 * The shop's state: what is on screen, the catalogue as far as it was read,
 * the basket, and Adminium's answers to them.
 *
 * Nothing here works out money or a date. A product's and a variant's price
 * are their rows'; a basket's figures are a dry run of the whole order through
 * the door open for it; a card's stock words are Inventory's. The catalogue is
 * never loaded whole: the listing asks Adminium for one page at a time,
 * filtered, searched and sorted on the server.
 *
 * The basket is kept in the browser (`localStorage`), with its retry key, so
 * a reload keeps it.
 */
import { newClientKey } from "@adminiumjs/public-client";
import { create } from "zustand";

import { browserKey, KEYS } from "../browser-keys.ts";

import type { MessageKey } from "../i18n/index.tsx";
import { documentLanguage } from "./door.ts";
import { heldCode } from "../points.ts";
import { cardCode } from "./format.ts";
import { lineKeyOf, wordsToSend } from "./lettering.ts";
import { isShopError, type Id, type LineValues, type OrderBody, type OrderKind, type PayMethod, type PayOffer, type Product, type ProductDetail, type Quote, type Reviews, type Row, type ShippingOffer, type ShopBase, type ShopConfig, type ShopPort, type ShopSurface, type SortKey, type StockWord, type SurfaceGate, type Variant } from "./port.ts";
import type { Place, ShopView } from "./route.ts";

export type { ShopView } from "./route.ts";

/** What the page draws: the screen the address names, or the surface's gate in its place (`drawnView`). */
export type DrawnView = ShopView | "gate";

/**
 * The screens a gated shop still draws: the legal pages and "Cancel a contract" on every surface, a switched-off
 * one too; and where the visitor may yet sign in, the sign-in page (the e-mailed link lands there, `/c#…`).
 */
export const OPEN_PAST_GATE: Readonly<Record<SurfaceGate, readonly ShopView[]>> = {
  closed: ["legalNotice", "terms", "privacy", "withdrawalInfo", "withdraw"],
  "sign-in": ["legalNotice", "terms", "privacy", "withdrawalInfo", "withdraw", "signIn"],
  "not-member": ["legalNotice", "terms", "privacy", "withdrawalInfo", "withdraw", "signIn"],
};

/** One variant in the basket: what the shopper chose, and the price it had when they added it ("Was"). */
export interface BasketLine {
  key: string;
  variantId: Id;
  productId: Id;
  slug: string;
  qty: number;
  /** The variant's own price when it went in the basket, shown as "Was" if Adminium's moves. */
  added: string;
  /** Shown until the dry run answers: the product's name and the variant's label as the shop typed them. */
  name: string;
  label: string | null;
  sku: string;
  categoryIcon: string | null;
  /** The photo it was chosen by (its colour's, else the product's first), shown on the line; absent in a basket kept from before. */
  picture?: string | null;
  /**
   * The buyer's words printed on it (a name on a sleeve), cleaned (`lettering.ts`); null or absent: none (a basket kept
   * from before has none). A line is its variant AND its words: two names in one size are two lines.
   */
  words?: string | null;
}

/** A gift card in the basket: the shop's amount, who it is for and what it says. */
export interface BasketGift {
  key: string;
  amountId: Id;
  amount: string;
  toName: string;
  toEmail: string;
  message: string;
}

/** A card on a list: its product, and its stock words worked out from its variants' (best first). */
export interface CardStock {
  state: "in" | "low" | "out";
  left: number | null;
}

export type CodeNote = "unknown" | "needs-sign-in" | "nothing-to-take-off" | "not-first-order" | "ended" | "not-valid" | "too-many" | "off" | null;

/** Why a reward could not go on the order; Adminium names the least an order needs for one that has a least. */
export type RewardNote = { kind: "items" | "off" | "invalid" | "tooMany" } | { kind: "minimum"; amount: string };

export interface BasketQuote {
  /** What was asked: a later answer to an older question is dropped. */
  key: string;
  state: "busy" | "ok" | "failed" | "closed" | "signIn";
  quote: Quote | null;
}

export interface Toast {
  id: number;
  tone: "ok" | "info";
  key: MessageKey;
  params?: Record<string, string | number>;
}

/** The signed-in customer, as their own row says. Set by the sign-in; null for a guest. */
export interface Customer {
  name: string;
  email: string;
  news: boolean;
  /** Where their newest proved, not-cancelled order went: checkout fills it in (ACC-7). */
  address?: { shipName: string; line1: string; line2: string; city: string; zip: string; regionId: Id | null } | null;
}

export interface Listing {
  categorySlug: string | null;
  colour: string | null;
  size: string | null;
  priceMin: number | null;
  priceMax: number | null;
  inStock: boolean;
  sort: SortKey;
  q: string;
}

export interface ShopState {
  port: ShopPort | null;
  /** The customer surface the shop is drawn on, as Adminium named it (null: the one shop, open to all). */
  surface: ShopSurface | null;
  /** Why Adminium keeps the shop from this visitor, while it does: the gate is drawn in place of the screen. */
  gate: SurfaceGate | null;
  config: ShopConfig;
  base: ShopBase | null;
  loading: "loading" | "ok" | "failed";
  view: ShopView;
  place: Place;
  /** Whether the shop takes payments online right now, as Adminium last said it. */
  offer: PayOffer;

  // ── home ──
  home: { state: "idle" | "busy" | "ok" | "failed"; fresh: Product[]; featured: Product[] };

  // ── the listing ──
  listing: Listing;
  list: { state: "idle" | "busy" | "more" | "ok" | "failed"; key: string; products: Product[]; next: string | null; count: { rows: number; atLeast: boolean } | null };
  /** Every card's stock words, by product id. */
  cardStock: Record<string, CardStock>;
  /** Each card's tint: its product's first colour, as the shop typed it. */
  cardTint: Record<string, string>;
  /** Each card's photo: its product's first picture, when the shop has one. */
  cardPicture: Record<string, { url: string; alt: string | null }>;
  filterSheet: boolean;
  /** The cheapest and dearest prices on sale, for the "Price up to" slider: Adminium's, read once. */
  priceBounds: { min: number; max: number } | null;

  // ── a product's page ──
  product: { slug: string | null; state: "idle" | "busy" | "ok" | "missing" | "failed"; product: Product | null; detail: ProductDetail | null; reviews: Reviews | null; goes: Product[] };
  stock: Record<string, StockWord>;
  /** What the product page has chosen; `words` the buyer's words as typed (kept across a colour or a size, and after Add). */
  choice: { colourId: Id | null; sizeId: Id | null; qty: number; picture: number; words: string };
  restock: Record<string, "busy" | "sent" | "failed">;
  guideOpen: boolean;

  // ── the basket ──
  basket: BasketLine[];
  gifts: BasketGift[];
  codes: string[];
  codeNote: { code: string; note: CodeNote } | null;
  card: string | null;
  cardNote: "unknown" | "short" | "off" | null;
  /** The reward the signed-in customer swapped points for and put on this order: sent beside the codes, never as one they could read out. */
  reward: { id: string; name: string } | null;
  rewardNote: RewardNote | null;
  /** What is typed in the two boxes and not used yet: "Order and pay" uses it first, so it is never left out unsaid. */
  codeDraft: string;
  cardDraft: string;
  basketQuote: BasketQuote | null;
  /** Inventory's words for each basket line's variant, by variant id. */
  basketStock: Record<string, StockWord>;
  drawer: boolean;
  /** "Everything from NL-1053 is back in your basket": set by "Order again". */
  basketNote: { number: string; left: { name: string; why: "sold" | "gone" | "words" }[] } | null;
  /** The basket line Adminium refused the words of (too long, a mark it takes no words with, or none taken any more). */
  wordsRefused: string | null;
  clientKey: string;

  // ── everywhere ──
  customer: Customer | null;
  /** The sign-in sheet over a screen (the checkout's "Sign in for a faster checkout"); it stays on that screen once signed in. */
  signInSheet: boolean;
  toasts: Toast[];
  announce: string;
}

/** One empty list for every selector that has nothing yet: a new `[]` each time would re-render forever. */
export const NONE: readonly never[] = Object.freeze([]);

/** The most of one variant a line may hold: one constant, capped lower by "Only N left". */
export const MAX_QTY = 10;

/** The basket's name in the browser: one per install on a shared host (`../browser-keys.ts`). */
const basketSlot = () => browserKey(KEYS.basket);

function readBasket(): { lines: BasketLine[]; gifts: BasketGift[]; codes: string[]; card: string | null; clientKey: string | null } {
  const empty: { lines: BasketLine[]; gifts: BasketGift[]; codes: string[]; card: string | null; clientKey: string | null } = { lines: [], gifts: [], codes: [], card: null, clientKey: null };
  try {
    const raw = typeof localStorage === "undefined" ? null : localStorage.getItem(basketSlot());
    if (raw === null) return empty;
    const kept = JSON.parse(raw) as { lines?: unknown; gifts?: unknown; codes?: unknown; card?: unknown; clientKey?: unknown };
    return {
      lines: Array.isArray(kept.lines) ? (kept.lines as BasketLine[]) : [],
      gifts: Array.isArray(kept.gifts) ? (kept.gifts as BasketGift[]) : [],
      codes: Array.isArray(kept.codes) ? (kept.codes as unknown[]).filter((c): c is string => typeof c === "string") : [],
      card: typeof kept.card === "string" ? kept.card : null,
      clientKey: typeof kept.clientKey === "string" ? kept.clientKey : null,
    };
  } catch {
    return empty;
  }
}

const NO_LISTING: Listing = { categorySlug: null, colour: null, size: null, priceMin: null, priceMax: null, inStock: false, sort: "featured", q: "" };

function initial(): Omit<ShopState, "port"> {
  const kept = readBasket();
  return {
    surface: null,
    gate: null,
    config: { timezone: "UTC", currency: "USD", now: null },
    base: null,
    loading: "loading",
    view: "home",
    place: { view: "home" },
    offer: { online: false, test: false },
    home: { state: "idle", fresh: [], featured: [] },
    listing: NO_LISTING,
    list: { state: "idle", key: "", products: [], next: null, count: null },
    cardStock: {},
    cardTint: {},
    cardPicture: {},
    filterSheet: false,
    priceBounds: null,
    product: { slug: null, state: "idle", product: null, detail: null, reviews: null, goes: [] },
    stock: {},
    choice: { colourId: null, sizeId: null, qty: 1, picture: 0, words: "" },
    restock: {},
    guideOpen: false,
    basket: kept.lines,
    gifts: kept.gifts,
    codes: kept.codes,
    codeNote: null,
    card: kept.card,
    cardNote: null,
    reward: null,
    rewardNote: null,
    codeDraft: "",
    cardDraft: "",
    basketQuote: null,
    basketStock: {},
    drawer: false,
    basketNote: null,
    wordsRefused: null,
    clientKey: kept.clientKey ?? newClientKey(),
    customer: null,
    signInSheet: false,
    toasts: [],
    announce: "",
  };
}

export const useShop = create<ShopState>(() => ({ port: null, ...initial() }));

const get = () => useShop.getState();
const set = (patch: Partial<ShopState>) => useShop.setState(patch);

export function keepBasket(): void {
  const s = get();
  try {
    localStorage.setItem(basketSlot(), JSON.stringify({ lines: s.basket, gifts: s.gifts, codes: s.codes, card: s.card, clientKey: s.clientKey }));
  } catch {
    // storage refused: the basket lasts until the page goes
  }
}

/** For tests: back to a fresh page, with this port. */
export function resetShop(port: ShopPort | null): void {
  try {
    localStorage.removeItem(basketSlot());
  } catch {
    // nothing kept
  }
  useShop.setState({ port, ...initial(), basket: [], gifts: [], codes: [], card: null, clientKey: newClientKey() }, true);
}

// ── saying things ─────────────────────────────────────────────────────────

let toastId = 0;
export function toast(key: MessageKey, params?: Record<string, string | number>, tone: Toast["tone"] = "ok"): void {
  toastId += 1;
  const id = toastId;
  set({ toasts: [...get().toasts, { id, tone, key, ...(params === undefined ? {} : { params }) }] });
  setTimeout(() => set({ toasts: get().toasts.filter((t) => t.id !== id) }), 4200);
}

/** A polite announcement (the page's one live region): words already in the reader's language. */
export function announce(words: string): void {
  set({ announce: "" });
  queueMicrotask(() => set({ announce: words }));
}

// ── the day, as Adminium's clock says it ───────────────────────────────────

/** Today on the shop's clock, from Adminium's own `now` (never the device's). */
export function today(): string | null {
  const { config } = get();
  if (config.now === null) return null;
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: config.timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(config.now));
  } catch {
    return config.now.slice(0, 10);
  }
}

/** New this season: the shop set a day it stops being new, and that day has not passed. */
export function isNew(product: Product): boolean {
  const day = today();
  return product.newUntil !== null && day !== null && product.newUntil >= day;
}

// ── loading ───────────────────────────────────────────────────────────────

/** Adminium refused a request for the surface's own reason: the gate, in place of the screen. A closed surface stays closed. */
export function surfaceRefused(gate: SurfaceGate): void {
  if (get().gate === "closed") return;
  set({ gate });
}

/**
 * The screen the page draws: the one the address names, or the gate while the visitor may not see it. A gated shop
 * that could read nothing at all (no key for it) has no legal texts to show either: the gate alone.
 */
export function drawnView(s: Pick<ShopState, "view" | "gate" | "base">): DrawnView {
  if (s.gate === null) return s.view;
  return s.base !== null && OPEN_PAST_GATE[s.gate].includes(s.view) ? s.view : "gate";
}

/**
 * What every surface keeps open, read for a gated shop: its name, look and legal texts, so its legal pages draw
 * beside the gate, and the config's zone and currency where it answers. Never throws: a shop that cannot read them
 * draws the gate on its own.
 */
async function loadEssentials(port: ShopPort): Promise<void> {
  const [base, config] = await Promise.all([port.essentials?.().catch(() => null) ?? Promise.resolve(null), port.config().catch(() => null)]);
  set({ base: base ?? get().base, ...(config === null ? {} : { config }), loading: "ok" });
  openPlace(get().place);
}

/** The shop read again from the start, its gate lifted: after the visitor signed in. */
export async function reopenShop(): Promise<void> {
  set({ gate: null });
  await loadShop();
}

export async function loadShop(): Promise<void> {
  const port = get().port;
  if (port === null) return;
  // Every refusal for the surface's own reason, wherever it comes from, draws the gate.
  port.onSurfaceRefused?.(surfaceRefused);
  const surface = port.surface?.() ?? null;
  set({ loading: "loading", surface });
  // Switched off by the owner: nothing but what every surface keeps open is asked for.
  if (surface !== null && !surface.open) {
    set({ gate: "closed" });
    await loadEssentials(port);
    return;
  }
  try {
    const [config, base, offer] = await Promise.all([port.config(), port.base(), port.payments().available()]);
    set({ config, base, offer, loading: "ok" });
    openPlace(get().place);
    void requoteBasket();
  } catch {
    // Refused for the surface's own reason (sign in, not invited, closed): the gate, beside what stays open.
    if (get().gate !== null) await loadEssentials(port);
    else set({ loading: "failed" });
  }
}

/** How this shop takes an order right now: online while payments are on, by bank transfer while its owner said yes and they are off. */
export function payMethod(): PayMethod | null {
  const s = get();
  if (s.offer.online) return "online";
  if (s.base?.settings.transferOn === true) return "transfer";
  return null;
}

// ── moving about ──────────────────────────────────────────────────────────

let onNavigate: ((place: Place) => void) | null = null;
/** The address bar's half: told of every move, so the address follows the screen. */
export function onShopNavigate(listener: ((place: Place) => void) | null): void {
  onNavigate = listener;
}

/** Screens drawn by other modules, told when they open (an order's page reads its link). */
const openers = new Map<ShopView, Set<(place: Place) => void>>();
/** Run code when a screen opens; several modules may listen to one screen. Returns its undoing. */
export function onOpen(view: ShopView, opener: (place: Place) => void): () => void {
  const set = openers.get(view) ?? new Set();
  set.add(opener);
  openers.set(view, set);
  return () => set.delete(opener);
}

/** Open the screen a place names, and say so to the address bar. */
export function go(place: Place, push = true): void {
  set({ view: place.view, place, drawer: false, filterSheet: false, guideOpen: false });
  if (push) onNavigate?.(place);
  openPlace(place);
}

export const goView = (view: ShopView): void => go({ view });

function openPlace(place: Place): void {
  if (get().loading !== "ok") return;
  // Behind the gate a screen's reads would only be refused: nothing is asked for but what the open screens draw from.
  if (drawnView({ view: place.view, gate: get().gate, base: get().base }) === "gate") return;
  switch (place.view) {
    case "home":
      void loadHome();
      break;
    case "shop":
      setListing({ ...NO_LISTING, sort: place.slug === "new" ? "newest" : "featured", categorySlug: place.slug && place.slug !== "new" ? place.slug : null }, false);
      break;
    case "search":
      setListing({ ...NO_LISTING, q: place.q ?? "" }, false);
      break;
    case "product":
      void openProduct(place.slug ?? "");
      break;
    case "basket":
    case "checkout":
      void requoteBasket();
      break;
    default:
      break;
  }
  for (const opener of openers.get(place.view) ?? []) opener(place);
}

// ── stock words ─────────────────────────────────────────────────────────

/**
 * A variant's words: Inventory's where it answered, else the shop's own "Sold
 * out" switch (a variant no stock item counts is shown as the shop sets it).
 */
export function wordOf(variant: Variant, words: Record<string, StockWord>): StockWord {
  const said = words[String(variant.id)];
  if (variant.soldOut) return { state: "out", left: null };
  return said ?? { state: "in", left: null };
}

/** A card's words from its variants': in stock if any is, else the most left of the low ones, else sold out. */
export function cardWord(variants: readonly Variant[], words: Record<string, StockWord>): CardStock {
  if (variants.length === 0) return { state: "in", left: null };
  const all = variants.map((v) => wordOf(v, words));
  if (all.some((w) => w.state === "in")) return { state: "in", left: null };
  const low = all.filter((w) => w.state === "low");
  if (low.length > 0) return { state: "low", left: low.reduce<number | null>((most, w) => (w.left === null ? most : Math.max(most ?? 0, w.left)), null) };
  return { state: "out", left: null };
}

/** Each card's tint: the first colour the product is made in. A product in no colour keeps the shop's own tint. */
async function loadCardTints(products: readonly Product[]): Promise<void> {
  const port = get().port;
  if (port === null || products.length === 0) return;
  try {
    const colours = await port.coloursOf(products.map((p) => p.id));
    const next = { ...get().cardTint };
    for (const p of products) {
      const first = colours.find((c) => String(c.productId) === String(p.id) && c.hex !== null);
      if (first?.hex) next[String(p.id)] = first.hex;
    }
    set({ cardTint: next });
  } catch {
    // no colours: the cards keep the shop's own tint
  }
}

/** Each card's photo: the first picture of its product. A product with none keeps its tinted stand-in. */
async function loadCardPictures(products: readonly Product[]): Promise<void> {
  const port = get().port;
  if (port === null || products.length === 0) return;
  try {
    const pictures = await port.picturesOf(products.map((p) => p.id));
    const next = { ...get().cardPicture };
    for (const p of products) {
      const first = pictures.find((x) => String(x.productId) === String(p.id) && x.url !== null);
      if (first?.url) next[String(p.id)] = { url: first.url, alt: first.alt };
    }
    set({ cardPicture: next });
  } catch {
    // no pictures: the cards keep their stand-ins
  }
}

/** The stock words of a page of cards: their variants, then Inventory's words for them. */
async function loadCardStock(products: readonly Product[]): Promise<void> {
  const port = get().port;
  if (port === null || products.length === 0) return;
  try {
    void loadCardTints(products);
    void loadCardPictures(products);
    const variants = await port.variantsOf(products.map((p) => p.id));
    const words = await port.stock(variants.map((v) => v.id));
    const next = { ...get().cardStock };
    for (const p of products) next[String(p.id)] = cardWord(variants.filter((v) => String(v.productId) === String(p.id)), words);
    set({ cardStock: next });
  } catch {
    // no words: the cards show none rather than a guess
  }
}

// ── home ─────────────────────────────────────────────────────────────────

export async function loadHome(): Promise<void> {
  const port = get().port;
  if (port === null || get().home.state === "busy") return;
  set({ home: { ...get().home, state: "busy" } });
  try {
    const [newest, featured] = await Promise.all([port.products({ sort: "newest", limit: 12 }), port.products({ featured: true, sort: "featured", limit: 8 })]);
    const fresh = newest.products.filter(isNew);
    set({ home: { state: "ok", fresh, featured: featured.products } });
    void loadCardStock([...fresh, ...featured.products]);
  } catch {
    set({ home: { ...get().home, state: "failed" } });
  }
}

// ── the listing ──────────────────────────────────────────────────────────

const listingKey = (l: Listing) => JSON.stringify([l.categorySlug, l.colour, l.size, l.priceMin, l.priceMax, l.sort, l.q.trim()]);

let searchTimer: ReturnType<typeof setTimeout> | null = null;

/** Change what the listing asks; a search waits 300 ms after the last key, and asks from 2 characters. */
export function setListing(next: Partial<Listing>, debounce = false): void {
  const listing = { ...get().listing, ...next };
  set({ listing });
  if (searchTimer !== null) clearTimeout(searchTimer);
  if (debounce) searchTimer = setTimeout(() => void loadList(), 300);
  else void loadList();
}

export function clearFilters(): void {
  const { listing } = get();
  setListing({ ...NO_LISTING, categorySlug: listing.categorySlug, q: listing.q, sort: listing.sort });
}

/** How many filters are on, for the phone's Filters button. */
export function filterCount(l: Listing): number {
  return [l.colour, l.size].filter((v) => v !== null).length + (l.priceMin !== null || l.priceMax !== null ? 1 : 0) + (l.inStock ? 1 : 0);
}

export function categoryBySlug(slug: string | null): ShopBase["categories"][number] | null {
  return slug === null ? null : (get().base?.categories.find((c) => c.slug === slug) ?? null);
}

/** The slider's ends: the cheapest product and the dearest, as two one-row reads. */
async function loadBounds(): Promise<void> {
  const port = get().port;
  if (port === null || get().priceBounds !== null) return;
  try {
    const [low, high] = await Promise.all([port.products({ sort: "low", limit: 1 }), port.products({ sort: "high", limit: 1 })]);
    const min = Number(low.products[0]?.price ?? 0);
    const max = Number(high.products[0]?.price ?? 0);
    if (max > 0) set({ priceBounds: { min: Math.floor(min / 10) * 10, max: Math.ceil(max / 10) * 10 } });
  } catch {
    // no slider ends: the slider is not drawn
  }
}

/** The page size the listing asks for first. */
export const LIST_PAGE = 12;
/** How many more each further load asks for: the next rows as the shopper reaches the last (owner, 2026-12-01). */
export const LIST_MORE = 6;

/**
 * The listing's first page, or (`more`) the next few. `goal` is how many cards should show once it is done: "In
 * stock only" hides sold-out cards, so a load keeps asking until the goal shows or nothing is left.
 */
export async function loadList(more = false, goal?: number): Promise<void> {
  const s = get();
  if (s.port === null) return;
  const l = s.listing;
  const key = listingKey(l);
  void loadBounds();
  if (!more && s.list.key === key && s.list.state === "ok") return;
  const q = l.q.trim();
  const category = categoryBySlug(l.categorySlug);
  if (l.categorySlug !== null && category === null && s.base !== null) {
    set({ view: "missing" });
    return;
  }
  // A search of one character asks nothing: the page shows nothing found.
  if (s.view === "search" && q.length < 2) {
    set({ list: { state: "ok", key, products: [], next: null, count: { rows: 0, atLeast: false } } });
    return;
  }
  const want = goal ?? (more ? shownCards().length + LIST_MORE : LIST_PAGE);
  set({ list: { ...(more ? s.list : { products: [], next: null, count: null }), key, state: more ? "more" : "busy" } });
  try {
    const page = await s.port.products({
      categoryId: category?.id ?? null,
      colour: l.colour,
      size: l.size,
      priceMin: l.priceMin === null ? null : String(l.priceMin),
      priceMax: l.priceMax === null ? null : String(l.priceMax),
      q: q.length >= 2 ? q : null,
      sort: l.sort,
      limit: more ? LIST_MORE : LIST_PAGE,
      cursor: more ? s.list.next : null,
    });
    if (get().list.key !== key) return;
    const products = more ? [...get().list.products, ...page.products] : page.products;
    set({ list: { state: "ok", key, products, next: page.next, count: more ? get().list.count : page.count } });
    await loadCardStock(page.products);
    // "In stock only" hides sold-out cards among those loaded; a load keeps asking until its goal shows.
    const after = get();
    if (after.listing.inStock && after.list.key === key && after.list.next !== null && shownCards().length < want) await loadList(true, want);
  } catch {
    if (get().list.key === key) set({ list: { ...get().list, state: "failed" } });
  }
}

/** The cards on screen: those loaded, less the sold-out ones while "In stock only" is on. */
export function shownCards(): Product[] {
  const { list, listing, cardStock } = get();
  return listing.inStock ? list.products.filter((p) => cardStock[String(p.id)]?.state !== "out") : list.products;
}

// ── a product's page ─────────────────────────────────────────────────────

export async function openProduct(slug: string): Promise<void> {
  const port = get().port;
  if (port === null) return;
  if (get().product.slug === slug && get().product.state === "ok") return;
  set({ product: { slug, state: "busy", product: null, detail: null, reviews: null, goes: [] }, choice: { colourId: null, sizeId: null, qty: 1, picture: 0, words: "" }, restock: {} });
  try {
    const product = await port.productBySlug(slug);
    if (get().product.slug !== slug) return;
    if (product === null) {
      set({ product: { ...get().product, state: "missing" } });
      return;
    }
    const [detail, reviews, goes] = await Promise.all([
      port.detail(product.id),
      port.reviews(product.id).catch(() => null),
      product.categoryId === null ? Promise.resolve({ products: [] as Product[] }) : port.products({ categoryId: product.categoryId, sort: "featured", limit: 5 }).catch(() => ({ products: [] as Product[] })),
    ]);
    const words = await port.stock(detail.variants.map((v) => v.id)).catch(() => ({}));
    if (get().product.slug !== slug) return;
    const others = goes.products.filter((p) => String(p.id) !== String(product.id)).slice(0, 4);
    // The first colour the shop lists is chosen; a size waits for the shopper unless there is only one.
    const colours = detail.options.filter((o) => o.kind === "colour");
    const sizes = detail.options.filter((o) => o.kind === "size");
    set({
      product: { slug, state: "ok", product, detail, reviews, goes: others },
      stock: { ...get().stock, ...words },
      choice: { colourId: colours[0]?.id ?? null, sizeId: sizes.length === 1 ? sizes[0]!.id : null, qty: 1, picture: 0, words: "" },
    });
    void loadCardStock(others);
  } catch {
    if (get().product.slug === slug) set({ product: { ...get().product, state: "failed" } });
  }
}

/** The variant the choices name, when the shop makes it. */
export function chosenVariant(choice: ShopState["choice"] = get().choice): Variant | null {
  const { product } = get();
  const detail = product.detail;
  if (detail === null) return null;
  const hasColour = detail.options.some((o) => o.kind === "colour");
  const hasSize = detail.options.some((o) => o.kind === "size");
  if ((hasColour && choice.colourId === null) || (hasSize && choice.sizeId === null)) return null;
  return detail.variants.find((v) => (!hasColour || String(v.colourId) === String(choice.colourId)) && (!hasSize || String(v.sizeId) === String(choice.sizeId))) ?? null;
}

/** The variant a colour and a size would make, or null where the shop makes none in them. */
export function variantFor(colourId: Id | null, sizeId: Id | null): Variant | null {
  const detail = get().product.detail;
  if (detail === null) return null;
  return detail.variants.find((v) => (colourId === null || String(v.colourId) === String(colourId)) && (sizeId === null || String(v.sizeId) === String(sizeId))) ?? null;
}

/**
 * The most one may add of a variant: the shop's cap, lower when Inventory shows how many are left, less what other
 * lines of the same variant (other words) already hold of those.
 */
export function qtyCap(variant: Variant | null, exceptKey: string | null = null): number {
  if (variant === null) return MAX_QTY;
  const word = wordOf(variant, get().stock);
  if (word.state === "out") return 0;
  if (word.state === "low" && word.left !== null) return Math.max(0, Math.min(MAX_QTY, word.left - heldElsewhere(variant.id, exceptKey)));
  return MAX_QTY;
}

/** The pieces of a variant the basket's other lines hold: one variant with two names is two lines of one stock. */
export function heldElsewhere(variantId: Id, exceptKey: string | null, basket: readonly BasketLine[] = get().basket): number {
  return basket.filter((l) => l.key !== exceptKey && String(l.variantId) === String(variantId)).reduce((n, l) => n + l.qty, 0);
}

/** The most a basket line may hold: ten, lower when Inventory shows how many are left, less the variant's other lines. */
export function lineRoom(line: BasketLine, words: Readonly<Record<string, StockWord>> = get().basketStock, basket: readonly BasketLine[] = get().basket): number {
  const word = words[String(line.variantId)];
  if (word?.state === "out") return 0;
  if (word?.state === "low" && word.left !== null) return Math.max(0, Math.min(MAX_QTY, word.left - heldElsewhere(line.variantId, line.key, basket)));
  return MAX_QTY;
}

export function choose(patch: Partial<ShopState["choice"]>): void {
  const before = get().choice;
  const next = { ...before, ...patch };
  // A new colour shows its own pictures from the first.
  if (patch.colourId !== undefined && String(patch.colourId) !== String(before.colourId)) next.picture = 0;
  const cap = qtyCap(chosenVariant(next));
  next.qty = Math.max(1, Math.min(Math.max(cap, 1), next.qty));
  set({ choice: next });
}

/** "Tell me when it's back": a signed-in customer's request, one a variant. */
export async function askRestock(variant: Variant): Promise<void> {
  const port = get().port;
  if (port === null) return;
  const key = String(variant.id);
  set({ restock: { ...get().restock, [key]: "busy" } });
  try {
    await port.restock(variant.id);
    set({ restock: { ...get().restock, [key]: "sent" } });
  } catch (error) {
    // Asked already: it stands, and the page says so the same way.
    const again = isShopError(error) && error.refused.status === 409;
    set({ restock: { ...get().restock, [key]: again ? "sent" : "failed" } });
  }
}

// ── the basket ───────────────────────────────────────────────────────────

/**
 * Add the chosen variant with its words (none for a product that takes none); a second add of the same variant with
 * the same words adds to its line, never past the cap; other words make a line of their own.
 */
export function addToBasket(product: Product, variant: Variant, qty: number, categoryIcon: string | null, picture: string | null = null, typed: string | null = null): void {
  const lines = [...get().basket];
  const words = product.lettering ? wordsToSend(typed) : null;
  const key = lineKeyOf(variant.id, words);
  const at = lines.findIndex((l) => lineKeyOf(l.variantId, l.words) === key);
  const cap = qtyCap(variant, at >= 0 ? lines[at]!.key : null);
  const label = [variant.colourLabel, variant.sizeLabel].filter((x): x is string => x !== null && x !== "").join(" · ") || null;
  if (at >= 0) lines[at] = { ...lines[at]!, qty: Math.min(cap, lines[at]!.qty + qty) };
  else if (cap > 0) lines.push({ key: newClientKey().slice(0, 12), variantId: variant.id, productId: product.id, slug: product.slug, qty: Math.min(cap, qty), added: variant.price, name: product.name, label, sku: variant.sku, categoryIcon, picture, words });
  set({ basket: lines, drawer: true, basketNote: null });
  basketChanged();
  toast(words === null ? "shop.toast.added" : "shop.toast.addedWords", { name: product.name, words: words ?? "" });
}

export function setLineQty(key: string, qty: number): void {
  const lines = get().basket.map((l) => (l.key === key ? { ...l, qty: Math.max(1, Math.min(MAX_QTY, qty)) } : l));
  set({ basket: lines });
  basketChanged();
}

/** A basket line's photo: the one it was added with, else its product's card photo once a list has loaded it; null for the stand-in. */
export function linePicture(line: BasketLine, cards: ShopState["cardPicture"]): string | null {
  return line.picture ?? cards[String(line.productId)]?.url ?? null;
}

export function removeLine(key: string): void {
  set({ basket: get().basket.filter((l) => l.key !== key), wordsRefused: get().wordsRefused === key ? null : get().wordsRefused });
  basketChanged();
}

export function addGift(gift: Omit<BasketGift, "key">): void {
  set({ gifts: [...get().gifts, { ...gift, key: newClientKey().slice(0, 12) }], drawer: true });
  basketChanged();
}

export function removeGift(key: string): void {
  set({ gifts: get().gifts.filter((g) => g.key !== key) });
  basketChanged();
}

/** A code typed in the basket's box: tried by a dry run; what Adminium says of it is shown beside the box. */
export function useCode(typed: string): void {
  const code = typed.trim().toUpperCase();
  if (code === "") return;
  set({ codes: [...get().codes.filter((c) => c !== code), code].slice(-4), codeNote: null });
  basketChanged();
}

export function dropCode(code: string): void {
  set({ codes: get().codes.filter((c) => c !== code), codeNote: null });
  basketChanged();
}

/** A gift card's code typed to pay with it: 12 characters, as the e-mail gives it. */
export function useCard(typed: string): boolean {
  const code = cardCode(typed);
  if (!/^[A-Z0-9]{12}$/.test(code)) {
    set({ cardNote: "short" });
    return false;
  }
  set({ card: code, cardNote: null });
  basketChanged();
  return true;
}

export function dropCard(): void {
  set({ card: null, cardNote: null });
  basketChanged();
}

/** Puts a reward the customer swapped points for on this order: Adminium prices the order with it, or says why not. */
export function useReward(held: { id: string; name: string }): void {
  set({ reward: { id: held.id, name: held.name }, rewardNote: null });
  basketChanged();
}

export function dropReward(note: RewardNote | null = null): void {
  set({ reward: null, rewardNote: note });
  basketChanged();
}

/** The reward is not the customer's any more (undone, signed out, left the program): off the order with it. */
export function forgetReward(still: readonly string[] = []): void {
  const { reward } = get();
  if (reward !== null && !still.includes(reward.id)) dropReward();
}

/** What the shopper types in a box, kept with the shop: the button knows of it, and another page's box shows it. */
export function setDraft(box: "code" | "card", typed: string): void {
  set(box === "code" ? { codeDraft: typed } : { cardDraft: typed });
}

/** Whether something is typed in a box and not used yet. */
export function draftWaiting(): boolean {
  const s = get();
  return s.codeDraft.trim() !== "" || (s.card === null && s.cardDraft.trim() !== "");
}

/** Uses what is typed in a box. A gift card's code that can't be one stays there to be mended. */
export function useDraft(box: "code" | "card"): void {
  const typed = box === "code" ? get().codeDraft : get().cardDraft;
  if (box === "code") {
    set({ codeDraft: "" });
    useCode(typed);
  } else if (useCard(typed)) set({ cardDraft: "" });
}

/** Anything that changes the order makes a new retry key: a save is held to the basket the shopper saw. */
function basketChanged(): void {
  set({ clientKey: newClientKey(), wordsRefused: null });
  keepBasket();
  void requoteBasket();
}

/** Empty the basket once its order is made, with a new retry key for the next. */
export function emptyBasket(): void {
  set({ basket: [], gifts: [], codes: [], card: null, codeNote: null, cardNote: null, reward: null, rewardNote: null, codeDraft: "", cardDraft: "", basketQuote: null, wordsRefused: null, clientKey: newClientKey() });
  keepBasket();
}

/** What kind of order the basket makes: goods when anything ships, gift cards alone otherwise. */
export function orderKind(): OrderKind {
  return get().basket.length > 0 ? "goods" : "gift";
}

/** The lines Inventory says can be sent now: a sold-out line stays in the basket, out of the order. */
export function orderableLines(): BasketLine[] {
  const words = get().basketStock;
  return get().basket.filter((l) => words[String(l.variantId)]?.state !== "out");
}

/** The shipping offer the basket is priced with before an address: the first service, to the shop's own state's zone. */
export function homeOffer(): { regionId: Id; offer: ShippingOffer } | null {
  return homeOfferOf(get().base);
}

/** `homeOffer`, from a base the caller holds (a selector's, so a slot redraws when the offer changes). */
export function homeOfferOf(base: ShopBase | null): { regionId: Id; offer: ShippingOffer } | null {
  if (base === null) return null;
  const home = base.regions.find((r) => r.code === base.settings.stateCode) ?? base.regions[0];
  if (home === undefined) return null;
  const offers = base.offers.filter((o) => String(o.zoneId) === String(home.zoneId));
  const offer = base.services.map((s) => offers.find((o) => String(o.serviceId) === String(s.id))).find((o) => o !== undefined) ?? offers[0];
  return offer === undefined ? null : { regionId: home.id, offer };
}

/**
 * The order as it would be sent: the shopper's values, then each line that
 * can be sent, each gift card, the typed codes and a gift card paying.
 */
export function orderBody(values: Row, options: { codes?: readonly string[]; card?: string | null; reward?: null } = {}): OrderBody {
  const s = get();
  const lines = orderableLines();
  // The codes first and the reward after them: a refusal names its row by its place (`refusedReward`).
  const reward = options.reward === undefined ? s.reward : options.reward;
  const codes = [...(options.codes ?? s.codes), ...(reward === null ? [] : [heldCode(reward.id)])];
  const card = options.card === undefined ? s.card : options.card;
  return {
    values: { language: documentLanguage(), ...values },
    children: {
      ...(lines.length === 0 ? {} : { order_lines: lines.map((l) => ({ values: lineValues(l) })) }),
      ...(s.gifts.length === 0
        ? {}
        : {
            gift_lines: s.gifts.map((g) => ({ values: { amount_id: g.amountId, to_email: g.toEmail.trim(), ...(g.toName.trim() === "" ? {} : { to_name: g.toName.trim() }), ...(g.message.trim() === "" ? {} : { message: g.message.trim() }) } })),
          }),
      ...(codes.length === 0 ? {} : { order_codes: codes.map((typed) => ({ values: { typed } })) }),
      ...(card === null || card === undefined ? {} : { payments: [{ values: { card_code: card } }] }),
    },
  };
}

/** What the order holds, as one string: a price is this order's only while it was asked for the same. */
export function orderHolds(): string {
  return JSON.stringify(orderBody({}).children);
}

/** A basket line as the order sends it: its variant, how many, and its words when it has them. */
export function lineValues(line: BasketLine): LineValues {
  const words = wordsToSend(line.words);
  return { variant_id: line.variantId, qty: line.qty, ...(words === null ? {} : { lettering: words }) };
}

/** The basket line a refusal of an order line's words is about, by its place among the lines sent. */
export function refusedWordsLine(refused: { child: string | null; column: string | null; index: number | null }): BasketLine | null {
  if (refused.child !== "order_lines" || refused.column !== "lettering" || refused.index === null) return null;
  return orderableLines()[refused.index] ?? null;
}

/** Adminium's reason when the owner switched the add-on off: nothing new of it is taken, and the rest of the order sells. */
export const ADD_ON_OFF = "add-on-off";

/** The code a refusal is about, by its place among the typed codes. */
export function codeNoteOf(reason: string | null): CodeNote {
  switch (reason) {
    case "unknown":
    case "needs-sign-in":
    case "nothing-to-take-off":
    case "not-first-order":
    case "ended":
      return reason;
    // The owner switched Offers off: the code may well be a good one.
    case ADD_ON_OFF:
      return "off";
    default:
      return "unknown";
  }
}

/** What the box for a gift card says when Adminium refuses the card typed in it. */
export function cardNoteOf(reason: string | null): "unknown" | "off" {
  return reason === ADD_ON_OFF ? "off" : "unknown";
}

/** Whether a refusal of an order's code is about the reward on it: the reward is sent after every code. */
export function refusedReward(index: number): boolean {
  const s = get();
  return s.reward !== null && index >= s.codes.length;
}

/** What the page says when Adminium refuses a reward. */
export function rewardNoteOf(refused: { reason: string | null; params: Readonly<Record<string, unknown>> }): RewardNote {
  switch (refused.reason) {
    case "needs-minimum":
      return { kind: "minimum", amount: String(refused.params["amount"] ?? "") };
    case "not-for-these-items":
    case "nothing-to-take-off":
      return { kind: "items" };
    case ADD_ON_OFF:
    case "add-on-unavailable":
      return { kind: "off" };
    default:
      return { kind: "invalid" };
  }
}

let basketAsk = 0;

/**
 * The basket's figures: a dry run of the whole order through the door open
 * now, priced to the shop's own state with its first shipping service until
 * the shopper gives an address. A code Adminium refuses is taken off and the
 * order asked again without it, its reason said beside the box; a gift card
 * it does not know, the same.
 */
export async function requoteBasket(): Promise<void> {
  const s = get();
  if (s.port === null || s.loading !== "ok") return;
  if (s.basket.length === 0 && s.gifts.length === 0) {
    set({ basketQuote: null });
    return;
  }
  basketAsk += 1;
  const ask = basketAsk;
  // Inventory's words for the basket's variants first: a sold-out line is marked, and left out of the order.
  if (s.basket.length > 0) {
    const words = await s.port.stock(s.basket.map((l) => l.variantId)).catch(() => ({}) as Record<string, StockWord>);
    if (ask !== basketAsk) return;
    set({ basketStock: words });
  }
  const pay = payMethod();
  const home = homeOffer();
  const kind = orderKind();
  if (pay === null) {
    set({ basketQuote: { key: String(ask), state: "closed", quote: null } });
    return;
  }
  if (orderableLines().length === 0 && get().gifts.length === 0) {
    set({ basketQuote: null });
    return;
  }
  const values: Row = kind === "goods" && home !== null ? { region_id: home.regionId, offer_id: home.offer.id } : {};
  set({ basketQuote: { key: String(ask), state: "busy", quote: get().basketQuote?.quote ?? null } });
  try {
    const quote = await s.port.quote(kind, pay, orderBody(values));
    if (ask !== basketAsk) return;
    // Offers switched off: a dry run says no to the card without a reason, where a save names it. It pays nothing.
    if (get().card !== null && switchedOff(quote)) {
      set({ card: null, cardNote: "off", clientKey: newClientKey() });
      keepBasket();
      return requoteBasket();
    }
    set({ basketQuote: { key: String(ask), state: "ok", quote } });
  } catch (error) {
    if (ask !== basketAsk) return;
    if (isShopError(error)) {
      const r = error.refused;
      if (r.child === "order_codes" && r.index !== null && refusedReward(r.index)) {
        set({ reward: null, rewardNote: rewardNoteOf(r), clientKey: newClientKey() });
        keepBasket();
        return requoteBasket();
      }
      if (r.child === "order_codes" && r.index !== null) {
        const code = get().codes[r.index] ?? "";
        // The order changed (a code left it): a new retry key, as for any change of the basket.
        set({ codes: get().codes.filter((_, i) => i !== r.index), codeNote: { code, note: codeNoteOf(r.reason) }, clientKey: newClientKey() });
        keepBasket();
        return requoteBasket();
      }
      // A card typed in to pay that Adminium refused; with none typed in, the no is about a card the basket sells.
      if ((r.code === "PUBLIC_CARD_REFUSED" || r.child === "payments") && get().card !== null) {
        set({ card: null, cardNote: cardNoteOf(r.reason), clientKey: newClientKey() });
        keepBasket();
        return requoteBasket();
      }
      // A line's words refused (longer than the item takes now, a mark it can't print, none taken any more): said on it.
      const refusedLine = refusedWordsLine(r);
      if (refusedLine !== null) {
        set({ wordsRefused: refusedLine.key, basketQuote: { key: String(ask), state: "failed", quote: null } });
        return;
      }
      if (r.code === "PUBLIC_RATE_LIMITED" && get().codes.length > 0) {
        set({ codeNote: { code: get().codes.at(-1) ?? "", note: "too-many" } });
      } else if (r.code === "PUBLIC_RATE_LIMITED" && get().reward !== null) {
        set({ reward: null, rewardNote: { kind: "tooMany" }, clientKey: newClientKey() });
        return requoteBasket();
      }
      // A bank-transfer shop prices only for a signed-in customer.
      if (r.code === "PUBLIC_REF_NOT_FOUND" && pay === "transfer") {
        set({ basketQuote: { key: String(ask), state: "signIn", quote: null } });
        return;
      }
      if (r.code === "PUBLIC_SWITCHED_OFF") {
        set({ offer: await s.port.payments().available() });
        if (payMethod() !== pay) return requoteBasket();
        set({ basketQuote: { key: String(ask), state: "closed", quote: null } });
        return;
      }
    }
    set({ basketQuote: { key: String(ask), state: "failed", quote: null } });
  }
}

/**
 * Whether a quote says a gift card the basket sells would be refused: a no of the gift-card ledger (`value`) with no
 * card typed in to pay, so the no is about a card being made. Adminium tells a shopper only "not valid", never which.
 */
export function giftNotSold(quote: Quote | null, card: string | null): boolean {
  return card === null && (quote?.postings.some((p) => p.ledger === "value" && p.state === "refused") ?? false);
}

/** Whether a quote's no of the gift-card ledger is the add-on's being switched off: Offers' own no names its reason. */
export function switchedOff(quote: Quote | null): boolean {
  return quote?.postings.some((p) => p.ledger === "value" && p.state === "refused" && p.reason === undefined) ?? false;
}

/** Whether a quote says some ledger cannot take the order right now (stock or gift cards unreachable). */
export function unavailable(quote: Quote | null): boolean {
  return quote?.postings.some((p) => p.state === "unavailable") ?? false;
}

/** Pieces in the basket, for the header's badge. */
export function basketPieces(s: Pick<ShopState, "basket" | "gifts">): number {
  return s.basket.reduce((n, l) => n + l.qty, 0) + s.gifts.length;
}

/** Open the sign-in as a sheet over this screen. */
export function openSignIn(open = true): void {
  set({ signInSheet: open });
}

export function openDrawer(open = true): void {
  set({ drawer: open });
  if (open) void requoteBasket();
}
