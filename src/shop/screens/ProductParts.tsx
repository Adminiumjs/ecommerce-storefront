/**
 * A PRODUCT PAGE'S OWN CONTROLS, AS HOSTS (skin contract 1.1).
 *
 * The product page's top is the `product.info` slot: a skin may draw its
 * name, price and words, but the pictures, the choices and Add to basket are
 * the shop's, and a slot only says where each goes. Each host here reads the
 * store itself, so it draws the same whether Northline or a skin placed it:
 *
 *   gallery  the chosen colour's pictures and their thumbnails
 *   buy      colour and size, the size guide's button, the buyer's words on a
 *            product that takes them, the quantity, Add to basket, "Tell me
 *            when it's back", and the price said aloud when a choice changes
 *            it
 *   stock    Inventory's words for the chosen variant (a status)
 *   rating   the link to the reviews, with their stars; nothing with none
 *
 * The size guide's dialog is the screen's, drawn outside every slot.
 */
import { Bell, CircleCheck, Info, Minus, Plus, Ruler, ShoppingBasket } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { useI18n } from "../../i18n/index.tsx";
import { count, money } from "../format.ts";
import { cleanWords, countWords, wordsTrouble, type WordsTrouble } from "../lettering.ts";
import { GuaranteeNotice } from "../GuaranteeNotice.tsx";
import { FieldError, Picture, ShopLink, Spinner, Stars, StockPill } from "../parts.tsx";
import type { OptionValue } from "../port.ts";
import { addToBasket, askRestock, choose, chosenVariant, qtyCap, useShop, variantFor, wordOf } from "../store.ts";
import { useReviewsShown } from "../reviews.tsx";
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

/**
 * The chosen colour's pictures (else the product's), the one shown, and the thumbnails that choose it. The
 * thumbnails show only when there are two pictures or more to choose between: one picture, or none (the
 * placeholder), is the main picture alone (owner, 2026-12-01).
 */
