/**
 * The desk's side of the shop's legal duties (plan 83, OS-L; P5 C, CD23,
 * CD24, D10), for whoever may write the settings (the warnings) or check a
 * cancellation (the card), by permission and never a role's name:
 *
 *   - Today's warnings while a text the shop needs is empty, as Adminium
 *     keeps them (0.3.86): the legal notice and the privacy notice always
 *     (CD24); the terms and the withdrawal information while the EU parts are
 *     on; the business named on them; earlier texts not yet copied in. Each
 *     links to the settings' card, which points to Studio. Never a pause.
 *   - Today's "Cancellations to check": every "Cancel a contract" not yet
 *     checked, as the customer typed it (the whole order, or some items with
 *     their words), when it was received, and "Receipt not delivered" when the
 *     outbox says so. The owner links each to an order (hints: the same
 *     number, the same e-mail, a similar name) and marks it checked. Nothing
 *     the customer typed is ever written, and no order row is touched.
 *   - The settings' "Legal pages" card: the EU switch, and where the texts are
 *     written now (Studio › Legal texts, Adminium 0.3.86).
 *
 * Product research, not legal advice (`workplan/83-research/D-outside.md`).
 */
import { useMemo, useState, type ReactNode } from "react";
import { AlertTriangle, Check, FileText, FileX, Link2, Scale } from "lucide-react";

import "../legal.css";

import { useData, useEnv, useRun } from "../env.tsx";
import { useFmt } from "../format.ts";
import { go } from "../store.ts";
import { Card, Chip, Fig, Sheet, Switch } from "../ui.tsx";
import { same, text, type Id, type Row } from "../wire.ts";
import type { DeskData, LegalNeed } from "../door.ts";
import { useT, type MessageKey } from "../../i18n/index.tsx";

/** Whether the shop's EU parts are on, as Adminium works it out (`eu_on`). */
export const euOn = (settings: Row | null): boolean => {
  const v = settings?.["eu_on"];
  return v === 1 || v === "1" || v === true;
};

/**
 * The pages the shop needs that are still empty, read from its own settings (the demo, and a desk whose Adminium
 * keeps no legal texts): the legal notice always; terms and withdrawal while EU is on. On Adminium 0.3.86 the needs
 * are Adminium's own (`DeskData.legalNeeds`), for the texts kept in Studio › Legal texts.
 */
export function legalGaps(settings: Row | null): LegalNeed[] {
  if (settings === null) return [];
  const empty = (key: string) => (text(settings[key]) ?? "").trim() === "";
  const eu = euOn(settings);
  return [...(empty("legal_notice") ? ["legalNotice" as const] : []), ...(eu && empty("terms") ? ["terms" as const] : []), ...(eu && empty("withdrawal_info") ? ["withdrawal" as const] : [])];
}

const GAP_WORDS: Record<LegalNeed, MessageKey> = {
  legalNotice: "desk.legal.missing.legalNotice",
  privacy: "desk.legal.missing.privacy",
  terms: "desk.legal.missing.terms",
  withdrawal: "desk.legal.missing.withdrawal",
  identity: "desk.legal.missing.identity",
  import: "desk.legal.missing.import",
};

/** Whether the person may write the settings (the warnings) or check a cancellation (the card): by permission, never a role's name. */
function useMay(table: "settings" | "withdrawals"): boolean {
  const { door } = useEnv();
  return door.who().can(table, "update");
}

/** One warning for each empty page the shop needs, each with the way to fill it. Never a pause. */
export function LegalWarnings() {
  const t = useT();
  const data = useData();
  const may = useMay("settings");
  if (!may) return null;
  return (
    <>
      {(data.legalNeeds ?? legalGaps(data.settings)).map((gap) => (
        <div key={gap} className="dk-banner dk-banner--warn" role="note" data-legal-gap={gap}>
          <AlertTriangle size={16} aria-hidden="true" />
          <span>{t(GAP_WORDS[gap])}</span>
          <button type="button" className="dk-link" onClick={() => go("settings")}>
            {t("desk.legal.fill")}
          </button>
        </div>
      ))}
    </>
  );
}

// ── cancellations to check ─────────────────────────────────────────────────

/** Not checked yet, oldest first: the one waiting longest is on top. */
export function toCheck(data: DeskData): Row[] {
  return data.withdrawals.filter((w) => w["checked"] !== true).sort((a, b) => String(a["received_at"] ?? "").localeCompare(String(b["received_at"] ?? "")) || Number(a.id) - Number(b.id));
}

/** Whether the outbox says the receipt did not go: its message failed. */
export function receiptFailed(data: DeskData, withdrawal: Row): boolean {
  return data.messages.some((m) => same(m["withdrawal_id"], withdrawal.id) && text(m["status"]) === "failed");
}

const fold = (s: string): string =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();
const digits = (s: string): string => s.replace(/\D/g, "");
const words = (s: string): string[] => fold(s).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 2);

export type Hint = "sameNumber" | "sameEmail" | "similarName";

