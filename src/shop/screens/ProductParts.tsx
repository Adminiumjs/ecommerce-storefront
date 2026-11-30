/**
 * A PRODUCT PAGE'S OWN CONTROLS, AS HOSTS (skin contract 1.1).
 *
 * The product page's top is the `product.info` slot: a skin may draw its
 * name, price and words, but the pictures, the choices and Add to basket are
 * the shop's, and a slot only says where each goes. Each host here reads the
 * store itself, so it draws the same whether Northline or a skin placed it:
 *
 *   gallery  the chosen colour's pictures and their thumbnails
 *   buy      colour and size, the size guide's button, the quantity, Add to
 *            basket, "Tell me when it's back", and the price said aloud when
 *            a choice changes it
 *   stock    Inventory's words for the chosen variant (a status)
 *   rating   the link to the reviews, with their stars; nothing with none
 *
 * The size guide's dialog is the screen's, drawn outside every slot.
 */
import { Bell, CircleCheck, Info, Minus, Plus, Ruler, ShoppingBasket } from "lucide-react";
import { useEffect, useRef } from "react";

import { useI18n } from "../../i18n/index.tsx";
import { count, money } from "../format.ts";
import { Picture, ShopLink, Spinner, Stars, StockPill } from "../parts.tsx";
import type { OptionValue } from "../port.ts";
import { addToBasket, askRestock, choose, chosenVariant, qtyCap, useShop, variantFor, wordOf } from "../store.ts";
import { Mono, rich } from "../words.tsx";

/** What every part of a product's page reads: the product, the choice made, and what that choice comes to. */
export function useProductView() {
  const page = useShop((s) => s.product);
  const choice = useShop((s) => s.choice);
  const stock = useShop((s) => s.stock);
  const base = useShop((s) => s.base);
  const cardStock = useShop((s) => s.cardStock);
  const product = page.product;
  const detail = page.detail;
  if (product === null || detail === null) return null;
  const category = base?.categories.find((c) => String(c.id) === String(product.categoryId)) ?? null;
  const colours = detail.options.filter((o) => o.kind === "colour");
  const sizes = detail.options.filter((o) => o.kind === "size");
  const colour = colours.find((c) => String(c.id) === String(choice.colourId)) ?? null;
  const size = sizes.find((z) => String(z.id) === String(choice.sizeId)) ?? null;
  const variant = chosenVariant(choice);
  const needSize = sizes.length > 0 && size === null;
  const word = variant === null ? (cardStock[String(product.id)] ?? null) : wordOf(variant, stock);
  const out = variant !== null && word?.state === "out";
  const guide = product.sizeGuideId === null ? null : (base?.sizeGuides.find((g) => String(g.id) === String(product.sizeGuideId)) ?? null);
  return { page, choice, stock, product, detail, category, colours, sizes, colour, size, variant, needSize, word, out, guide };
}

/** The chosen colour's own pictures, else the product's; empty with none. */
function picturesFor(view: NonNullable<ReturnType<typeof useProductView>>) {
  const { detail, colour } = view;
  const own = detail.pictures.filter((p) => colour !== null && String(p.colourId) === String(colour.id));
  return own.length > 0 ? own : detail.pictures.filter((p) => p.colourId === null);
}

/** The chosen colour's pictures (else the product's), the one shown, and the thumbnails that choose it. */
export function GalleryHost() {
  const { t, locale } = useI18n();
  const view = useProductView();
  if (view === null) return null;
  const { product, category, colour, choice } = view;
  const pictures = picturesFor(view);
  const shots = pictures.length > 0 ? pictures : [null, null, null, null];
  const shown = shots[Math.min(choice.picture, shots.length - 1)] ?? null;
  const tint = colour?.hex ?? null;
  return (
    <div className="nl-gallery">
      <Picture url={shown?.url} alt={shown?.alt ?? ""} tint={tint} icon={category?.icon ?? null} size="main" />
      <div className="nl-thumbs">
        {shots.map((p, i) => (
          <button key={i} type="button" className="nl-thumb" aria-pressed={i === choice.picture} aria-label={t("shop.product.picture", { n: count(i + 1, locale), name: product.name })} onClick={() => choose({ picture: i })}>
            <Picture url={p?.url} tint={tint} icon={category?.icon ?? null} size="thumb" />
          </button>
        ))}
      </div>
    </div>
  );
}

