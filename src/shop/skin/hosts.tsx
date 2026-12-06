/**
 * THE SHOP'S OWN CONTROLS A SLOT MAY PLACE, IN ONE PLACE.
 *
 * A skin draws its header and footer from data, but it never draws the
 * search, the basket, the sign-in, the menu, the categories' nav, the
 * language and theme menus or the newsletter box: those are the shop's, with
 * their behaviour, their words and their accessibility, and a slot only says
 * where each one goes (`<Host id="basket" />`). Northline places them where
 * they always were.
 *
 * WHAT A HOST OPENS DRAWS OUTSIDE EVERY SLOT. The menu sheet, the basket
 * drawer and the sign-in sheet are drawn once, at the app's root
 * (`HostLayers`, beside the toasts), never inside the slot that placed the
 * button: a skin's CSS reaches only its own slot, so it cannot hide, clip or
 * restyle a dialog. The language and theme menus are native selects (the
 * browser draws their lists); the search has no list of its own.
 *
 * `news` may be drawn as off (`data-kit-host-off`); today it is always on.
 * `language` is drawn as off in a shop with one language (Settings).
 * `legal` (contract 1.2, footer only) is the legal band's links: while a skin's
 * footer shows it, the band after the footer steps aside (`LegalBand.tsx`).
 *
 * While the customer surface keeps the shop from the visitor (closed, sign
 * in, not invited) the search, the categories, the account, the basket, the
 * menu and the newsletter box draw nothing: there is nothing behind them to
 * open. The theme and language menus and the legal links stay.
 *
 * The owner's pages (contract 1.4, `/pages/<address>`) are named after the
 * shop's own places: in the phone's menu sheet, for every skin, and in the
 * header's nav where Northline's own header draws it (`NavHost`'s `pages`,
 * its slot's own props); a skin package draws its header's `pages` itself.
 *
 * A product's page (contract 1.1) adds four, for `product.info` only: its
 * pictures (`gallery`), its choices and Add to basket (`buy`), Inventory's
 * words (`stock`) and the link to its reviews (`rating`, empty with none).
 * They live in `screens/ProductParts.tsx`, beside the page.
 */
import { Menu, Search, ShoppingBasket, User, X } from "lucide-react";
import { useEffect, useRef, useState, type ComponentType } from "react";
import { create } from "zustand";

import { useI18n, type MessageKey } from "../../i18n/index.tsx";
import { count } from "../format.ts";
import { CategoryIcon, ShopLink, useDialog } from "../parts.tsx";
import { LanguagePicker, ThemePicker } from "../Preferences.tsx";
import { NewsBox } from "../screens/PagesNews.tsx";
import { BuyHost, GalleryHost, RatingHost, StockHost } from "../screens/ProductParts.tsx";
import { LegalHost } from "../LegalBand.tsx";
import { PrintButton } from "../screens/Legal.tsx";
import { useNarrow } from "../narrow.ts";
import { basketPieces, go, NONE, openDrawer, useShop, type ShopView } from "../store.ts";
import { Mono } from "../words.tsx";
import { useOwnerPages } from "./kit.tsx";
import type { HostId, Link } from "./props.ts";
import { placeOfRoute } from "./routes.ts";

/** Below this width the categories and the search live in the menu sheet: drawn once, so a reader meets one of each. */
const WIDE = 1024;

/** What the header's hosts share: whether the menu sheet and the search panel are open, and the words typed in either search. */
export const useHosts = create<{ menu: boolean; search: boolean; query: string }>(() => ({ menu: false, search: false, query: "" }));

const setQuery = (query: string) => useHosts.setState({ query });

function search(): void {
  const q = useHosts.getState().query.trim();
  if (q === "") return;
  useHosts.setState({ menu: false, search: false });
  go({ view: "search", q });
}

/** For tests and a fresh page: the menu shut and the search empty. */
export function resetHosts(): void {
  useHosts.setState({ menu: false, search: false, query: "" }, true);
}

