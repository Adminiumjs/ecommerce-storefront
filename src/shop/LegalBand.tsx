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
 */
import { FileX } from "lucide-react";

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

export function LegalBand() {
  const { t } = useI18n();
  const euOn = useShop((s) => s.base?.settings.euOn === true);
  const here = useShop((s) => s.view);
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
