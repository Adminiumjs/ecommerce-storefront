/**
 * THE LEGAL BAND: the shop's legal pages and "Cancel a contract", on every
 * screen, outside every slot.
 *
 * Plan 83 (N8). A skin may redraw the footer, and a skin's footer might leave
 * the legal pages out; this band is the shop's own and is drawn after the
 * footer slot on every screen, the checkout included (which has no footer,
 * N3). It is never a slot or a host, so no skin reaches it; the kit's scan
 * checks it is there and seen (`[data-kit-band]`).
 *
 * OS-L (P4 A, CD3): the legal notice, the terms, privacy, the withdrawal
 * information (EU) and shipping, and apart from them the withdrawal button
 * "Cancel a contract" (EU; § 356a BGB, "Vertrag widerrufen"), which needs no
 * sign-in. Product research, not legal advice.
 *
 * Skin contract 1.2: a skin's footer may place the same links as the `legal`
 * host (`LegalHost`), drawn by the shop and kept whole by the kit like every
 * host. While that host is on the page and can be seen, the band steps aside,
 * so the links are shown once; anywhere it is not (the checkout, a skin
 * without it, a host a skin hid), the band is drawn as before.
 */
import { FileX } from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import { create } from "zustand";

import "./legal.css";

import { useI18n, type MessageKey } from "../i18n/index.tsx";
import { ShopLink } from "./parts.tsx";
import type { ShopView } from "./route.ts";
import { useShop } from "./store.ts";

/** The band's links, in P4's order; `eu` ones only while the shop's EU parts are on. */
const LINKS: { view: ShopView; label: MessageKey; eu?: true }[] = [
  { view: "legalNotice", label: "legal.band.legalNotice" },
  { view: "terms", label: "shop.footer.terms" },
  { view: "privacy", label: "shop.footer.privacy" },
  { view: "withdrawalInfo", label: "legal.band.withdrawal", eu: true },
  { view: "helpShipping", label: "shop.footer.shipping" },
];

/** Whether a skin's footer shows the legal links itself (the `legal` host), seen on the page. */
export const useLegalPlaced = create<{ placed: boolean }>(() => ({ placed: false }));

/** Whether this element can be seen: drawn, not hidden or see-through (itself or above), and big enough to read. */
function seen(el: HTMLElement): boolean {
  if (typeof el.checkVisibility !== "function" || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
  const box = el.getBoundingClientRect();
  if (box.width < 24 || box.height < 24) return false;
  for (let at: HTMLElement | null = el; at !== null; at = at.parentElement) {
    if (Number(getComputedStyle(at).opacity) < 0.5) return false;
  }
  return true;
}

/** The legal links where a skin's footer places them: the band's links, the shop's own. */
export function LegalHost() {
  const { t } = useI18n();
  const euOn = useShop((s) => s.base?.settings.euOn === true);
  const here = useShop((s) => s.view);
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el === null) return;
    // Only a skin's footer counts: Northline never places this host, and the band stays.
    const check = () => useLegalPlaced.setState({ placed: el.closest("[data-kit-slot]") !== null && seen(el) });
    check();
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(check) : null;
    observer?.observe(el);
    return () => {
      observer?.disconnect();
      useLegalPlaced.setState({ placed: false });
    };
  }, []);
  return (
    <nav ref={ref} className="nl-legal-links" data-legal-host="" aria-label={t("shop.band.label")}>
      {LINKS.filter((l) => l.eu !== true || euOn).map((l) => (
        <ShopLink key={l.view} to={{ view: l.view }} className="nl-legal-link" aria-current={here === l.view ? "page" : undefined}>
          {t(l.label)}
        </ShopLink>
      ))}
      {euOn && (
        <ShopLink to={{ view: "withdraw" }} className="nl-legal-link nl-legal-cancel" aria-current={here === "withdraw" ? "page" : undefined}>
          <FileX size={14} aria-hidden="true" />
          {t("legal.band.cancel")}
        </ShopLink>
      )}
    </nav>
  );
}

export function LegalBand() {
  const { t } = useI18n();
  const euOn = useShop((s) => s.base?.settings.euOn === true);
  const here = useShop((s) => s.view);
  const placed = useLegalPlaced((s) => s.placed);
  // A shop Adminium closed without a key to read anything by has no legal texts to link to: only its "closed".
  const nothing = useShop((s) => s.gate !== null && s.base === null);
  if (placed || nothing) return null;
  return (
    <nav className="nl-band" data-kit-band="" data-noprint="" aria-label={t("shop.band.label")}>
      <div className="nl-band-row">
        {LINKS.filter((l) => l.eu !== true || euOn).map((l) => (
          <ShopLink key={l.view} to={{ view: l.view }} className="nl-band-link" aria-current={here === l.view ? "page" : undefined}>
            {t(l.label)}
          </ShopLink>
        ))}
        {euOn && (
          <ShopLink to={{ view: "withdraw" }} className="nl-band-cancel" data-band-cancel="" aria-current={here === "withdraw" ? "page" : undefined}>
            <FileX size={14} aria-hidden="true" />
            {t("legal.band.cancel")}
          </ShopLink>
        )}
      </div>
    </nav>
  );
}