function SearchForm({ inMenu }: { inMenu: boolean }) {
  const { t } = useI18n();
  const query = useHosts((s) => s.query);
  return (
    <form
      role="search"
      className={inMenu ? "nl-search nl-search--menu" : "nl-search nl-search--pop"}
      onSubmit={(e) => {
        e.preventDefault();
        search();
      }}
    >
      <Search size={inMenu ? 17 : 15} aria-hidden="true" className="nl-search-icon" />
      <input type="search" className="nl-search-input" aria-label={t("shop.search")} placeholder={t("shop.search.placeholder")} value={query} onChange={(e) => setQuery(e.target.value)} />
    </form>
  );
}

/** Whether the surface's gate is up: the shop's own places are not the visitor's to open. */
const useGated = () => useShop((s) => s.gate !== null);

/**
 * The search on a wide screen: an icon in the header whose field opens in a small panel under it, so the header keeps
 * its room for the shop's links (owner, 2026-12-01). The panel draws at the app's root (`HostLayers`), like the menu
 * sheet: a skin's header is its own paint box and stacks each host on its own, so a panel inside it hid behind the
 * next row. On a narrow screen the search lives in the menu sheet. Behind a surface's gate there is nothing to search.
 */
function SearchHost() {
  const { t } = useI18n();
  const narrow = useNarrow(WIDE);
  const open = useHosts((s) => s.search);
  const gated = useGated();
  if (narrow || gated) return null;
  return (
    <span className="nl-search-host nl-wide">
      <button type="button" className="nl-icon-btn" data-host-opener="search" aria-label={t("shop.search")} aria-expanded={open} aria-haspopup="dialog" onClick={() => useHosts.setState({ search: !open })}>
        <Search size={18} aria-hidden="true" />
      </button>
    </span>
  );
}

/** Where the search panel sits: under its icon, its right edge on the icon's, in the window's own coordinates. */
function anchorOfSearch(): { top: number; right: number } | null {
  const icon = document.querySelector<HTMLElement>('[data-host-opener="search"]');
  if (icon === null) return null;
  const box = icon.getBoundingClientRect();
  return { top: Math.round(box.bottom + 8), right: Math.max(8, Math.round(document.documentElement.clientWidth - box.right)) };
}

/** The search panel the header's icon opens: Escape, a press outside it or a search shuts it, the focus back on the icon. */
function SearchPanel() {
  const narrow = useNarrow(WIDE);
  const gated = useGated();
  const open = useHosts((s) => s.search) && !narrow && !gated;
  const box = useRef<HTMLDivElement | null>(null);
  const [at, setAt] = useState<{ top: number; right: number } | null>(null);
  useEffect(() => {
    if (!open) return;
    const place = () => setAt(anchorOfSearch());
    place();
    const close = (refocus: boolean) => {
      useHosts.setState({ search: false });
      if (refocus) document.querySelector<HTMLElement>('[data-host-opener="search"]')?.focus();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close(true);
    };
    const onPress = (e: PointerEvent) => {
      const target = e.target as Element | null;
      if (box.current?.contains(target) === true || target?.closest('[data-host-opener="search"]') != null) return;
      close(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPress);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, { passive: true });
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPress);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place);
    };
  }, [open]);
  useEffect(() => {
    if (open && at !== null) box.current?.querySelector<HTMLInputElement>("input")?.focus();
  }, [open, at !== null]);
  if (!open || at === null) return null;
  return (
    <div ref={box} className="nl-search-layer" style={{ top: at.top, right: at.right }}>
      <SearchForm inMenu={false} />
    </div>
  );
}

/** The pages after the categories, in the header on a wide screen and in the menu sheet on a narrow one: one list, so both screens offer the same. */
const MENU_EXTRAS: [ShopView, MessageKey][] = [
  ["giftCards", "shop.nav.giftCards"],
  ["helpShipping", "shop.nav.help"],
];

/** Whether a page's link is the page on screen. */
function onPage(view: ShopView, place: { address?: string | null }, to: Link["to"]): "page" | undefined {
  const at = placeOfRoute(to);
  return at !== null && at.view === "page" && view === "page" && place.address === at.address ? "page" : undefined;
}

