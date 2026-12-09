/**
 * ONE OF THE OWNER'S PAGES, AT `/pages/<address>`, inside the shop's own
 * header and footer and in the skin it wears: a free screen (skin contract
 * 1.4).
 *
 * A Landing page the owner made on the dashboard, as Adminium serves it to
 * this install (`_pages/`, a Landing pages add-on attached and switched on,
 * on a surface open to everyone; `../pages-read.ts`), drawn by the skin
 * kit's page renderer; where there is none at that address, the worn skin
 * package's own page of that address; else the shop's own "that page isn't
 * here". A draft, a page switched off and a page nobody made are the same
 * answer. The Landing page wins an address both have: the owner switches it
 * off to show the skin's. The kit checks every document again before it
 * draws it, draws text as text, and takes pictures and links only through
 * the shop (`pictureUrl`, the shop's own link). With no Landing pages
 * add-on the screen is the not-found page.
 *
 * The tab's title is the page's, then the shop's name (the kit's
 * `usePageHead`, as Adminium serves the page's own head at this address);
 * the kit's page sheet is loaded with the shop's (`../ShopApp.tsx`).
 */
import { isPageAddress } from "@adminiumjs/skin-kit";
import { PageView, SkinPage, usePageHead } from "@adminiumjs/skin-kit/react";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Camera,
  Check,
  ChevronRight,
  Clock,
  Coffee,
  Gift,
  Heart,
  Home,
  Info,
  Leaf,
  Lock,
  Mail,
  MapPin,
  Menu,
  Move,
  Music,
  Phone,
  Scissors,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  ThumbsUp,
  Truck,
  Users,
  Utensils,
  VolumeX,
  Wind,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { useEffect, type ReactNode } from "react";

import { useI18n } from "../../i18n/index.tsx";
import { pageRead, readPage, usePages } from "../pages.ts";
import { SKIN } from "../skin/kit.tsx";
import { pageRoute } from "../skin/routes.ts";
import { useShop } from "../store.ts";
import { MissingScreen } from "./Pages.tsx";

/** A page's icons: the closed list of the site format (the Landing pages' twenty, then its own), each drawn as the shop draws its own. */
const PAGE_ICONS: Readonly<Record<string, LucideIcon>> = {
  check: Check,
  star: Star,
  heart: Heart,
  "shield-check": ShieldCheck,
  clock: Clock,
  calendar: Calendar,
  "map-pin": MapPin,
  phone: Phone,
  mail: Mail,
  truck: Truck,
  leaf: Leaf,
  sparkles: Sparkles,
  zap: Zap,
  wind: Wind,
  "volume-x": VolumeX,
  move: Move,
  users: Users,
  wrench: Wrench,
  "thumbs-up": ThumbsUp,
  lock: Lock,
  // The site format's own, after the Landing pages' twenty.
  "arrow-right": ArrowRight,
  "arrow-left": ArrowLeft,
  "chevron-right": ChevronRight,
  menu: Menu,
  search: Search,
  "shopping-bag": ShoppingBag,
  utensils: Utensils,
  coffee: Coffee,
  scissors: Scissors,
  camera: Camera,
  music: Music,
  gift: Gift,
  home: Home,
  info: Info,
};

function pageIcon(name: string, className: string | undefined): ReactNode {
  const Drawn = Object.hasOwn(PAGE_ICONS, name) ? PAGE_ICONS[name] : undefined;
  return Drawn === undefined ? null : (
    <span className={className}>
      <Drawn size={20} aria-hidden="true" />
    </span>
  );
}

/** A picture's address as the read gave it (its `src`, or a version 1 page's `file`): only a path on the shop's host, which the kit checks again. */
const sitePath = (file: string): string | null => (file.startsWith("/") && !file.startsWith("//") && !file.includes("\\") ? file : null);

/** Another page by its address, followed by the shop's own router; an address no page may have, no link. */
const toPage = (key: string): string | null => (isPageAddress(key) ? pageRoute(key) : null);

export function OwnerPageScreen() {
  const { t } = useI18n();
  const address = useShop((s) => (s.view === "page" ? (s.place.address ?? null) : null));
  const name = useShop((s) => s.base?.settings.name ?? "");
  const read = usePages((s) => pageRead(s, address));
  const skinPages = SKIN.usePages();
  const valid = address !== null && isPageAddress(address);

  useEffect(() => {
    if (valid) void readPage(address);
  }, [valid, address, read === undefined]);

  // The page's title and description in the tab while it shows, the shop's name after it.
  usePageHead(read ?? null, name === "" ? null : name);

  if (!valid) return <MissingScreen />;
  if (read === undefined) {
    return (
      <main id="main" className="nl-page nl-owner-page" aria-busy="true">
        <span className="nl-sr">{t("ownPage.loading")}</span>
        <div className="nl-skel nl-skel--hero" />
      </main>
    );
  }
  if (read === null) {
    // No Landing page here: the worn skin package's own page of this address, if it has one; else the 404.
    if (!skinPages.some((p) => p.address === address)) return <MissingScreen />;
    return (
      <main id="main" className="nl-page nl-owner-page nl-fade">
        <SkinPage address={address} fallback={<MissingScreen inside />} />
      </main>
    );
  }
  return (
    <main id="main" className="nl-page nl-owner-page nl-fade">
      <PageView page={read} kind="served" pictureUrl={sitePath} pageRoute={toPage} renderLink={SKIN.renderLink} renderIcon={pageIcon} fallback={<MissingScreen inside />} />
    </main>
  );
}
