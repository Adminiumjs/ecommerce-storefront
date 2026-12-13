/**
 * The shop's side: its header and footer (skin slots, `skin/`), the
 * checkout's own header, the hosts' pop-ups (the phone's menu sheet, the
 * basket drawer, the sign-in sheet), the toasts and the one live region, and
 * the screen the address names. Each screen is drawn by its own module under
 * `screens/`.
 */
import { onVisibleAgain } from "@adminiumjs/skin-kit/loader";
import { CircleCheck, Info } from "lucide-react";
import { useEffect, useLayoutEffect, useSyncExternalStore, type ReactNode } from "react";

// The contract button's look with no skin on (the kit's), before the shop's own sheet.
import "@adminiumjs/skin-kit/contract.css";
// The owner's pages as the kit draws them (`screens/OwnerPage.tsx`), on the shop's tokens, under the shop's own sheet.
import "@adminiumjs/skin-kit/page.css";
import "./shop.css";
// The owner's theme layer as Outfitter draws it: the tagline, the footer's own lines, the preview's band.
import "./owner.css";
// Last of the shop's own sheets: the contract button keeps the shop's look under a built-in skin (CD32).
import "./contract-lock.css";

import { useI18n } from "../i18n/index.tsx";
import { attachShopUrl, type Place } from "./route.ts";
import { drawnView, go, goView, loadShop, onShopNavigate, useShop, type DrawnView } from "./store.ts";
import { LegalBand } from "./LegalBand.tsx";
import { forgetPages, readPageList } from "./pages.ts";
import { applyTheme, savedTheme } from "./Preferences.tsx";
import { HostLayers, resetHosts } from "./skin/hosts.tsx";
import { skinOf, useWornSkin, WornSkin } from "./looks/index.ts";
import { isRulesScreen, ShopSkin, SKIN } from "./skin/kit.tsx";
import { applyBrand, packageLook } from "./brand.ts";
import { LOOKS } from "./looks/data.ts";
import { useOwnerLook } from "./owner-look.ts";
import { PreviewBand } from "./PreviewBand.tsx";
import { AnnouncementSlot, FooterSlot, HeaderSlot } from "./skin/points.tsx";
import { BasketDrawer, BasketScreen } from "./screens/Basket.tsx";
import { HomeScreen } from "./screens/Home.tsx";
import { ProductScreen } from "./screens/Product.tsx";
import { ShopScreen } from "./screens/Shop.tsx";
import { CheckoutScreen } from "./screens/Checkout.tsx";
import { AccountScreen, FindScreen, OrderReturnScreen, OrderScreen, SignInScreen, SignInSheet } from "./screens/After.tsx";
import { AboutScreen, GiftBalanceScreen, GiftCardsScreen, HelpContactScreen, HelpShippingScreen, HelpSizesScreen, MissingScreen, NewsThanksScreen, PrivacyScreen, TermsScreen } from "./screens/Pages.tsx";
import { LegalNoticeScreen, WithdrawalInfoScreen, WithdrawScreen } from "./screens/Legal.tsx";
import { GateScreen } from "./screens/Gate.tsx";
import { OwnerPageScreen } from "./screens/OwnerPage.tsx";
import { ReviewLinkScreen, ReviewsScreen } from "./reviews.tsx";
import { useCountedVisits } from "./visits.ts";
import { ShopVisitBanner } from "./Visits.tsx";

/** Before the paint in a browser; after it where there is no page to paint (a server's render). */
const useBeforePaint = typeof document === "undefined" ? useEffect : useLayoutEffect;