/**
 * The categories, the current one marked, then gift cards and help: in the header on a wide screen, in the menu sheet
 * on a narrow one. `pages`, the owner's pages after them, where Northline's own header places it (its slot's props).
 */
export function NavHost({ pages = [] }: { pages?: readonly Link[] }) {
  const { t } = useI18n();
  const narrow = useNarrow(WIDE);
  const view = useShop((s) => s.view);
  const place = useShop((s) => s.place);
  const categories = useShop((s) => s.base?.categories ?? NONE);
  const gated = useGated();
  if (narrow || gated) return null;
  const current = (slug: string | null) => (view === "shop" && (place.slug ?? null) === slug ? "page" : undefined);
  return (
    <nav aria-label={t("shop.home.categories")} className="nl-nav nl-wide">
      <ShopLink to={{ view: "shop" }} className="nl-nav-item" aria-current={current(null)}>
        {t("shop.nav.all")}
      </ShopLink>
      {categories.map((c) => (
        <ShopLink key={String(c.id)} to={{ view: "shop", slug: c.slug }} className="nl-nav-item" aria-current={current(c.slug)}>
          {c.name}
        </ShopLink>
      ))}
      <span className="nl-nav-rule nl-nav-extra" aria-hidden="true" />
      {MENU_EXTRAS.map(([extra, key]) => (
        <ShopLink key={extra} to={{ view: extra }} className="nl-nav-item nl-nav-extra" aria-current={view === extra ? "page" : undefined}>
          {t(key)}
        </ShopLink>
      ))}
      {pages.flatMap((page) => {
        const at = placeOfRoute(page.to);
        return at === null
          ? []
          : [
              <ShopLink key={page.to} to={at} className="nl-nav-item nl-nav-extra" aria-current={onPage(view, place, page.to)}>
                {page.label}
              </ShopLink>,
            ];
      })}
    </nav>
  );
}

/** Two letters for the account button: the customer's initials, as their name gives them. */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : "")).toUpperCase();
}

/** Sign in, or the signed-in customer's initials leading to their account. */
function AccountHost() {
  const { t } = useI18n();
  const customer = useShop((s) => s.customer);
  if (useGated()) return null;
  if (customer === null) {
    return (
      // The icon alone, its words for a reader (owner, 2026-12-01: the header has no room for "Sign in").
      <ShopLink to={{ view: "signIn" }} className="nl-icon-btn" aria-label={t("shop.nav.signIn")} title={t("shop.nav.signIn")}>
        <User size={18} aria-hidden="true" />
      </ShopLink>
    );
  }
  return (
    <ShopLink to={{ view: "account" }} className="nl-avatar" aria-label={t("shop.nav.account")}>
      {initials(customer.name || customer.email)}
    </ShopLink>
  );
}

/** The basket button and its count; it opens the drawer, which draws at the app's root. */
function BasketHost() {
  const { t, locale } = useI18n();
  const pieces = useShop((s) => basketPieces(s));
  if (useGated()) return null;
  return (
    <button type="button" className="nl-icon-btn nl-basket-btn" aria-label={t("shop.nav.basketAria", { count: count(pieces, locale) }, pieces)} aria-haspopup="dialog" onClick={() => openDrawer(true)}>
      <ShoppingBasket size={18} aria-hidden="true" />
      {pieces > 0 && (
        <span className="nl-badge" aria-hidden="true">
          {count(pieces, locale)}
        </span>
      )}
    </button>
  );
}

/** The menu button on a narrow screen; its sheet draws at the app's root (`HostLayers`). */
function MenuHost() {
  const { t } = useI18n();
  const narrow = useNarrow(WIDE);
  const gated = useGated();
  if (!narrow || gated) return null;
  return (
    <button type="button" className="nl-icon-btn nl-narrow" data-host-opener="menu" aria-label={t("shop.nav.openMenu")} aria-haspopup="dialog" onClick={() => useHosts.setState({ menu: true })}>
      <Menu size={18} aria-hidden="true" />
    </button>
  );
}

/** Print this page: the `print` host of `page.text` (contract 1.4), on a legal page only (`kit.tsx` draws it off elsewhere). */
function PrintHost() {
  const { t } = useI18n();
  return <PrintButton label={t("legal.print")} />;
}