/** Inventory's words for the chosen variant (or the product, before a choice), said as a status. */
export function StockHost() {
  const view = useProductView();
  if (view === null) return null;
  return (
    <span role="status" className="nl-stock-status">
      <StockPill word={view.word} />
    </span>
  );
}

/** The stars and their sum, linking to the reviews; nothing while there are none. */
export function RatingHost() {
  const { t, locale } = useI18n();
  const reviews = useShop((s) => s.product.reviews);
  if (reviews === null || reviews.count === 0) return null;
  const avg = reviews.sum / reviews.count;
  return (
    <a href="#reviews" className="nl-rating-link">
      <Stars value={avg} />
      <span>{t("shop.product.ratingSum", { avg: new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(avg), n: count(reviews.count, locale) }, reviews.count)}</span>
    </a>
  );
}

function Restock() {
  const { t } = useI18n();
  const variant = useShop(() => chosenVariant());
  const customer = useShop((s) => s.customer);
  const said = useShop((s) => (variant === null ? undefined : s.restock[String(variant.id)]));
  if (variant === null) return null;
  return (
    <div className="nl-restock">
      <div className="nl-restock-title">
        <Bell size={16} aria-hidden="true" />
        {t("shop.product.tellMe")}
      </div>
      {said === "sent" ? (
        <div className="nl-ok-line">
          <CircleCheck size={16} aria-hidden="true" />
          {t("shop.product.tellDone")}
        </div>
      ) : customer === null ? (
        // Only a signed-in customer may ask: the e-mail goes to the address they proved.
        <div className="nl-restock-row">
          <span className="nl-muted nl-small">{t("shop.product.tellSignIn")}</span>
          <ShopLink to={{ view: "signIn" }} className="nl-btn nl-btn--ink nl-btn--sm">
            {t("shop.nav.signIn")}
          </ShopLink>
        </div>
      ) : (
        <div className="nl-restock-row">
          <span className="nl-muted nl-small">{rich(t, "shop.product.tellTo", { email: <span className="nl-ltr">{customer.email}</span> })}</span>
          <button type="button" className="nl-btn nl-btn--ink nl-btn--sm" disabled={said === "busy"} aria-busy={said === "busy"} onClick={() => void askRestock(variant)}>
            {said === "busy" ? <Spinner /> : null}
            {t("shop.product.emailMe")}
          </button>
          {said === "failed" && <div className="nl-error">{t("shop.failed.short")}</div>}
        </div>
      )}
    </div>
  );
}