function Screen({ view }: { view: DrawnView }): ReactNode {
  switch (view) {
    // The customer surface keeps the shop from this visitor: closed, sign in, or not invited.
    case "gate":
      return <GateScreen />;
    case "home":
      return <HomeScreen />;
    case "shop":
    case "search":
      return <ShopScreen />;
    case "product":
      return <ProductScreen />;
    case "basket":
      return <BasketScreen />;
    case "checkout":
      return <CheckoutScreen />;
    case "order":
      return <OrderScreen />;
    case "orderReturn":
      return <OrderReturnScreen />;
    case "find":
      return <FindScreen />;
    case "signIn":
      return <SignInScreen />;
    case "account":
      return <AccountScreen />;
    case "giftCards":
      return <GiftCardsScreen />;
    case "giftBalance":
      return <GiftBalanceScreen />;
    case "helpShipping":
      return <HelpShippingScreen />;
    case "helpSizes":
      return <HelpSizesScreen />;
    case "helpContact":
      return <HelpContactScreen />;
    case "about":
      return <AboutScreen />;
    case "privacy":
      return <PrivacyScreen />;
    case "terms":
      return <TermsScreen />;
    case "legalNotice":
      return <LegalNoticeScreen />;
    case "withdrawalInfo":
      return <WithdrawalInfoScreen />;
    case "withdraw":
      return <WithdrawScreen />;
    case "newsThanks":
      return <NewsThanksScreen />;
    case "reviews":
      return <ReviewsScreen />;
    case "review":
      return <ReviewLinkScreen />;
    // One of the owner's pages: a Landing page, a skin package's own, or the 404.
    case "page":
      return <OwnerPageScreen />;
    case "missing":
      return <MissingScreen />;
  }
}

function Loading() {
  const { t } = useI18n();
  return (
    <div className="nl-page nl-skeleton" aria-busy="true">
      <span className="nl-sr">{t("shop.loading")}</span>
      <div className="nl-skel nl-skel--bar" />
      <div className="nl-skel nl-skel--hero" />
    </div>
  );
}

function Failed() {
  const { t } = useI18n();
  return (
    <main id="main" className="nl-page">
      <section className="nl-empty" aria-labelledby="nl-failed">
        <h1 id="nl-failed" className="nl-empty-title">
          {t("shop.failed.title")}
        </h1>
        <p className="nl-muted">{t("shop.failed.body")}</p>
        <button type="button" className="nl-btn nl-btn--accent" onClick={() => void loadShop()}>
          {t("shop.retry")}
        </button>
      </section>
    </main>
  );
}

function Toasts() {
  const { t } = useI18n();
  const toasts = useShop((s) => s.toasts);
  const last = toasts.at(-1);
  return (
    <div className="nl-toasts" aria-hidden={last === undefined}>
      {last !== undefined && (
        <div key={last.id} className="nl-toast">
          {last.tone === "ok" ? <CircleCheck size={16} aria-hidden="true" /> : <Info size={16} aria-hidden="true" />}
          <span>{t(last.key, last.params)}</span>
        </div>
      )}
    </div>
  );
}

/** The one polite live region: toasts and the screens' announcements are read from here. */
function LiveRegion() {
  const { t } = useI18n();
  const said = useShop((s) => s.announce);
  const last = useShop((s) => s.toasts.at(-1));
  return (
    <div className="nl-sr" role="status" aria-live="polite">
      {said !== "" ? said : last === undefined ? "" : t(last.key, last.params)}
    </div>
  );
}

function SkipLink() {
  const { t } = useI18n();
  return (
    <a href="#main" className="nl-skip">
      {t("shop.skip")}
    </a>
  );
}

/** Open the screen a place names, from the address bar or the back button. */
export function openFromAddress(place: Place): void {
  go(place, false);
}

/** Point the page's tab icon at `url` (the shop's tab icon or logo), whatever the build's own icon was. */
export function showTabIcon(url: string): void {
  let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (link === null) {
    link = document.createElement("link");
    link.rel = "icon";
    document.head.append(link);
  }
  // The logo is a picture of any type: the build's icon said SVG.
  link.removeAttribute("type");
  if (link.getAttribute("href") !== url) link.href = url;
}