function NewsHost() {
  return useGated() ? null : <NewsBox />;
}

/** Every host, by its id: the one registry a slot's `<Host>` reads. */
export const HOSTS: Record<HostId, ComponentType> = {
  search: SearchHost,
  basket: BasketHost,
  account: AccountHost,
  menu: MenuHost,
  nav: NavHost,
  theme: ThemePicker,
  language: LanguagePicker,
  news: NewsHost,
  gallery: GalleryHost,
  buy: BuyHost,
  stock: StockHost,
  rating: RatingHost,
  legal: LegalHost,
  print: PrintHost,
};

/** A host where a slot places it: the shop's own control, drawn by the shop. */
export function Host({ id }: { id: HostId }) {
  const Draw = HOSTS[id];
  return <Draw />;
}

/** The phone's menu: the search, the categories with their counts, gift cards, help, sign-in or the account, and the owner's pages. */
function MenuSheet() {
  const { t, locale } = useI18n();
  const open = useHosts((s) => s.menu);
  const categories = useShop((s) => s.base?.categories ?? NONE);
  const signedIn = useShop((s) => s.customer !== null);
  const view = useShop((s) => s.view);
  const place = useShop((s) => s.place);
  const pages = useOwnerPages();
  const total = categories.reduce((n, c) => n + c.count, 0);
  const close = () => {
    useHosts.setState({ menu: false });
    document.querySelector<HTMLElement>('[data-host-opener="menu"]')?.focus();
  };
  // A link changes the screen behind the sheet, so it shuts the sheet too, as the search does.
  const leave = () => useHosts.setState({ menu: false });
  const ref = useDialog(open, close);
  if (!open) return null;
  return (
    <div className="nl-scrim nl-scrim--top" onClick={close}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label={t("shop.nav.menu")} className="nl-menu" onClick={(e) => e.stopPropagation()}>
        <div className="nl-sheet-head">
          <span className="nl-sheet-title">{t("shop.nav.menu")}</span>
          <button type="button" className="nl-icon-btn" aria-label={t("shop.close")} onClick={close}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <SearchForm inMenu />
        <nav aria-label={t("shop.nav.menu")} className="nl-menu-nav">
          <ShopLink to={{ view: "shop" }} className="nl-menu-item" onClick={leave}>
            <CategoryIcon name="store" size={18} />
            {t("shop.nav.all")}
            <Mono className="nl-menu-count">{count(total, locale)}</Mono>
          </ShopLink>
          {categories.map((c) => (
            <ShopLink key={String(c.id)} to={{ view: "shop", slug: c.slug }} className="nl-menu-item" onClick={leave}>
              <CategoryIcon name={c.icon} size={18} />
              {c.name}
              <Mono className="nl-menu-count">{count(c.count, locale)}</Mono>
            </ShopLink>
          ))}
          <div className="nl-rule" />
          {MENU_EXTRAS.map(([view, key]) => (
            <ShopLink key={view} to={{ view }} className="nl-menu-item nl-menu-item--extra" onClick={leave}>
              {t(key)}
            </ShopLink>
          ))}
          <ShopLink to={{ view: signedIn ? "account" : "signIn" }} className="nl-menu-item nl-menu-item--extra" onClick={leave}>
            {signedIn ? t("shop.nav.account") : t("shop.nav.signIn")}
          </ShopLink>
          {pages.flatMap((page) => {
            const at = placeOfRoute(page.to);
            return at === null
              ? []
              : [
                  <ShopLink key={page.to} to={at} className="nl-menu-item nl-menu-item--extra" aria-current={onPage(view, place, page.to)} onClick={leave}>
                    {page.label}
                  </ShopLink>,
                ];
          })}
        </nav>
      </div>
    </div>
  );
}

/**
 * The hosts' pop-ups that are not a screen's own: drawn at the app's root,
 * outside every slot. The basket drawer and the sign-in sheet were there
 * already; the menu sheet moved here from beside the header.
 */
export function HostLayers() {
  return (
    <>
      <MenuSheet />
      <SearchPanel />
    </>
  );
}