/** Colour, size and the size guide's button, the quantity, Add to basket and "Tell me when it's back". */
export function BuyHost() {
  const { t, locale } = useI18n();
  const currency = useShop((s) => s.config.currency);
  const guideOpen = useShop((s) => s.guideOpen);
  const guideButton = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(guideOpen);
  // Closing the size guide gives focus back to its button (never on the first draw: the page keeps its own focus).
  useEffect(() => {
    if (wasOpen.current && !guideOpen) guideButton.current?.focus({ preventScroll: true });
    wasOpen.current = guideOpen;
  }, [guideOpen]);
  const view = useProductView();
  if (view === null) return null;
  const { product, category, colours, sizes, colour, size, variant, needSize, word, out, guide, choice, stock } = view;
  const cap = qtyCap(variant);
  const notMade = (z: OptionValue) => variantFor(colour?.id ?? null, z.id) === null;
  const disabled = needSize || variant === null || out;
  const addLabel = needSize ? t("shop.product.chooseSize") : out ? t("shop.stock.out") : t("shop.product.add");
  return (
    <div className="nl-buy-controls">
      {/* The price as a choice changes it, said aloud wherever the price itself is drawn. */}
      <span className="nl-sr" aria-live="polite">
        {money(variant?.price ?? product.price, currency, locale)}
      </span>

      {colours.length > 0 && (
        <fieldset className="nl-fieldset">
          <legend className="nl-legend">
            {t("shop.filter.colour")}: <span className="nl-muted">{colour?.label ?? "—"}</span>
          </legend>
          <div className="nl-swatches nl-swatches--big">
            {colours.map((c) => (
              <button
                key={String(c.id)}
                type="button"
                className="nl-swatch nl-swatch--big"
                style={{ "--swatch": c.hex ?? "var(--surface-3)" } as React.CSSProperties}
                aria-pressed={String(c.id) === String(choice.colourId)}
                aria-label={c.label}
                title={c.label}
                onClick={() => {
                  // A size kept only where the new colour is made in it.
                  const keep = choice.sizeId !== null && variantFor(c.id, choice.sizeId) !== null;
                  choose({ colourId: c.id, sizeId: keep ? choice.sizeId : sizes.length === 1 ? sizes[0]!.id : null, qty: 1 });
                }}
              />
            ))}
          </div>
        </fieldset>
      )}

      {sizes.length > 0 && (
        <fieldset className="nl-fieldset">
          <legend className="nl-legend">
            {product.sizeName ?? t("shop.filter.size")}: <span className="nl-muted">{size?.label ?? "—"}</span>
          </legend>
          {guide !== null && (
            <button ref={guideButton} type="button" className="nl-text-btn nl-accent" aria-haspopup="dialog" onClick={() => useShop.setState({ guideOpen: true })}>
              <Ruler size={15} aria-hidden="true" />
              {t("shop.product.sizeGuide")}
            </button>
          )}
          <div className="nl-sizes">
            {sizes.map((z) => {
              const made = !notMade(z);
              const v = made ? variantFor(colour?.id ?? null, z.id) : null;
              const zOut = v !== null && wordOf(v, stock).state === "out";
              const delta = v !== null && Number(v.priceDelta) > 0 ? `+${money(v.priceDelta, currency, locale)}` : "";
              const aria = made ? [z.label, delta, zOut ? t("shop.stock.out") : ""].filter(Boolean).join(", ") : t("shop.product.notMade", { colour: colour?.label ?? "", size: z.label });
              return (
                <button key={String(z.id)} type="button" className={`nl-size ${made ? "" : "nl-size--none"}`} disabled={!made} aria-pressed={String(z.id) === String(choice.sizeId)} aria-label={aria} onClick={() => choose({ sizeId: z.id, qty: 1 })}>
                  <span className="nl-size-label">{z.label}</span>
                  {delta !== "" && <Mono className="nl-size-delta">{delta}</Mono>}
                  {zOut && <span className="nl-size-out">{t("shop.stock.out")}</span>}
                </button>
              );
            })}
          </div>
          {colour !== null &&
            sizes.filter(notMade).map((z) => (
              <div key={String(z.id)} className="nl-note">
                <Info size={14} aria-hidden="true" />
                {t("shop.product.notMade", { colour: colour.label, size: z.label })}
              </div>
            ))}
        </fieldset>
      )}

      {variant !== null && !out && (
        <div className="nl-qty-block">
          <div className="nl-qty-row">
            <div role="group" aria-label={t("shop.product.quantity")} className="nl-qty">
              <button type="button" aria-label={t("shop.product.fewer")} disabled={choice.qty <= 1} onClick={() => choose({ qty: choice.qty - 1 })}>
                <Minus size={16} aria-hidden="true" />
              </button>
              <Mono className="nl-qty-n">
                <span aria-live="polite">{count(choice.qty, locale)}</span>
              </Mono>
              <button type="button" aria-label={t("shop.product.more")} disabled={choice.qty >= cap} onClick={() => choose({ qty: choice.qty + 1 })}>
                <Plus size={16} aria-hidden="true" />
              </button>
            </div>
            <span className="nl-subtle nl-small">{t("shop.product.quantity")}</span>
          </div>
          {word?.state === "low" && word.left !== null && <div className="nl-warn-line">{rich(t, "shop.product.upTo", { n: <Mono>{count(word.left, locale)}</Mono> }, word.left)}</div>}
        </div>
      )}
      <button type="button" className={`nl-btn nl-btn--add ${disabled ? "nl-btn--off" : "nl-btn--accent"}`} disabled={disabled} onClick={() => variant !== null && addToBasket(product, variant, choice.qty, category?.icon ?? null, picturesFor(view)[0]?.url ?? null)}>
        <ShoppingBasket size={18} aria-hidden="true" />
        {addLabel}
      </button>

      {out && <Restock />}
    </div>
  );
}
