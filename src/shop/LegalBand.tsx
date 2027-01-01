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
 * sign-in. Product research, not legal advice. "Visit counting" sits beside
 * the links wherever the server counts something here (Adminium 0.3.98).
 * "Your legal guarantee rights" opens the EU's own notice (`GuaranteeNotice`).
 *
 * Skin contract 1.2: a skin's footer may place the same links as the `legal`
 * host (`LegalHost`), drawn by the shop and kept whole by the kit like every
 * host. While the kit measures that host as read (`useHostShown`: drawn, at
 * least 24 px each way, inside its slot, on top, its words at 4.5:1 on the
 * ground the skin chose), the band steps aside, so the links are shown once;
 * anywhere it is not (the checkout, a skin without it, a host a skin hid or
 * drew too faint to read), the band is drawn as before. It never steps aside
 * for a host that would not read.
 */
import { useHostShown } from "@adminiumjs/skin-kit/react";
import { FileX } from "lucide-react";

import "./legal.css";

import { useI18n, type MessageKey } from "../i18n/index.tsx";
import { GuaranteeNotice } from "./GuaranteeNotice.tsx";
import { ShopLink } from "./parts.tsx";
import type { ShopView } from "./route.ts";
import { useShop } from "./store.ts";
import { ShopVisitLink } from "./Visits.tsx";

/** The band's links, in P4's order; `eu` ones only while the shop's EU parts are on. */
const LINKS: { view: ShopView; label: MessageKey; eu?: true }[] = [
  { view: "legalNotice", label: "legal.band.legalNotice" },
  { view: "terms", label: "shop.footer.terms" },
  { view: "privacy", label: "shop.footer.privacy" },
  { view: "withdrawalInfo", label: "legal.band.withdrawal", eu: true },
  { view: "helpShipping", label: "shop.footer.shipping" },
];

/** The legal links where a skin's footer places them: the band's links, the shop's own. */
export function LegalHost() {
  const { t } = useI18n();
  const euOn = useShop((s) => s.base?.settings.euOn === true);
  const here = useShop((s) => s.view);
  // Only a skin's footer places it (Northline never does); the kit measures it there, as every placed host.
  return (
    <nav className="nl-legal-links" data-legal-host="" aria-label={t("shop.band.label")}>
      {LINKS.filter((l) => l.eu !== true || euOn).map((l) => (
        <ShopLink key={l.view} to={{ view: l.view }} className="nl-legal-link" aria-current={here === l.view ? "page" : undefined}>
          {t(l.label)}
        </ShopLink>
      ))}
      <GuaranteeNotice className="nl-legal-link nl-legal-notice" />
      {euOn && (
        <ShopLink to={{ view: "withdraw" }} className="nl-legal-link nl-legal-cancel" aria-current={here === "withdraw" ? "page" : undefined}>
          <FileX size={14} aria-hidden="true" />
          {t("legal.band.cancel")}
        </ShopLink>
      )}
      {/* "Visit counting" (Adminium 0.3.98): drawn only where the server says something is counted here. */}
      <ShopVisitLink className="nl-legal-link" />
    </nav>
  );
}

export function LegalBand() {
  const { t } = useI18n();
  const euOn = useShop((s) => s.base?.settings.euOn === true);
  const here = useShop((s) => s.view);
  // A skin's `legal` host the kit measured as read, somewhere on the page: the links are already shown once.
  const placed = useHostShown("legal");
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
        <GuaranteeNotice className="nl-band-link nl-legal-notice" />
        {euOn && (
          <ShopLink to={{ view: "withdraw" }} className="nl-band-cancel" data-band-cancel="" aria-current={here === "withdraw" ? "page" : undefined}>
            <FileX size={14} aria-hidden="true" />
            {t("legal.band.cancel")}
          </ShopLink>
        )}
        {/* "Visit counting" (Adminium 0.3.98): drawn only where the server says something is counted here. */}
        <ShopVisitLink className="nl-band-link" />
      </div>
    </nav>
  );
}
