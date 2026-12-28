/**
 * A customer's points, where they look for them: the card on their account
 * (what they have, what it gets them, when it ends, every point there was),
 * joining with a press of their own, and at checkout the reward they hold, or
 * the points that would be one.
 *
 * Drawn only where Offers & gift cards keeps a program for the shop: with
 * none, nothing here shows. The rewards' names are the owner's words; what a
 * reward takes off, Adminium says, as with any code.
 */
import { Award, Banknote, CheckCircle2, CircleAlert, Gift, Ticket, Undo2, X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";

import { useI18n, type MessageKey } from "../../i18n/index.tsx";
import { POINTS_APP, type HeldReward, type MyPoints, type PointsEntry, type PointsReward } from "../../points.ts";
import { count, dayYear, minus, money, shopDay } from "../format.ts";
import { ShopLink, useDialog } from "../parts.tsx";
import { answerAsk, askPoints, doPoints, offerFor, openPoints, orderBrings, standing, usePoints } from "../points.ts";
import { dropReward, useReward, useShop, type RewardNote } from "../store.ts";
import { Mono, rich } from "../words.tsx";
import { ConfirmSheet } from "./AfterParts.tsx";
import "../points.css";

/** An owner's words inside a line of ours: kept in their own direction. */
const Own = ({ children }: { children: ReactNode }) => (
  <strong>
    <bdi>{children}</bdi>
  </strong>
);

function useSay() {
  const { t, locale } = useI18n();
  const currency = useShop((s) => s.config.currency);
  return {
    t,
    points: (n: number): string => t("points.count", { count: count(n, locale) }, n),
    n: (value: number): string => count(value, locale),
    money: (value: number | string): string => money(value, currency, locale),
    day: (value: string): string => dayYear(value, locale),
    /** The owner's words inside a line of Arabic, kept from turning it over ("$5.00 off"). */
    own: (name: string): string => (locale.startsWith("ar") ? `\u2068${name}\u2069` : name),
  };
}

/** How points are collected, in one sentence of the page's own. */
function RateLine({ best }: { best: PointsReward | null }) {
  const say = useSay();
  const rules = usePoints((s) => s.program!.rules);
  return (
    <p className="nl-pts-line">
      {rules.by === "order" ? say.t("points.rate.order", { points: say.points(rules.each) }) : say.t("points.rate.money", { points: say.points(rules.each), amount: say.money(1) })}
      {rules.from > 0 && <> {say.t("points.rate.from", { amount: say.money(rules.from) })}</>}
      {best !== null && <> {rich(say.t, "points.worth", { points: say.points(best.points), reward: <Own>{best.name}</Own> })}</>}
    </p>
  );
}

function Failed() {
  const { t } = useI18n();
  return (
    <span role="alert" className="nl-error">
      <CircleAlert size={14} aria-hidden="true" />
      {t("points.failed")}
    </span>
  );
}

/**
 * Not a member: what the program is, and the one press that joins. An account alone joins nobody. Not drawn while the
 * owner has written no terms: there is nothing to say yes to, and Offers takes no member.
 */
function JoinCard() {
  const { locale } = useI18n();
  const say = useSay();
  const { t } = say;
  const program = usePoints((s) => s.program!);
  const busy = usePoints((s) => s.busy);
  const failed = usePoints((s) => s.failed);
  const name = useShop((s) => s.customer?.name ?? null);
  return (
    <section className="nl-pts" aria-labelledby="nl-pts-h">
      <div className="nl-pts-top">
        <Award size={22} aria-hidden="true" />
        <div className="nl-min0">
          <h2 id="nl-pts-h" className="nl-h4">
            {t("points.join.title")}
          </h2>
          <RateLine best={program.rewards.find((one) => one.here) ?? null} />
        </div>
      </div>
      <button type="button" className="nl-btn nl-btn--accent nl-pts-join" disabled={busy} aria-busy={busy || undefined} onClick={() => void doPoints({ kind: "join", name, language: locale })}>
        {t("points.join")}
      </button>
      {failed && <Failed />}
      <p className="nl-pts-small">
        {rich(t, "points.join.yes", {
          terms: (
            <button type="button" className="nl-pts-inline" onClick={() => openPoints("terms")}>
              {t("points.join.terms")}
            </button>
          ),
        })}{" "}
        {t("points.ends", { count: say.n(program.rules.months) }, program.rules.months)} {t("points.join.leave")}
      </p>
      <p className="nl-pts-small">{t("points.join.counter")}</p>
    </section>
  );
}

/** A reward they swapped for and have not used: with its last day, and both ways on from it. */
function HeldCard({ held, member }: { held: HeldReward; member: boolean }) {
  const say = useSay();
  const { t } = say;
  return (
    <section className="nl-pts nl-pts--held" aria-label={held.name}>
      <div className="nl-pts-top">
        <Ticket size={20} aria-hidden="true" />
        <div className="nl-min0">
          <h2 className="nl-h4">
            <bdi>{held.name}</bdi>
          </h2>
          <p className="nl-pts-small">
            {[
              ...(held.until === null ? [] : [t("points.goodUntil", { day: say.day(held.until) })]),
              ...(held.minSpend > 0 ? [t("points.minSpend", { amount: say.money(held.minSpend) })] : []),
              ...(held.here ? [] : [t("points.counterOnly")]),
            ].join(" · ")}
          </p>
        </div>
      </div>
      <div className="nl-pts-actions">
        {held.here && (
          <ShopLink to={{ view: "shop" }} className="nl-btn nl-btn--accent">
            {t("points.order")}
          </ShopLink>
        )}
        {/* Whoever left keeps a reward, and has no points left for it to go back to. */}
        {member && (
          <button type="button" className="nl-btn nl-btn--quiet" aria-haspopup="dialog" onClick={() => askPoints({ kind: "undo", held })} aria-label={t("points.undo.aria", { reward: say.own(held.name), points: say.points(held.points) })}>
            <Undo2 size={15} aria-hidden="true" className="nl-flip" />
            {t("points.undo")}
          </button>
        )}
      </div>
    </section>
  );
}

function RewardRow({ reward, points }: { reward: PointsReward; points: number }) {
  const say = useSay();
  const { t } = say;
  const enough = points >= reward.points;
  const Icon = reward.worth === "thing" ? Gift : Banknote;
  return (
    <li className="nl-pts-row">
      <Icon size={17} aria-hidden="true" />
      <span className="nl-grow nl-min0">
        <strong>
          <bdi>{reward.name}</bdi>
        </strong>
        <small>
          {say.points(reward.points)}
          {enough ? !reward.here && <> · {t("points.enough")}</> : <> · {t("points.toGo", { points: say.n(reward.points - points) })}</>}
        </small>
      </span>
      {reward.here && enough && (
        <button type="button" className="nl-btn nl-btn--accent nl-btn--sm" aria-haspopup="dialog" onClick={() => askPoints({ kind: "swap", reward, use: false })} aria-label={t("points.swap.aria", { reward: say.own(reward.name), points: say.points(reward.points) })}>
          {t("points.swap")}
        </button>
      )}
    </li>
  );
}

function MemberCard() {
  const say = useSay();
  const { t } = say;
  const program = usePoints((s) => s.program!);
  const mine = usePoints((s) => s.mine!);
  const member = mine.member!;
  const { points, open, best, next } = standing(mine, program);
  const here = program.rewards.filter((one) => one.here);
  const counter = program.rewards.filter((one) => !one.here);
  return (
    <section className="nl-pts" aria-labelledby="nl-pts-h">
      <div className="nl-pts-head">
        <div>
          <h2 id="nl-pts-h" className="nl-pts-kicker">
            {t("points.yours")}
          </h2>
          <span className="nl-pts-big">{say.n(points)}</span>
        </div>
        {member.level !== null && (
          <span className="nl-pill nl-pill--out nl-pts-level">
            <Award size={13} aria-hidden="true" />
            <bdi>{member.level}</bdi>
          </span>
        )}
      </div>
      {open > 0 && <p className="nl-pts-line">{t("points.open", { points: say.points(open) })}</p>}
      {best !== null ? (
        <p className="nl-pts-line">{points - best.points > 0 ? rich(t, "points.best", { points: say.points(points - best.points), reward: <Own>{best.name}</Own> }) : rich(t, "points.bestExact", { reward: <Own>{best.name}</Own> })}</p>
      ) : next !== null ? (
        <p className="nl-pts-line">{rich(t, "points.next", { points: say.points(next.points - member.balance), reward: <Own>{next.name}</Own> })}</p>
      ) : (
        <RateLine best={null} />
      )}
      {here.length > 0 && (
        <>
          <h3 className="nl-pts-sub">{t("points.get")}</h3>
          <ul className="nl-pts-list">
            {here.map((one) => (
              <RewardRow key={one.id} reward={one} points={member.balance} />
            ))}
          </ul>
        </>
      )}
      {counter.length > 0 && (
        <>
          <h3 className="nl-pts-sub nl-pts-sub--quiet">{t("points.counter")}</h3>
          <ul className="nl-pts-list">
            {counter.map((one) => (
              <RewardRow key={one.id} reward={one} points={member.balance} />
            ))}
          </ul>
        </>
      )}
      {mine.months.length > 0 && (
        <div className="nl-pts-part">
          <h3 className="nl-pts-sub">{t("points.when")}</h3>
          <dl className="nl-pts-ends">
            {mine.months.map((one) => (
              <div key={one.id}>
                <dt>{one.endsOn === null ? "" : say.day(one.endsOn)}</dt>
                <dd>
                  <Mono>{say.n(one.points)}</Mono>
                </dd>
              </div>
            ))}
          </dl>
          <p className="nl-pts-small">{t("points.when.note", { count: say.n(program.rules.warnDays) }, program.rules.warnDays)}</p>
        </div>
      )}
      <div className="nl-pts-part nl-pts-links">
        <button type="button" className="nl-link-btn" aria-haspopup="dialog" onClick={() => openPoints("entries")}>
          {t("points.every")}
        </button>
        {program.rules.terms !== null && (
          <button type="button" className="nl-link-btn" aria-haspopup="dialog" onClick={() => openPoints("terms")}>
            {t("points.terms")}
          </button>
        )}
        <button type="button" className="nl-link-btn" aria-haspopup="dialog" onClick={() => askPoints({ kind: "leave" })}>
          {t("points.leave")}
        </button>
      </div>
    </section>
  );
}

/** The points on a signed-in customer's own page. Nothing where the shop has no program. */
export function PointsCard() {
  const say = useSay();
  const { t } = say;
  const program = usePoints((s) => s.program);
  const mine = usePoints((s) => s.mine);
  const done = usePoints((s) => s.done);
  if (program === null || mine === null) return null;
  const words = done === null ? null : done === "swapped" ? t("points.done.swapped", { points: say.points(Math.max(0, mine.member?.balance ?? 0)) }) : done === "undone" ? t("points.done.undone") : done === "joined" ? t("points.done.joined") : t("points.done.left");
  return (
    <div className="nl-pts-stack">
      {/* Always there, so a reader hears it change. */}
      <div role="status">
        {words !== null && (
          <div className="nl-pts-done">
            <CheckCircle2 size={17} aria-hidden="true" />
            <span>{words}</span>
          </div>
        )}
      </div>
      {mine.held.map((one) => (
        <HeldCard key={one.id} held={one} member={mine.member !== null} />
      ))}
      {mine.member !== null ? <MemberCard /> : program.rules.terms !== null && <JoinCard />}
      <PointsDialogs />
    </div>
  );
}

/** What a line of points is, in the customer's words; one this app has no word for is the shop's doing. */
const KIND: Readonly<Record<string, MessageKey>> = {
  earn: "points.kind.earn",
  return: "points.kind.return",
  swap: "points.kind.swap",
  undo: "points.kind.undo",
  adjust: "points.kind.adjust",
  end: "points.kind.end",
  bring: "points.kind.bring",
};

/** Where points of another of the owner's apps come from: a place, never that app's own number. */
const PLACE: Readonly<Record<string, MessageKey>> = {
  pos: "points.place.pos",
  ordering: "points.place.ordering",
  bookings: "points.place.bookings",
  [POINTS_APP]: "points.place.shop",
};

/** What stands beside a line of points: the order or the place, the reward, or what the owner wrote for the customer. */
function Beside({ entry }: { entry: PointsEntry }) {
  const { t } = useSay();
  if (entry.kind === "swap" || entry.kind === "undo") return entry.label === null || /^\d+$/.test(entry.label) ? null : <><bdi>{entry.label}</bdi> · </>;
  if (entry.kind === "adjust") return entry.said === null ? null : <><bdi>{entry.said}</bdi> · </>;
  if (entry.kind === "end" || entry.app === null) return null;
  return <>{entry.app === POINTS_APP && entry.label !== null ? t("points.at.order", { number: entry.label }) : t(PLACE[entry.app] ?? "points.place.other")} · </>;
}

/** The questions, every point there was, and the program's terms. */
function PointsDialogs() {
  const ask = usePoints((s) => s.ask);
  const open = usePoints((s) => s.open);
  return (
    <>
      {ask !== null && <Ask />}
      {open !== null && <Sheet which={open} />}
    </>
  );
}

/** What leaving does, said before it is pressed: what goes, and what is kept for how long. */
function leaving(say: ReturnType<typeof useSay>, balance: number, keeps: MyPoints["keeps"], holds: boolean): string {
  const { t } = say;
  if (keeps === "year") return [t("points.leave.owed", { points: say.points(-balance) }), ...(holds ? [t("points.leave.unused")] : [])].join(" ");
  if (keeps === "days") return [...(balance > 0 ? [t("points.leave.lose", { points: say.points(balance) })] : []), t("points.leave.days")].join(" ");
  return balance > 0 ? t("points.leave.body", { points: say.points(balance) }) : balance < 0 ? t("points.leave.open") : t("points.leave.none");
}

function Ask() {
  const say = useSay();
  const { t } = say;
  const ask = usePoints((s) => s.ask)!;
  const mine = usePoints((s) => s.mine);
  const busy = usePoints((s) => s.busy);
  const failed = usePoints((s) => s.failed);
  const net = useShop((s) => Number(s.basketQuote?.quote?.order["net"] ?? 0));
  const balance = mine?.member?.balance ?? 0;
  const common = { idBase: "nl-pts-ask", open: true, onClose: () => askPoints(null), keep: t("points.back"), busy, onConfirm: () => void answerAsk(), ...(failed ? { note: <Failed /> } : {}) };
  if (ask.kind === "swap") {
    const { reward } = ask;
    // A reward worth more than the order: what is over is lost, said before the points go.
    const over = ask.use && reward.value !== null && net > 0 && reward.value > net ? reward.value - net : 0;
    const text = [t("points.swap.body", { points: say.points(reward.points), left: say.points(balance - reward.points) }), t("points.swap.days", { count: say.n(reward.days) }, reward.days), ...(over > 0 ? [t("points.swap.over", { amount: say.money(over) })] : [])].join(" ");
    return <ConfirmSheet {...common} tone="accent" title={t("points.swap.title", { reward: say.own(reward.name) })} text={text} confirm={t("points.swap")} />;
  }
  if (ask.kind === "undo") return <ConfirmSheet {...common} tone="accent" title={t("points.undo.title", { reward: say.own(ask.held.name) })} text={t("points.undo.body", { points: say.points(ask.held.points) })} confirm={t("points.undo")} />;
  return <ConfirmSheet {...common} title={t("points.leave.title")} text={leaving(say, balance, mine?.keeps ?? null, (mine?.held.length ?? 0) > 0)} confirm={t("points.leave.yes")} />;
}

function Sheet({ which }: { which: "entries" | "terms" }) {
  const say = useSay();
  const { t } = say;
  const titleId = useId();
  const zone = useShop((s) => s.config.timezone);
  const terms = usePoints((s) => s.program?.rules.terms ?? "");
  const mine = usePoints((s) => s.mine);
  const entries = mine?.entries ?? [];
  const close = () => openPoints(null);
  const ref = useDialog(true, close);
  return (
    <div className="nl-scrim nl-scrim--center" onClick={close}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={titleId} className="nl-dialog nl-dialog--wide" onClick={(e) => e.stopPropagation()}>
        <div className="nl-dialog-head">
          <h2 id={titleId} className="nl-dialog-title">
            {which === "terms" ? t("points.terms.title") : t("points.every")}
          </h2>
          <button type="button" className="nl-icon-btn" aria-label={t("shop.close")} onClick={close}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="nl-dialog-body">
          {which === "terms" ? (
            <div className="nl-pts-terms" dir="auto" tabIndex={0} role="region" aria-labelledby={titleId}>
              {terms}
            </div>
          ) : entries.length === 0 ? (
            <p className="nl-pts-line">{t("points.every.none")}</p>
          ) : (
            <ul className="nl-pts-entries" tabIndex={0} aria-labelledby={titleId}>
              {entries.map((one) => (
                <li key={one.id}>
                  <span className="nl-min0">
                    <strong>{t(KIND[one.kind] ?? "points.kind.adjust")}</strong>
                    <small>
                      <Beside entry={one} />
                      {say.day(shopDay(one.at, zone) ?? "")}
                    </small>
                  </span>
                  <span className="nl-mono" dir="ltr">
                    {one.points > 0 ? "+" : "−"}
                    {say.n(Math.abs(one.points))}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

/** What a refused reward says at checkout. */
function RewardWords({ note }: { note: RewardNote }) {
  const say = useSay();
  const { t } = say;
  switch (note.kind) {
    case "minimum":
      return <>{t("points.err.minimum", { amount: say.money(note.amount) })}</>;
    case "items":
      return <>{t("points.err.items")}</>;
    case "off":
      return <>{t("points.err.off")}</>;
    case "tooMany":
      return <>{t("points.err.tooMany")}</>;
    case "invalid":
      return <>{t("points.err.invalid")}</>;
  }
}

/** At checkout, beside the code and the gift card: a reward in hand to use here, the one on the order, or the points that would be one. */
export function CheckoutPoints({ net }: { net: number }) {
  const { locale } = useI18n();
  const say = useSay();
  const { t } = say;
  const currency = useShop((s) => s.config.currency);
  const program = usePoints((s) => s.program);
  const mine = usePoints((s) => s.mine);
  const used = useShop((s) => s.reward);
  const note = useShop((s) => s.rewardNote);
  const checking = useShop((s) => s.basketQuote?.state === "busy");
  const applied = useShop((s) => s.basketQuote?.quote?.applied ?? null);
  const taken = useRef<HTMLButtonElement | null>(null);
  const was = useRef(used);
  useEffect(() => {
    // Taken off again: the button it came back as takes the focus the cross had.
    if (was.current !== null && used === null) taken.current?.focus();
    was.current = used;
  }, [used]);
  if (program === null || mine === null) return null;
  const said = note !== null && (
    <span role="alert" className="nl-error nl-error--wrap">
      <CircleAlert size={14} aria-hidden="true" />
      <span>
        <RewardWords note={note} />
      </span>
    </span>
  );
  if (used !== null) {
    // The reward is the last of what was typed: it is sent after every code.
    const row = checking ? undefined : applied?.filter((a) => a.typed).at(-1);
    return (
      <div className="nl-applied" role="status">
        <Ticket size={16} aria-hidden="true" />
        <span className="nl-grow">{rich(t, "points.co.row", { reward: <bdi>{used.name}</bdi> })}</span>
        {row === undefined ? <span>{t("points.co.checking")}</span> : <Mono>{minus(row.amount, currency, locale)}</Mono>}
        <button type="button" className="nl-icon-btn nl-icon-btn--plain nl-icon-btn--sm" aria-label={t("shop.basket.removeOf", { name: used.name })} onClick={() => dropReward()}>
          <X size={15} aria-hidden="true" />
        </button>
      </div>
    );
  }
  const held = mine.held.find((one) => one.here);
  const offer = held === undefined ? offerFor(mine, program, net) : null;
  if (held === undefined && offer === null)
    return (
      <>
        {said}
        <PointsDialogs />
      </>
    );
  return (
    <div className={`nl-pts-offer${held === undefined ? "" : " nl-pts-offer--held"}`}>
      <div className="nl-pts-top">
        {held === undefined ? <Award size={19} aria-hidden="true" /> : <Ticket size={19} aria-hidden="true" />}
        <div className="nl-min0">
          <strong className="nl-pts-offer-h">{held === undefined ? t("points.co.have", { points: say.points(mine.member?.balance ?? 0) }) : rich(t, "points.co.reward", { reward: <bdi>{held.name}</bdi> })}</strong>
          <span className="nl-pts-small">{held === undefined ? rich(t, "points.worth", { points: say.points(offer!.points), reward: <bdi>{offer!.name}</bdi> }) : held.until !== null && t("points.goodUntil", { day: say.day(held.until) })}</span>
        </div>
      </div>
      {held === undefined ? (
        <button ref={taken} type="button" className="nl-btn nl-btn--quiet nl-btn--block" aria-haspopup="dialog" onClick={() => askPoints({ kind: "swap", reward: offer!, use: true })}>
          {t("points.co.swap")}
        </button>
      ) : (
        <button ref={taken} type="button" className="nl-btn nl-btn--ink nl-btn--block" onClick={() => useReward(held)}>
          {t("points.co.use")}
        </button>
      )}
      {said}
      <PointsDialogs />
    </div>
  );
}

/** Under the totals: what the order brings once it is sent or picked up. For members alone. */
export function BringsLine({ net }: { net: number }) {
  const say = useSay();
  const program = usePoints((s) => s.program);
  const mine = usePoints((s) => s.mine);
  const points = orderBrings(mine, program, net);
  if (points === 0) return null;
  return (
    <p className="nl-pts-brings">
      <Award size={16} aria-hidden="true" />
      <span>{say.t("points.co.brings", { points: say.points(points) })}</span>
    </p>
  );
}