/** Why an order may be the one a cancellation is about: never a decision, only a hint the owner reads. */
export function hintsFor(withdrawal: Row, order: Row): Hint[] {
  const out: Hint[] = [];
  const typed = text(withdrawal["order_ref"]) ?? "";
  const number = text(order["number"]) ?? "";
  const stripped = (s: string) => fold(s).replace(/[^\p{L}\p{N}]/gu, "");
  if (typed !== "" && number !== "" && (stripped(typed) === stripped(number) || (digits(typed) !== "" && digits(typed) === digits(number)))) out.push("sameNumber");
  const email = (text(withdrawal["email"]) ?? "").trim().toLowerCase();
  if (email !== "" && email === (text(order["email"]) ?? "").trim().toLowerCase()) out.push("sameEmail");
  const mine = new Set(words(text(withdrawal["name"]) ?? ""));
  if ([...words(text(order["name"]) ?? ""), ...words(text(order["ship_name"]) ?? "")].some((w) => mine.has(w))) out.push("similarName");
  return out;
}

const WEIGHT: Record<Hint, number> = { sameNumber: 4, sameEmail: 2, similarName: 1 };

/** The orders a cancellation may be about, likeliest first, then the rest a search finds. */
export function candidates(data: DeskData, withdrawal: Row, query: string): { order: Row; hints: Hint[] }[] {
  const q = fold(query.trim());
  const scored = data.orders.map((order) => ({ order, hints: hintsFor(withdrawal, order) }));
  const found = scored.filter(({ order, hints }) => {
    if (q === "") return hints.length > 0;
    return [order["number"], order["name"], order["ship_name"], order["email"]].some((v) => fold(text(v) ?? "").includes(q));
  });
  const score = (hints: Hint[]) => hints.reduce((n, h) => n + WEIGHT[h], 0);
  return found.sort((a, b) => score(b.hints) - score(a.hints) || Number(b.order.id) - Number(a.order.id)).slice(0, 12);
}

const HINT_WORDS: Record<Hint, MessageKey> = { sameNumber: "desk.legal.sameNumber", sameEmail: "desk.legal.sameEmail", similarName: "desk.legal.similarName" };

