/**
 * Sell: an order taken at the counter or a stall, the buyer standing there,
 * paid in cash. Tap the pieces they take (a size, a colour; their words where
 * a piece takes them), say who they are if they want (a name; an e-mail and a
 * phone only if they give them), and how it reaches them: taken now, collected
 * later, or sent by parcel to an address. Adminium prices it as the shop's
 * checkout would (offers, shipping, VAT), and the screen shows its figure, never
 * one of its own. "Cash received" makes the order, its lines and the cash in
 * one save, then marks it paid, and handed over when they take it now.
 */
import { Banknote, Minus, Plus, ReceiptText, Search, ShoppingBag, Trash2, Truck, User } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";

import { useI18n, useT } from "../../i18n/index.tsx";
import { refusalWords, useData, useEnv, useRun } from "../env.tsx";
import type { CounterQuote, CounterSale } from "../door.ts";
import { useFmt } from "../format.ts";
import { go } from "../store.ts";
import { Card, Fig } from "../ui.tsx";
import { text, type Id, type Row } from "../wire.ts";

type Delivery = CounterSale["delivery"];

interface Line {
  variantId: Id;
  qty: number;
  lettering: string;
}

const same = (a: unknown, b: unknown) => a !== null && a !== undefined && String(a) === String(b);
const num = (v: unknown): number => (v === null || v === undefined || v === "" ? 0 : Number(v));
const newKey = () => `counter-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
/** Ten of one line at most, as the shop's own basket allows. */
const MOST = 10;

/** A variant as the picker names it: its colour and size, whichever it has. */
function variantName(v: Row): string {
  return [text(v["colour_label"]), text(v["size_label"])].filter((x) => x !== null).join(" · ");
}

export function SellScreen() {
  const t = useT();
  const { locale } = useI18n();
  const fmt = useFmt();
  const data = useData();
  const { door } = useEnv();
  const { busy, run } = useRun();
  const ids = { buyer: useId(), delivery: useId(), pay: useId(), items: useId(), basket: useId() };

  const [lines, setLines] = useState<Line[]>([]);
  const [query, setQuery] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  // Plan 91: the buyer was read the review e-mail's sentence (LEG-6). Asked only when the shop asks for reviews.
  const [told, setTold] = useState(false);
  const asksReviews = data.settings?.["reviews_on"] === true;
  // A review link goes only to a customer's own address (Adminium's rule): the tick is offered for the shop's customer
  // whose address was typed, and the sale is linked to them.
  const known = useMemo(() => {
    const typed = email.trim().toLowerCase();
    return typed === "" ? undefined : data.customers.find((c) => String(c["email"] ?? "").trim().toLowerCase() === typed);
  }, [data.customers, email]);
  const [delivery, setDelivery] = useState<Delivery>("now");
  const [ship, setShip] = useState({ ship_name: "", address_line1: "", address_line2: "", zip: "", city: "", region_id: "", offer_id: "" });
  const [given, setGiven] = useState("");
  const [quote, setQuote] = useState<CounterQuote | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [made, setMade] = useState<Row | null>(null);
  const key = useRef(newKey());

  const variants = useMemo(() => new Map(data.variants.map((v) => [String(v.id), v])), [data.variants]);
  const regions = data.regions.filter((r) => r["active"] !== false);
  // One region: the shop ships to one country; it is chosen for her.
  const regionId = ship.region_id !== "" ? ship.region_id : regions.length === 1 ? String(regions[0]!.id) : "";
  const region = regions.find((r) => same(r.id, regionId));
  const offers = data.offers.filter((o) => o["active"] !== false && o["pickup"] !== true && region !== undefined && same(o["zone_id"], region["zone_id"]));
  const offerId = ship.offer_id !== "" ? ship.offer_id : offers.length === 1 ? String(offers[0]!.id) : "";
  const serviceName = (o: Row) => text(o["service_label"]) ?? text(data.services.find((s) => same(s.id, o["service_id"]))?.["label"]) ?? "";

  // What may be sold: products on sale, their variants on sale and not marked sold out.
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.products
      .filter((p) => text(p["status"]) === "active")
      .map((p) => ({ product: p, variants: data.variants.filter((v) => same(v["product_id"], p.id) && v["active"] !== false && v["sold_out"] !== true) }))
      .filter(({ product, variants: vs }) => vs.length > 0 && (q === "" || (text(product["name"]) ?? "").toLowerCase().includes(q) || vs.some((v) => (text(v["sku"]) ?? "").toLowerCase().includes(q))));
  }, [data.products, data.variants, query]);

  const add = (variantId: Id) =>
    setLines((all) => {
      const v = variants.get(String(variantId));
      // A piece with the buyer's words is a line of its own: two names, two lines.
      const merge = v?.["takes_lettering"] !== true ? all.findIndex((l) => same(l.variantId, variantId)) : -1;
      if (merge >= 0) return all.map((l, i) => (i === merge ? { ...l, qty: Math.min(MOST, l.qty + 1) } : l));
      return [...all, { variantId, qty: 1, lettering: "" }];
    });
  const setLine = (index: number, change: Partial<Line>) => setLines((all) => all.map((l, i) => (i === index ? { ...l, ...change } : l)).filter((l) => l.qty > 0));

  const sale: CounterSale = {
    lines: lines.map((l) => ({ variantId: l.variantId, qty: l.qty, lettering: l.lettering.trim() === "" ? null : l.lettering.trim() })),
    name: name.trim() === "" ? t("desk.sell.walkIn") : name.trim(),
    email: email.trim() === "" ? null : email.trim(),
    phone: phone.trim() === "" ? null : phone.trim(),
    language: locale,
    delivery,
    ship:
      delivery === "ship"
        ? {
            ship_name: ship.ship_name.trim() === "" ? name.trim() : ship.ship_name.trim(),
            address_line1: ship.address_line1.trim(),
            address_line2: ship.address_line2.trim() === "" ? null : ship.address_line2.trim(),
            zip: ship.zip.trim(),
            city: ship.city.trim(),
            region_id: regionId === "" ? null : regionId,
            offer_id: offerId === "" ? null : offerId,
          }
        : null,
    note: note.trim() === "" ? null : note.trim(),
    toldReviews: asksReviews && told && known !== undefined,
    customerId: asksReviews && told && known !== undefined ? known.id : null,
    key: key.current,
  };
  // Asked again only when what it costs could change: the pieces, the words, and how it goes.
  const priced = JSON.stringify([sale.lines, delivery, delivery === "ship" ? [regionId, offerId] : null]);
  const lettersMissing = lines.some((l) => variants.get(String(l.variantId))?.["takes_lettering"] === true && l.lettering.trim() === "");
  const shipMissing = delivery === "ship" && (sale.ship === null || sale.ship.ship_name === "" || sale.ship.address_line1 === "" || sale.ship.zip === "" || sale.ship.city === "" || offerId === "");

  useEffect(() => {
    if (lines.length === 0 || door.quoteSale === undefined) {
      setQuote(null);
      setQuoteError(null);
      return;
    }
    let live = true;
    const timer = setTimeout(() => {
      door.quoteSale!(sale).then(
        (q) => live && (setQuote(q), setQuoteError(null)),
        (error: unknown) => live && (setQuote(null), setQuoteError(refusalWords(t, error).text)),
      );
    }, 350);
    return () => {
      live = false;
      clearTimeout(timer);
    };
    // `sale` is rebuilt every render; `priced` says when it changed in a way that moves the price.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [priced, door]);

  const total = quote === null ? null : num(quote.total);
  const change = total !== null && given.trim() !== "" && !Number.isNaN(Number(given.replace(",", "."))) ? Number(given.replace(",", ".")) - total : null;
  const ready = lines.length > 0 && quote !== null && !lettersMissing && !shipMissing && !busy;

  const reset = () => {
    setLines([]);
    setName("");
    setEmail("");
    setPhone("");
    setNote("");
    setTold(false);
    setDelivery("now");
    setShip({ ship_name: "", address_line1: "", address_line2: "", zip: "", city: "", region_id: "", offer_id: "" });
    setGiven("");
    setQuote(null);
    setQuoteError(null);
    key.current = newKey();
  };

  const sell = () =>
    void run(async (d) => {
      if (d.sell === undefined || quote === null) return;
      const order = await d.sell(sale, quote.total);
      setMade(order);
      reset();
      return t("desk.sell.done", { number: text(order["number"]) ?? "" });
    });

  if (door.sell === undefined) return null;

  return (
    <div className="dk-screen">
      <div className="dk-head">
        <h1 className="dk-h1">{t("desk.sell.title")}</h1>
      </div>

      {made !== null && (
        <div className="dk-sell-done" role="status">
          <span>
            {t("desk.sell.madeLine", { number: text(made["number"]) ?? "" })} ·{" "}
            {text(made["status"]) === "handed" ? t("desk.sell.madeHanded") : made["pickup"] === true || made["pickup"] === 1 ? t("desk.sell.madeLater") : t("desk.sell.madeShip")}
          </span>
          <button type="button" className="dk-btn" onClick={() => go("order", { orderId: made.id })}>
            <ReceiptText size={16} aria-hidden="true" />
            {t("desk.sell.openOrder")}
          </button>
        </div>
      )}

      <div className="dk-two">
        <div className="dk-col">
          <Card id={ids.items} title={t("desk.sell.items")} icon={<ShoppingBag size={18} />}>
            <div className="dk-search dk-sell-find">
              <Search size={16} aria-hidden="true" className="dk-search-ico" />
              <input type="search" className="dk-input" value={query} placeholder={t("desk.sell.find")} aria-label={t("desk.sell.find")} onChange={(e) => setQuery(e.target.value)} />
            </div>
            {shown.length === 0 && <p className="dk-muted">{t("desk.sell.noneFound")}</p>}
            <ul className="dk-sell-products">
              {shown.map(({ product, variants: vs }) => (
                <li key={String(product.id)} className="dk-sell-product">
                  <div className="dk-sell-product-name">
                    <span className="dk-strong">{text(product["name"])}</span>
                    <span className="dk-muted">{fmt.money(vs[0]!["price"])}</span>
                  </div>
                  <div className="dk-sell-variants">
                    {vs.map((v) => {
                      const label = variantName(v);
                      return (
                        <button
                          key={String(v.id)}
                          type="button"
                          className="dk-sell-variant"
                          aria-label={t("desk.sell.addOne", { what: [text(product["name"]), label].filter((x) => x !== null && x !== "").join(" · ") })}
                          onClick={() => add(v.id)}
                        >
                          {label === "" ? <Plus size={15} aria-hidden="true" /> : label}
                          {num(v["price"]) !== num(vs[0]!["price"]) && <span className="dk-muted"> {fmt.money(v["price"])}</span>}
                        </button>
                      );
                    })}
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <div className="dk-col">
          <Card id={ids.basket} title={t("desk.sell.basket")} icon={<ShoppingBag size={18} />}>
            {lines.length === 0 ? (
              <p className="dk-muted">{t("desk.sell.empty")}</p>
            ) : (
              <ul className="dk-sell-lines">
                {lines.map((line, index) => {
                  const v = variants.get(String(line.variantId));
                  if (v === undefined) return null;
                  const what = [text(v["product_name"]), variantName(v)].filter((x) => x !== null && x !== "").join(" · ");
                  const words = v["takes_lettering"] === true;
                  const wordsId = `sell-words-${String(index)}`;
                  return (
                    <li key={`${String(line.variantId)}-${String(index)}`} className="dk-sell-line">
                      <div className="dk-sell-line-head">
                        <span className="dk-strong">{what}</span>
                        <span className="dk-muted">
                          <Fig>{line.qty}</Fig> × {fmt.money(v["price"])}
                        </span>
                      </div>
                      {words && (
                        <div className="dk-field">
                          <label htmlFor={wordsId}>{t("desk.sell.words")}</label>
                          <input
                            id={wordsId}
                            className="dk-input"
                            value={line.lettering}
                            maxLength={num(v["lettering_max"]) > 0 ? num(v["lettering_max"]) : undefined}
                            aria-invalid={line.lettering.trim() === ""}
                            onChange={(e) => setLine(index, { lettering: e.target.value })}
                          />
                        </div>
                      )}
                      <div className="dk-sell-qty">
                        <button type="button" className="dk-iconbtn" aria-label={t("desk.sell.less", { what })} onClick={() => setLine(index, { qty: line.qty - 1 })}>
                          {line.qty === 1 ? <Trash2 size={15} aria-hidden="true" /> : <Minus size={15} aria-hidden="true" />}
                        </button>
                        <Fig strong>{line.qty}</Fig>
                        <button type="button" className="dk-iconbtn" aria-label={t("desk.sell.more", { what })} disabled={line.qty >= MOST} onClick={() => setLine(index, { qty: line.qty + 1 })}>
                          <Plus size={15} aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card id={ids.buyer} title={t("desk.sell.buyer")} icon={<User size={18} />}>
            <div className="dk-grid2">
              <div className="dk-field">
                <label htmlFor="sell-name">{t("desk.sell.name")}</label>
                <input id="sell-name" className="dk-input" value={name} placeholder={t("desk.sell.walkIn")} autoComplete="off" onChange={(e) => setName(e.target.value)} />
              </div>
              <div className="dk-field">
                <label htmlFor="sell-email">{t("desk.sell.email")}</label>
                <input id="sell-email" type="email" className="dk-input" value={email} autoComplete="off" dir="ltr" onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div className="dk-field">
                <label htmlFor="sell-phone">{t("desk.sell.phone")}</label>
                <input id="sell-phone" type="tel" className="dk-input" value={phone} autoComplete="off" dir="ltr" onChange={(e) => setPhone(e.target.value)} />
              </div>
              <div className="dk-field">
                <label htmlFor="sell-note">{t("desk.sell.note")}</label>
                <input id="sell-note" className="dk-input" value={note} autoComplete="off" onChange={(e) => setNote(e.target.value)} />
              </div>
            </div>
            <p className="dk-hint">{t("desk.sell.emailHint")}</p>
            {asksReviews && email.trim() !== "" && known === undefined && <p className="dk-hint">{t("desk.sell.toldReviewsNoCustomer")}</p>}
            {asksReviews && known !== undefined && (
              <div className="dk-field">
                <label className="dk-check">
                  <input type="checkbox" checked={told} aria-describedby="sell-told-say" onChange={(e) => setTold(e.target.checked)} />
                  {t("desk.sell.toldReviews")}
                </label>
                <p id="sell-told-say" className="dk-hint">
                  {t("desk.sell.toldReviewsSay", { email: String(data.settings?.["email"] ?? "") })}
                </p>
              </div>
            )}
          </Card>

          <Card id={ids.delivery} title={t("desk.sell.delivery")} icon={<Truck size={18} />}>
            <div role="radiogroup" aria-labelledby={ids.delivery} className="dk-sell-ways">
              {(["now", "later", "ship"] as const).map((way) => (
                <button key={way} type="button" role="radio" aria-checked={delivery === way} className="dk-sell-way" onClick={() => setDelivery(way)}>
                  <span className="dk-strong">{t(`desk.sell.way.${way}`)}</span>
                  <span className="dk-muted">{t(`desk.sell.way.${way}Sub`)}</span>
                </button>
              ))}
            </div>
            {delivery === "ship" && (
              <div className="dk-grid2">
                {(
                  [
                    ["ship_name", "desk.sell.shipName"],
                    ["address_line1", "desk.sell.address1"],
                    ["address_line2", "desk.sell.address2"],
                    ["zip", "desk.sell.zip"],
                    ["city", "desk.sell.city"],
                  ] as const
                ).map(([field, label]) => (
                  <div key={field} className="dk-field">
                    <label htmlFor={`sell-${field}`}>{t(label)}</label>
                    <input
                      id={`sell-${field}`}
                      className="dk-input"
                      value={ship[field]}
                      placeholder={field === "ship_name" ? name : undefined}
                      autoComplete="off"
                      onChange={(e) => setShip({ ...ship, [field]: e.target.value })}
                    />
                  </div>
                ))}
                {regions.length > 1 && (
                  <div className="dk-field">
                    <label htmlFor="sell-region">{t("desk.sell.region")}</label>
                    <select id="sell-region" className="dk-input" value={regionId} onChange={(e) => setShip({ ...ship, region_id: e.target.value, offer_id: "" })}>
                      <option value="">{t("desk.sell.choose")}</option>
                      {regions.map((r) => (
                        <option key={String(r.id)} value={String(r.id)}>
                          {text(r["name"])}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div className="dk-field">
                  <label htmlFor="sell-offer">{t("desk.sell.service")}</label>
                  <select id="sell-offer" className="dk-input" value={offerId} onChange={(e) => setShip({ ...ship, offer_id: e.target.value })}>
                    <option value="">{t("desk.sell.choose")}</option>
                    {offers.map((o) => (
                      <option key={String(o.id)} value={String(o.id)}>
                        {serviceName(o)} · {fmt.money(o["price"])}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </Card>

          <Card id={ids.pay} title={t("desk.sell.pay")} icon={<Banknote size={18} />}>
            {quoteError !== null && (
              <p className="dk-err" role="alert">
                {quoteError}
              </p>
            )}
            {quote !== null && (
              <dl className="dk-sell-sum">
                <dt>{t("desk.sell.goods")}</dt>
                <dd>{fmt.money(quote.goods)}</dd>
                {num(quote.discount) > 0 && (
                  <>
                    <dt>{t("desk.sell.discount")}</dt>
                    <dd>−{fmt.money(quote.discount)}</dd>
                  </>
                )}
                {delivery === "ship" && (
                  <>
                    <dt>{t("desk.sell.shipping")}</dt>
                    <dd>{fmt.money(quote.shipping)}</dd>
                  </>
                )}
                {num(quote.tax) > 0 && (
                  <>
                    <dt>{t("desk.sell.tax")}</dt>
                    <dd>{fmt.money(quote.tax)}</dd>
                  </>
                )}
                <dt className="dk-sell-total">{t("desk.sell.total")}</dt>
                <dd className="dk-sell-total">{fmt.money(quote.total)}</dd>
                {quote.vat !== null && num(quote.vat) > 0 && (
                  <>
                    <dt className="dk-muted">{t("desk.sell.vat")}</dt>
                    <dd className="dk-muted">{fmt.money(quote.vat)}</dd>
                  </>
                )}
              </dl>
            )}
            {quote !== null && (
              <div className="dk-grid2">
                <div className="dk-field">
                  <label htmlFor="sell-given">{t("desk.sell.given")}</label>
                  <input id="sell-given" className="dk-input dk-input--mono" inputMode="decimal" dir="ltr" value={given} onChange={(e) => setGiven(e.target.value)} />
                </div>
                {change !== null && (
                  <div className="dk-field" aria-live="polite">
                    <span className="dk-prefs-label">{change >= 0 ? t("desk.sell.change") : t("desk.sell.short")}</span>
                    <span className="dk-sell-change">{fmt.money(Math.abs(change).toFixed(2))}</span>
                  </div>
                )}
              </div>
            )}
            {lettersMissing && <p className="dk-hint">{t("desk.sell.wordsMissing")}</p>}
            {shipMissing && <p className="dk-hint">{t("desk.sell.shipMissing")}</p>}
            <button type="button" className="dk-btn dk-btn--primary dk-sell-go" disabled={!ready} onClick={sell}>
              <Banknote size={16} aria-hidden="true" />
              {quote === null ? t("desk.sell.cashReceived") : t("desk.sell.cashReceivedFor", { total: fmt.money(quote.total) })}
            </button>
          </Card>
        </div>
      </div>

      {/* On a phone the pieces come first and the payment far below: a bar at the bottom says the sale so far and goes there. */}
      {lines.length > 0 && (
        <div className="dk-sell-bar">
          <span>
            {t("desk.items", undefined, lines.reduce((n, l) => n + l.qty, 0))}
            {quote !== null && (
              <>
                {" · "}
                <span className="dk-strong">{fmt.money(quote.total)}</span>
              </>
            )}
          </span>
          <button type="button" className="dk-btn dk-btn--primary" onClick={() => document.getElementById(ids.basket)?.scrollIntoView({ behavior: "smooth", block: "start" })}>
            {t("desk.sell.toPay")}
          </button>
        </div>
      )}
    </div>
  );
}
