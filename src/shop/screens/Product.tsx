/**
 * S3 a product's page: its pictures for the chosen colour, the colours and
 * sizes it is made in (a size it is not made in, in that colour, is struck
 * through and said), the variant's own price and Inventory's words for it,
 * the quantity capped at what is left, Add to basket, the size guide, the
 * details and specs, its published reviews with Adminium's totals, "Goes well
 * with", and "Tell me when it's back" on a sold-out variant for a signed-in
 * customer.
 */
import { Info, Ruler, X } from "lucide-react";

import { useI18n } from "../../i18n/index.tsx";
import { ShopLink, useDialog } from "../parts.tsx";
import { ProductReviews } from "../reviews.tsx";
import { ProductDetailsSlot, ProductInfoSlot, ProductRelatedSlot } from "../skin/points.tsx";
import type { SizeGuide } from "../port.ts";
import { useShop } from "../store.ts";
import { Mono } from "../words.tsx";
import { useProductView } from "./ProductParts.tsx";

function GuideDialog({ guide, productName, onClose }: { guide: SizeGuide; productName: string; onClose: () => void }) {
  const { t } = useI18n();
  const ref = useDialog(true, onClose);
  return (
    <div className="nl-scrim nl-scrim--center" onClick={onClose}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="guide-title" className="nl-dialog nl-dialog--guide" onClick={(e) => e.stopPropagation()}>
        <div className="nl-dialog-head">
          <Ruler size={18} aria-hidden="true" className="nl-accent" />
          <h2 id="guide-title" className="nl-dialog-title">
            {t("shop.product.guideTitle", { name: productName })}
          </h2>
          <button type="button" className="nl-icon-btn" aria-label={t("shop.close")} onClick={onClose}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="nl-dialog-body">
          <table className="nl-table">
            <thead>
              <tr>
                {guide.columns.map((c, i) => (
                  <th key={i} scope="col">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {guide.rows.map((row, r) => (
                <tr key={r}>
                  {row.map((cell, i) => (i === 0 ? <th key={i} scope="row">{cell}</th> : <td key={i}><Mono>{cell}</Mono></td>))}
                </tr>
              ))}
            </tbody>
          </table>
          {guide.note !== null && (
            <p className="nl-note">
              <Info size={14} aria-hidden="true" />
              {guide.note}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export function ProductScreen() {
  const { t } = useI18n();
  const page = useShop((s) => s.product);
  const guideOpen = useShop((s) => s.guideOpen);
  const view = useProductView();

  if (page.state === "missing") return <Missing />;
  if (view === null) {
    return (
      <main id="main" className="nl-page" aria-busy={page.state === "busy"}>
        {page.state === "failed" ? (
          <div className="nl-empty">
            <h1 className="nl-empty-title">{t("shop.failed.title")}</h1>
          </div>
        ) : (
          <div className="nl-product">
            <div className="nl-skel nl-skel--square" />
            <div className="nl-skel-lines">
              <div className="nl-skel nl-skel--line nl-w38" />
              <div className="nl-skel nl-skel--line nl-w82" />
            </div>
          </div>
        )}
      </main>
    );
  }

  const { product, category, variant, guide } = view;
  return (
    <main id="main" className="nl-page nl-page--product nl-fade">
      <nav aria-label={t("shop.breadcrumb")} className="nl-crumbs">
        <ShopLink to={{ view: "home" }}>{t("shop.home")}</ShopLink>
        <span aria-hidden="true">/</span>
        {category !== null && (
          <>
            <ShopLink to={{ view: "shop", slug: category.slug }}>{category.name}</ShopLink>
            <span aria-hidden="true">/</span>
          </>
        )}
        <span className="nl-muted">{product.name}</span>
      </nav>

      {/* Contract 1.1: a free screen. Its top, its details and "Goes well with" are slots; the breadcrumbs and reviews stay the shop's. */}
      <ProductInfoSlot product={product} variant={variant} category={category} />
      <ProductDetailsSlot product={product} sku={variant?.sku ?? null} />

      {/* Plan 91: the reviews module's block, `#reviews`: nothing until the product has a published review. */}
      <ProductReviews productId={String(product.id)} />

      <ProductRelatedSlot products={page.goes} />

      {guideOpen && guide !== null && <GuideDialog guide={guide} productName={product.name} onClose={() => useShop.setState({ guideOpen: false })} />}
    </main>
  );
}

/** A product nobody sells (an old link, a typo): the shop's 404. */
function Missing() {
  const { t } = useI18n();
  return (
    <main id="main" className="nl-page">
      <div className="nl-empty">
        <Mono className="nl-big-404">404</Mono>
        <h1 className="nl-empty-title">{t("shop.missing.title")}</h1>
        <ShopLink to={{ view: "shop" }} className="nl-btn nl-btn--accent">
          {t("shop.nav.all")}
        </ShopLink>
      </div>
    </main>
  );
}
