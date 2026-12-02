/**
 * Gift cards printed on paper and sold in person (Offers & gift cards): make a
 * batch of cards of one value and print them, ten to an A4 sheet; each is
 * either active at once (paid already) or activated when it is sold, by its
 * code typed or scanned here. The batches below say how many of each are
 * still to sell, and a batch or one card prints again for someone whose role
 * reads the codes. Every figure is Offers': the screen counts nothing itself.
 */
import { Gift, Printer, ScanLine, Sparkles } from "lucide-react";
import { useId, useState } from "react";

import { useT } from "../../i18n/index.tsx";
import { useData, useEnv, useRun } from "../env.tsx";
import { useFmt } from "../format.ts";
import { Card, Chip, Fig, type Tone } from "../ui.tsx";
import { text, type Id, type Row } from "../wire.ts";

type PaidBy = "cash" | "card" | "other";
const QUICK = ["10", "15", "25", "50"];
/** Offers makes 200 cards at most in one batch. */
const MOST = 200;

/** "25", "25,5" or "25.50" as money the API takes ("25.50"); null for anything else. */
export function moneyOf(typed: string): string | null {
  const v = typed.trim().replace(",", ".");
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(v)) return null;
  const n = Number(v);
  return n > 0 ? n.toFixed(2) : null;
}

/**
 * Opens the print copy in a tab of its own. The tab is opened at the press (a
 * browser lets a press open one), then pointed at the copy once Adminium says
 * where it is; a copy that may be printed once is never read first.
 */
async function openPrint(where: () => Promise<string>): Promise<string | null> {
  const tab = window.open("", "_blank");
  try {
    const url = await where();
    if (tab !== null) {
      tab.location.href = url;
      return null;
    }
    return url;
  } catch (error) {
    tab?.close();
    throw error;
  }
}