function LinkSheet({ withdrawal, onClose }: { withdrawal: Row; onClose: () => void }) {
  const t = useT();
  const fmt = useFmt();
  const data = useData();
  const { busy, run } = useRun();
  const [query, setQuery] = useState("");
  const list = useMemo(() => candidates(data, withdrawal, query), [data, withdrawal, query]);
  const link = (order: Row) =>
    void run(async (d) => {
      await d.saveWithdrawal(withdrawal, { order_id: order.id as Id });
      onClose();
      return t("desk.legal.toastLinked", { number: text(order["number"]) ?? "" });
    });
  return (
    <Sheet labelledBy="wd-link-h" describedBy="wd-link-sub" wide onClose={onClose}>
      <h2 id="wd-link-h" className="dk-sheet-title">
        {t("desk.legal.pick")}
      </h2>
      <p id="wd-link-sub" className="dk-muted">
        {t("desk.legal.pickSub", { typed: text(withdrawal["order_ref"]) ?? "" })}
      </p>
      <div className="dk-field">
        <label htmlFor="wd-link-q">{t("desk.legal.search")}</label>
        <input id="wd-link-q" className="dk-input" type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      {list.length === 0 ? (
        <div className="dk-empty dk-empty--small">{t("desk.legal.noMatch")}</div>
      ) : (
        <ul className="dk-wd-picks">
          {list.map(({ order, hints }) => (
            <li key={String(order.id)} className="dk-list-row">
              <Fig strong>{text(order["number"])}</Fig>
              <span className="dk-strong">{text(order["name"]) ?? text(order["ship_name"])}</span>
              <span className="dk-muted">{fmt.day(order["placed_at"])}</span>
              <span className="dk-chips">
                {hints.map((h) => (
                  <Chip key={h} tone="info">
                    {t(HINT_WORDS[h])}
                  </Chip>
                ))}
              </span>
              <button type="button" className="dk-btn dk-btn--sm dk-wd-pick" disabled={busy} aria-label={`${t("desk.legal.choose")} · ${text(order["number"]) ?? ""}`} onClick={() => link(order)}>
                {t("desk.legal.choose")}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="dk-sheet-foot">
        <button type="button" className="dk-btn" onClick={onClose}>
          {t("desk.legal.close")}
        </button>
      </div>
    </Sheet>
  );
}

function CancellationRow({ withdrawal, onLink }: { withdrawal: Row; onLink: () => void }) {
  const t = useT();
  const fmt = useFmt();
  const data = useData();
  const { busy, run } = useRun();
  const linked = withdrawal["order_id"] === null || withdrawal["order_id"] === undefined ? undefined : data.orders.find((o) => same(o.id, withdrawal["order_id"]));
  const scope = text(withdrawal["scope"]) === "some" ? t("desk.legal.some", { which: text(withdrawal["which"]) ?? "" }) : t("desk.legal.whole");
  const number = text(withdrawal["number"]) ?? "";
  return (
    <li className="dk-wd" data-withdrawal={number}>
      <div className="dk-wd-head">
        <Fig strong>{number}</Fig>
        <span className="dk-muted">{t("desk.legal.received", { when: fmt.dayTime(withdrawal["received_at"]) })}</span>
        {receiptFailed(data, withdrawal) && <Chip tone="danger">{t("desk.legal.receiptFailed")}</Chip>}
      </div>
      <div className="dk-wd-body">
        <span className="dk-strong" dir="auto">
          {text(withdrawal["name"])}
        </span>
        <span className="dk-muted" dir="ltr">
          {text(withdrawal["email"])}
        </span>
        <span>
          {t("desk.legal.typed")}: <Fig>{text(withdrawal["order_ref"])}</Fig>
        </span>
        <span dir="auto">{scope}</span>
      </div>
      <div className="dk-wd-actions">
        {linked !== undefined && (
          <a
            href="#main"
            className="dk-num-link"
            onClick={(e) => {
              e.preventDefault();
              go("order", { orderId: linked.id });
            }}
          >
            {t("desk.legal.linked", { number: text(linked["number"]) ?? "" })}
          </a>
        )}
        <button type="button" className="dk-btn dk-btn--sm" aria-label={`${t("desk.legal.linkTo")} · ${number}`} onClick={onLink}>
          <Link2 size={14} aria-hidden="true" />
          {t("desk.legal.linkTo")}
        </button>
        <button
          type="button"
          className="dk-btn dk-btn--sm dk-btn--primary"
          disabled={busy}
          aria-label={`${t("desk.legal.check")} · ${number}`}
          onClick={() =>
            void run(async (d) => {
              await d.saveWithdrawal(withdrawal, { checked: true });
              return t("desk.legal.toastChecked");
            })
          }
        >
          <Check size={14} aria-hidden="true" />
          {t("desk.legal.check")}
        </button>
      </div>
    </li>
  );
}

/** Today's card: shown while one is waiting, never empty space. */
export function CancellationsCard() {
  const t = useT();
  const data = useData();
  const may = useMay("withdrawals");
  const [linking, setLinking] = useState<Row | null>(null);
  const rows = toCheck(data);
  if (!may || rows.length === 0) return null;
  return (
    <Card id="wd-check-h" title={t("desk.legal.cancelTitle")} icon={<FileX size={18} />} aside={<Chip tone="warn">{String(rows.length)}</Chip>} className="dk-wd-card">
      <p className="dk-muted dk-wd-sub">{t("desk.legal.cancelSub")}</p>
      <ul className="dk-wd-list">
        {rows.map((w) => (
          <CancellationRow key={String(w.id)} withdrawal={w} onLink={() => setLinking(w)} />
        ))}
      </ul>
      {linking !== null && <LinkSheet withdrawal={linking} onClose={() => setLinking(null)} />}
    </Card>
  );
}

// ── the settings card ─────────────────────────────────────────────────────

type Input = (f: { key: string; label: MessageKey; area?: boolean; hint?: MessageKey }) => ReactNode;

/** Where Adminium keeps the shop's legal texts and its business (0.3.86): Studio, on the same server as the desk. */
export const STUDIO_LEGAL = "/studio/legal";

/**
 * The settings' "Legal pages" card: the EU switch (left alone, it follows the shop's country), and where the texts
 * are written now. From Adminium 0.3.86 the legal notice, the privacy notice, the terms and the withdrawal
 * information, and the business named on them, are kept by Adminium for this install, in Studio › Legal texts, as
 * numbered versions; the texts the shop kept in its settings became version 1 there at the update.
 */
export function LegalSettingsCard({ value, set, settings }: { value: (key: string) => unknown; set: (key: string, v: unknown) => void; input?: Input; settings: Row }) {
  const t = useT();
  const chosen = value("sells_eu");
  const on = chosen === true || chosen === 1 || ((chosen === null || chosen === undefined) && euOn(settings));
  return (
    <Card id="set-legal" title={t("desk.legal.card")} icon={<Scale size={18} />}>
      <div className="dk-toggle">
        <Switch on={on} labelledBy="set-sells_eu-l" onChange={(next) => set("sells_eu", next)} />
        <div>
          <div id="set-sells_eu-l" className="dk-strong">
            {t("desk.legal.eu")}
          </div>
          <div className="dk-hint">{t("desk.legal.euHint")}</div>
        </div>
      </div>
      <p className="dk-hint" data-legal-studio="">
        {t("desk.legal.studio")}
      </p>
      <a className="dk-btn" href={STUDIO_LEGAL} target="_blank" rel="noopener">
        {t("desk.legal.openStudio")}
      </a>
      <div className="dk-note">
        <FileText size={15} aria-hidden="true" />
        {t("desk.legal.note")}
      </div>
    </Card>
  );
}
