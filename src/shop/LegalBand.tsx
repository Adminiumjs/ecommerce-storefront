/**
 * THE LEGAL BAND: the shop's Privacy and Terms, on every screen, outside every slot.
 *
 * Plan 83 (N8). A skin may redraw the footer, and a skin's footer might leave
 * the legal pages out; this band is the shop's own and is drawn after the
 * footer slot on every screen, the checkout included (which has no footer,
 * N3). It is never a slot or a host, so no skin reaches it; the kit's scan
 * checks it is there and seen (`[data-kit-band]`). Plan 84's wave 0 adds the
 * withdrawal button and the other legal pages to it.
 */
import { useI18n } from "../i18n/index.tsx";
import { ShopLink } from "./parts.tsx";

export function LegalBand() {
  const { t } = useI18n();
  return (
    <nav className="nl-band" data-kit-band="" aria-label={t("shop.band.label")}>
      <div className="nl-band-row">
        <ShopLink to={{ view: "privacy" }} className="nl-band-link">
          {t("shop.footer.privacy")}
        </ShopLink>
        <ShopLink to={{ view: "terms" }} className="nl-band-link">
          {t("shop.footer.terms")}
        </ShopLink>
      </div>
    </nav>
  );
}