export function CardsScreen() {
  const t = useT();
  const fmt = useFmt();
  const data = useData();
  const { door } = useEnv();
  const { busy, run } = useRun();
  const ids = { make: useId(), sell: useId(), list: useId() };
  const [count, setCount] = useState("10");
  const [amount, setAmount] = useState("25");
  const [active, setActive] = useState(false);
  const [paidBy, setPaidBy] = useState<PaidBy>("cash");
  const [note, setNote] = useState("");
  const [code, setCode] = useState("");
  const [sold, setSold] = useState<Row | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [open, setOpen] = useState<Id | null>(null);
  const cards = data.cards ?? null;

  if (cards === null || door.makeCards === undefined) {
    return (
      <div className="dk-screen">
        <h1 className="dk-h1">{t("desk.cards.title")}</h1>
        <p className="dk-muted">{t("desk.cards.off")}</p>
      </div>
    );
  }

  const n = Number(count);
  const value = moneyOf(amount);
  const countOk = Number.isInteger(n) && n >= 1 && n <= MOST;
  const ready = countOk && value !== null && !busy;
  const word = (status: string): { label: string; tone: Tone } =>
    status === "active"
      ? { label: t("desk.cards.status.active"), tone: "pos" }
      : status === "inactive"
        ? { label: t("desk.cards.status.inactive"), tone: "neutral" }
        : status === "expired"
          ? { label: t("desk.cards.status.expired"), tone: "warn" }
          : { label: t("desk.cards.status.void"), tone: "danger" };

  const make = () =>
    void run(async (d) => {
      if (d.makeCards === undefined || d.printCards === undefined || value === null) return;
      // The tab opens at the press; the batch is made, then printed with its one print.
      const left = await openPrint(async () => {
        const made = await d.makeCards!({ count: n, amount: value, active, paidBy: active ? paidBy : null, note: note.trim() === "" ? null : note.trim() });
        return d.printCards!({ batchId: made.batch.id, once: made.print });
      });
      setLink(left);
      setNote("");
      return t("desk.cards.made", { count: n, amount: fmt.money(value) }, n);
    });

  const activate = () =>
    void run(async (d) => {
      if (d.activateCard === undefined || code.trim() === "") return;
      const card = await d.activateCard(code.trim(), "cash");
      setSold(card);
      setCode("");
      return t("desk.cards.activated", { label: text(card["label"]) ?? "", amount: fmt.money(card["amount"]) });
    });

  const reprint = (what: { batchId: Id; once: null } | { cardId: Id; position: number }) =>
    void run(async (d) => {
      if (d.printCards === undefined) return;
      setLink(await openPrint(() => d.printCards!(what)));
    });

  return (
    <div className="dk-screen">
      <div className="dk-head">
        <h1 className="dk-h1">{t("desk.cards.title")}</h1>
      </div>

      {link !== null && (
        <div className="dk-sell-done" role="status">
          <span>{t("desk.cards.blocked")}</span>
          <a className="dk-btn" href={link} target="_blank" rel="noopener" onClick={() => setLink(null)}>
            <Printer size={16} aria-hidden="true" />
            {t("desk.cards.openPrint")}
          </a>
        </div>
      )}

      <div className="dk-two">
        <div className="dk-col">
          <Card id={ids.sell} title={t("desk.cards.sell")} icon={<ScanLine size={18} />}>
            <p className="dk-hint">{t("desk.cards.sellHint")}</p>
            <form
              className="dk-cards-sell"
              onSubmit={(e) => {
                e.preventDefault();
                activate();
              }}
            >
              <label htmlFor="card-code" className="br-sr-only">
                {t("desk.cards.code")}
              </label>
              <input
                id="card-code"
                className="dk-input dk-input--mono"
                dir="ltr"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                placeholder="GC-XXXX-XXXX-XXXX"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
              <button type="submit" className="dk-btn dk-btn--primary" disabled={busy || code.trim() === ""}>
                <Sparkles size={16} aria-hidden="true" />
                {t("desk.cards.activate")}
              </button>
            </form>
            {sold !== null && (
              <p className="dk-strong" role="status">
                {t("desk.cards.soldLine", { label: text(sold["label"]) ?? "", amount: fmt.money(sold["amount"]) })}
              </p>
            )}
          </Card>

          <Card id={ids.list} title={t("desk.cards.batches")} icon={<Gift size={18} />}>
            {cards.batches.length === 0 ? (
              <p className="dk-muted">{t("desk.cards.none")}</p>
            ) : (
              <ul className="dk-sell-lines">
                {cards.batches.map((batch) => {
                  const of = cards.cards.filter((c) => String(c["batch_id"]) === String(batch.id));
                  const shown = open !== null && String(open) === String(batch.id);
                  const unsold = Number(batch["unsold"] ?? of.filter((c) => c["status"] === "inactive").length);
                  const made = Number(batch["made"] ?? batch["count"] ?? of.length);
                  return (
                    <li key={String(batch.id)} className="dk-sell-line">
                      <div className="dk-sell-line-head">
                        <span className="dk-strong">
                          {t("desk.cards.batchLine", { count: made, amount: fmt.money(batch["amount"]) }, made)}
                        </span>
                        <span className="dk-muted">{fmt.dayTime(batch["at"])}</span>
                      </div>
                      <div className="dk-chips">
                        {batch["active"] === true || batch["active"] === 1 ? <Chip tone="pos">{t("desk.cards.allActive")}</Chip> : <Chip tone={unsold > 0 ? "info" : "pos"}>{t("desk.cards.unsold", { count: unsold, made }, unsold)}</Chip>}
                        {text(batch["note"]) !== null && <span className="dk-muted">{text(batch["note"])}</span>}
                      </div>
                      <div className="dk-chips">
                        <button type="button" className="dk-btn" aria-expanded={shown} onClick={() => setOpen(shown ? null : batch.id)}>
                          {shown ? t("desk.cards.hide") : t("desk.cards.show")}
                        </button>
                        {cards.readsCodes && (
                          <button type="button" className="dk-btn" disabled={busy} onClick={() => reprint({ batchId: batch.id, once: null })}>
                            <Printer size={16} aria-hidden="true" />
                            {t("desk.cards.printAgain")}
                          </button>
                        )}
                      </div>
                      {shown && (
                        <table className="dk-table">
                          <thead>
                            <tr>
                              <th scope="col">{t("desk.cards.card")}</th>
                              <th scope="col">{t("desk.cards.state")}</th>
                              <th scope="col">{t("desk.cards.balance")}</th>
                              {cards.readsCodes && <th scope="col"><span className="br-sr-only">{t("desk.cards.printOne")}</span></th>}
                            </tr>
                          </thead>
                          <tbody>
                            {of.map((card, index) => {
                              const w = word(text(card["status"]) ?? "inactive");
                              return (
                                <tr key={String(card.id)}>
                                  <td>
                                    <Fig>••••{text(card["label"])}</Fig>
                                  </td>
                                  <td>
                                    <Chip tone={w.tone}>{w.label}</Chip>
                                  </td>
                                  <td>{card["status"] === "inactive" ? <span className="dk-muted">{fmt.money(card["face"])}</span> : fmt.money(card["balance"])}</td>
                                  {cards.readsCodes && (
                                    <td>
                                      <button type="button" className="dk-iconbtn" disabled={busy} aria-label={t("desk.cards.printCard", { label: text(card["label"]) ?? "" })} onClick={() => reprint({ cardId: card.id, position: (index % 10) + 1 })}>
                                        <Printer size={15} aria-hidden="true" />
                                      </button>
                                    </td>
                                  )}
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>

        <div className="dk-col">
          <Card id={ids.make} title={t("desk.cards.make")} icon={<Printer size={18} />}>
            <div className="dk-grid2">
              <div className="dk-field">
                <label htmlFor="cards-count">{t("desk.cards.count")}</label>
                <input id="cards-count" className="dk-input dk-input--mono" inputMode="numeric" dir="ltr" value={count} aria-invalid={!countOk} onChange={(e) => setCount(e.target.value)} />
              </div>
              <div className="dk-field">
                <label htmlFor="cards-amount">{t("desk.cards.amount")}</label>
                <input id="cards-amount" className="dk-input dk-input--mono" inputMode="decimal" dir="ltr" value={amount} aria-invalid={value === null} onChange={(e) => setAmount(e.target.value)} />
              </div>
            </div>
            <div className="dk-chips dk-cards-quick">
              {QUICK.map((q) => (
                <button key={q} type="button" className="dk-sell-variant" aria-pressed={moneyOf(amount) === moneyOf(q)} onClick={() => setAmount(q)}>
                  {fmt.money(q)}
                </button>
              ))}
            </div>
            <div role="radiogroup" aria-label={t("desk.cards.when")} className="dk-sell-ways">
              <button type="button" role="radio" aria-checked={!active} className="dk-sell-way" onClick={() => setActive(false)}>
                <span className="dk-strong">{t("desk.cards.whenSold")}</span>
                <span className="dk-muted">{t("desk.cards.whenSoldSub")}</span>
              </button>
              <button type="button" role="radio" aria-checked={active} className="dk-sell-way" onClick={() => setActive(true)}>
                <span className="dk-strong">{t("desk.cards.atOnce")}</span>
                <span className="dk-muted">{t("desk.cards.atOnceSub")}</span>
              </button>
            </div>
            {active && (
              <div className="dk-field">
                <label htmlFor="cards-paid">{t("desk.cards.paidBy")}</label>
                <select id="cards-paid" className="dk-input" value={paidBy} onChange={(e) => setPaidBy(e.target.value as PaidBy)}>
                  <option value="cash">{t("desk.cards.paid.cash")}</option>
                  <option value="card">{t("desk.cards.paid.card")}</option>
                  <option value="other">{t("desk.cards.paid.other")}</option>
                </select>
              </div>
            )}
            <div className="dk-field">
              <label htmlFor="cards-note">{t("desk.cards.note")}</label>
              <input id="cards-note" className="dk-input" value={note} autoComplete="off" placeholder={t("desk.cards.notePh")} onChange={(e) => setNote(e.target.value)} />
            </div>
            {!countOk && <p className="dk-hint">{t("desk.cards.countRange", { most: MOST })}</p>}
            <button type="button" className="dk-btn dk-btn--primary dk-sell-go" disabled={!ready} onClick={make}>
              <Printer size={16} aria-hidden="true" />
              {countOk && value !== null ? t("desk.cards.makePrint", { count: n, amount: fmt.money(value) }, n) : t("desk.cards.makePrintNone")}
            </button>
            <p className="dk-hint">{t("desk.cards.printHint")}</p>
          </Card>
        </div>
      </div>
    </div>
  );
}