export function GalleryHost() {
  const { t, locale } = useI18n();
  const view = useProductView();
  if (view === null) return null;
  const { product, category, colour, choice } = view;
  const pictures = picturesFor(view);
  const shown = pictures[Math.min(choice.picture, pictures.length - 1)] ?? null;
  const tint = colour?.hex ?? null;
  return (
    <div className="nl-gallery">
      <Picture url={shown?.url} alt={shown?.alt ?? ""} tint={tint} icon={category?.icon ?? null} size="main" />
      {pictures.length > 1 && (
        <div className="nl-thumbs">
          {pictures.map((p, i) => (
            <button key={i} type="button" className="nl-thumb" aria-pressed={i === choice.picture} aria-label={t("shop.product.picture", { n: count(i + 1, locale), name: product.name })} onClick={() => choose({ picture: i })}>
              <Picture url={p.url} tint={tint} icon={category?.icon ?? null} size="thumb" />
            </button>
          ))}
        </div>
      )}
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

/** The stars and their sum, linking to the reviews; nothing while there are none, or while the shop hides them. */
export function RatingHost() {
  const { t, locale } = useI18n();
  const reviews = useShop((s) => s.product.reviews);
  // Plan 91: the shop's switch hides every rating with the reviews behind it.
  const shown = useReviewsShown();
  if (!shown || reviews === null || reviews.count === 0) return null;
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
  const euOn = useShop((s) => s.base?.settings.euOn === true);
  // The words field, once Add was pressed with words that don't fit: its message shows, and focus goes to it.
  const [tried, setTried] = useState(false);
  const wordsField = useRef<HTMLInputElement>(null);
  const view = useProductView();
  if (view === null) return null;
  const { product, category, colours, sizes, colour, size, variant, needSize, word, out, guide, choice, stock } = view;
  const cap = qtyCap(variant);
  const notMade = (z: OptionValue) => variantFor(colour?.id ?? null, z.id) === null;
  const disabled = needSize || variant === null || out;
  const rule = product.lettering ?? null;
  const trouble = rule === null ? null : wordsTrouble(product, choice.words);
  const addLabel = needSize ? t("shop.product.chooseSize") : out ? t("shop.stock.out") : trouble === "missing" ? t("words.add.first") : t("shop.product.add");
  const add = () => {
    if (variant === null) return;
    // Words that don't fit stop here, said on the field, never sent: Adminium would refuse them anyway.
    if (trouble !== null) {
      setTried(true);
      wordsField.current?.focus();
      return;
    }
    setTried(false);
    addToBasket(product, variant, choice.qty, category?.icon ?? null, picturesFor(view)[0]?.url ?? null, rule === null ? null : choice.words);
  };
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

      {rule !== null && <WordsField id="nl-words" rule={rule} typed={choice.words} trouble={trouble} tried={tried} input={wordsField} onType={(words) => choose({ words })} />}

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
      {/* Words that don't fit leave Add pressable (aria-disabled, not disabled), so a press can say why and go to them. */}
      <button type="button" className={`nl-btn nl-btn--add ${disabled || trouble !== null ? "nl-btn--off" : "nl-btn--accent"}`} disabled={disabled} aria-disabled={!disabled && trouble !== null ? true : undefined} onClick={add}>
        <ShoppingBasket size={18} aria-hidden="true" />
        {addLabel}
      </button>
      {rule !== null && (
        <div className="nl-note">
          <Info size={14} aria-hidden="true" />
          {t(euOn ? "words.noteEu" : "words.note")}
        </div>
      )}

      <GuaranteeNotice />
      {out && <Restock />}
    </div>
  );
}

/** What a words field says is wrong, in the shopper's words. */
const TROUBLE_KEY = { missing: "words.field.missing", long: "words.field.long", marks: "words.field.marks", digits: "words.field.digits", off: "words.field.long" } as const;

/**
 * The buyer's words for a product that takes them: one line (no line breaks to print), the shop's own question as its
 * label, its hint and the rule under it, the count as Adminium counts it (cleaned: spaces as one, trimmed). Nothing is
 * counted or flagged while an input method is still composing ("lina" on the way to a name); past the limit, a mark it
 * can't print or more digits than it takes are said at once, an empty field only once Add was pressed.
 */
function WordsField({ id, rule, typed, trouble, tried, input, onType }: { id: string; rule: { max: number; prompt: string | null; hint: string | null }; typed: string; trouble: WordsTrouble | null; tried: boolean; input: React.RefObject<HTMLInputElement | null>; onType: (words: string) => void }) {
  const { t, locale } = useI18n();
  const [composing, setComposing] = useState(false);
  const n = countWords(cleanWords(typed));
  const shown = !composing && trouble !== null && (tried || trouble !== "missing");
  const said = shown ? t(TROUBLE_KEY[trouble], { max: count(rule.max, locale) }) : null;
  const described = [rule.hint === null ? null : `${id}-hint`, `${id}-rule`, said === null ? null : `${id}-err`].filter(Boolean).join(" ");
  return (
    <div className="nl-field nl-words">
      <label htmlFor={id} className="nl-label">
        {rule.prompt ?? t("words.field.label")}
      </label>
      {/* Typed as it will be printed, in its own direction: a Latin name stays left to right on an Arabic page. */}
      <input
        ref={input}
        id={id}
        className="nl-input nl-words-input"
        dir="auto"
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        value={typed}
        aria-invalid={said === null ? undefined : true}
        aria-describedby={described}
        onChange={(e) => onType(e.target.value)}
        onCompositionStart={() => setComposing(true)}
        onCompositionEnd={(e) => {
          setComposing(false);
          onType(e.currentTarget.value);
        }}
      />
      <div className="nl-words-meta">
        <div className="nl-min0">
          {rule.hint !== null && (
            <div id={`${id}-hint`} className="nl-hint">
              {rule.hint}
            </div>
          )}
          <div id={`${id}-rule`} className="nl-hint">
            {t("words.field.rule", { max: count(rule.max, locale) })}
          </div>
        </div>
        <Mono className={`nl-words-count ${!composing && n > rule.max ? "nl-words-count--over" : ""}`} aria-hidden="true">
          {t("words.field.count", { n: count(n, locale), max: count(rule.max, locale) })}
        </Mono>
      </div>
      {said !== null && <FieldError id={`${id}-err`}>{said}</FieldError>}
      {/* Said aloud once when it goes wrong, never a count on every key. */}
      <span className="nl-sr" aria-live="polite">
        {said ?? ""}
      </span>
    </div>
  );
}