export default function ShopApp() {
  // The screen the address names, or the surface's gate in its place.
  const view = useShop(drawnView);
  const loading = useShop((s) => s.loading);

  useEffect(() => {
    // The theme the shopper chose on an earlier visit, before anything is drawn in the device's.
    applyTheme(savedTheme());
    // A fresh page: the menu shut and the search empty, as a header's own state always started.
    resetHosts();
    const url = attachShopUrl(openFromAddress);
    useShop.setState({ place: url.current(), view: url.current().view });
    onShopNavigate((next) => url.push(next));
    // The owner's live pages are read once the shop is, and again when the tab is shown again: a page switched on or
    // off meanwhile shows, and one opened again is read again.
    void loadShop().then(() => readPageList());
    const stopPages = onVisibleAgain(() => {
      forgetPages();
      void readPageList();
    }, 0);
    return () => {
      stopPages();
      onShopNavigate(null);
      url.detach();
    };
  }, []);

  // A shop with one language (Settings) is always in it, whatever the browser asks or a shopper chose before.
  const { locale, setLocale } = useI18n();
  const only = useShop((s) => s.base?.settings.shopLanguage ?? null);
  useEffect(() => {
    if (only !== null && locale !== only) setLocale(only);
  }, [only, locale, setLocale]);

  // The tab's title is the shop's own name; a shop closed with nothing read at all says it is closed.
  const name = useShop((s) => s.base?.settings.name ?? "");
  const { t } = useI18n();
  const bare = useShop((s) => s.gate !== null && s.base === null);
  // An owner's page puts its own title in the tab (`screens/OwnerPage.tsx`), and the shop's name back after it.
  const ownPage = view === "page";
  useEffect(() => {
    if (ownPage) return;
    if (name !== "") document.title = name;
    else if (bare) document.title = t("gate.closed.title");
  }, [name, bare, t, ownPage]);

  // The tab's icon is the shop's own from Settings: its tab icon, else its logo; without either, the icon the build ships.
  const tabIcon = useShop((s) => s.base?.settings.tabIconUrl ?? s.base?.settings.logoUrl ?? null);
  useEffect(() => {
    if (tabIcon !== null) showTabIcon(tabIcon);
  }, [tabIcon]);

  // The built-in skin the owner chose (or Outfitter; a preview's while this tab is one), worn before the paint; a skin
  // package draws over it.
  const look = useOwnerLook();
  const worn = skinOf(look.skin);
  useWornSkin(worn);
  // Then the owner's theme (`theme.ts`), every colour held to AA in both themes over the look worn, a skin package's
  // own colours where one is loaded (`brand.ts`): before the paint, so the first frame is drawn in both. Taken away
  // with the shop's pages (the demo draws the desk on the same page).
  const pkg = useSyncExternalStore(SKIN.subscribe, () => SKIN.getState().skin, () => null);
  const themeKey = JSON.stringify(look.theme);
  useBeforePaint(() => applyBrand(JSON.parse(themeKey) as typeof look.theme, packageLook(LOOKS[worn], pkg?.tokens ?? null), { packageWorn: pkg !== null }), [themeKey, worn, pkg]);

  // Each screen the shopper is shown, and each product they look at, told to Adminium once a change (Visitors).
  useCountedVisits();

  // A new screen starts at its top.
  useEffect(() => {
    // jsdom has no layout to scroll: the tests' window says so in its user agent.
    if (typeof navigator !== "undefined" && /jsdom/i.test(navigator.userAgent)) return;
    window.scrollTo?.(0, 0);
  }, [view]);

  // Closed by Adminium with nothing read at all (no key): no name, no look, no legal texts; only "closed".
  if (bare) {
    return (
      <ShopSkin view="gate">
        <div className="nl-app">
          <LiveRegion />
          <GateScreen />
        </div>
      </ShopSkin>
    );
  }
  return (
    <WornSkin.Provider value={worn}>
    <ShopSkin view={view}>
    <div className="nl-app">
      <LiveRegion />
      <SkipLink />
      {/* A skin preview's band, while this tab is one the desk's Skin pane opened: above everything, in no slot. */}
      <PreviewBand />
      {/* The checkout wears the shop's own header and footer too (skin contract 1.3, owner 2026-12-01). */}
      <AnnouncementSlot />
      <HeaderSlot />
      {/* On a rules screen the main content keeps the shop's own text faces, whatever the skin's (K-D1). */}
      <div className="nl-slot" {...(isRulesScreen(view) ? { "data-kit-rules-main": "" } : {})}>
        {loading === "loading" ? <Loading /> : loading === "failed" ? <Failed /> : <Screen view={view} />}
      </div>
      <FooterSlot />
      {/* The shop's own legal links, after the footer, on every screen: outside every slot (N8). */}
      <LegalBand />
      {/* What a host opens draws here, outside every slot. */}
      <HostLayers />
      <BasketDrawer />
      <SignInSheet />
      <Toasts />
      {/* The visit banner, the server's own words: outside every slot, so no skin reaches it. */}
      <ShopVisitBanner />
    </div>
    </ShopSkin>
    </WornSkin.Provider>
  );
}

export { goView };
