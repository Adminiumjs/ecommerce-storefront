/**
 * The shop's own van on the desk, for people who never open the dashboard:
 * the card on an order that goes with it, what is packed for it, and a
 * delivery that did not work out.
 *
 * What it says is the last Deliveries told the order; this asks Deliveries
 * nothing. NOTHING HERE DECIDES: a delivery that failed leaves the order and
 * the money as they are, and the card says who may do what. A driver's phone
 * may be behind, so "not heard yet" is never written as "not delivered".
 */
import { useState, type ReactNode } from "react";
import { Banknote, CalendarDays, Check, CircleHelp, CloudOff, Inbox, Lock, MapPin, Navigation, Truck, Undo2, X } from "lucide-react";

import { useT, type MessageKey } from "../i18n/index.tsx";
import { removalReaches, STAGES, howOf, isVan, stageOf, HOW } from "../van.ts";
import type { DeskData, DeskFacts, Person } from "./door.ts";
import { useData, useEnv, useRun } from "./env.tsx";
import { customerOf, DELIVERIES, handedInPart, isOwner, orderMoves, status } from "./facts.ts";
import { useFmt, type Fmt } from "./format.ts";
import { go, openSheet } from "./store.ts";
import { Card, Fig, type Tone } from "./ui.tsx";
import { num, text, type Row } from "./wire.ts";

type VanChip = "toPlan" | "planned" | "onVan" | "onWay" | "checking" | "delivered" | "part" | "failed" | "takenBack";
const CHIP: Record<VanChip, { word: MessageKey; tone: Tone; icon: ReactNode }> = {
  toPlan: { word: "desk.van.chip.toPlan", tone: "neutral", icon: <Inbox size={13} /> },
  planned: { word: "desk.van.chip.planned", tone: "neutral", icon: <CalendarDays size={13} /> },
  onVan: { word: "desk.van.chip.onVan", tone: "accent", icon: <Truck size={13} className="dk-flip" /> },
  onWay: { word: "desk.van.chip.onWay", tone: "accent", icon: <Navigation size={13} /> },
  checking: { word: "desk.van.chip.checking", tone: "warn", icon: <CircleHelp size={13} /> },
  delivered: { word: "desk.van.chip.delivered", tone: "pos", icon: <Check size={13} /> },
  part: { word: "desk.van.chip.part", tone: "warn", icon: <CircleHelp size={13} /> },
  failed: { word: "desk.van.chip.failed", tone: "danger", icon: <X size={13} /> },
  takenBack: { word: "desk.van.chip.takenBack", tone: "neutral", icon: <Undo2 size={13} className="dk-flip" /> },
};

/** Where its stop is; null while Deliveries has said nothing about it. */
export function vanChip(order: Row): VanChip | null {
  switch (stageOf(order)) {
    case STAGES.stopped:
      return "takenBack";
    case STAGES.waiting:
      return text(order["delivery_day"]) === null ? "toPlan" : "planned";
    case STAGES.onVan:
      return "onVan";
    case STAGES.onWay:
      return text(order["delivery_state"]) === "in_doubt" ? "checking" : "onWay";
    case STAGES.delivered:
      return handedInPart(order) === null ? "delivered" : "part";
    case STAGES.failed:
      return "failed";
    default:
      return null;
  }
}

/** A chip with its mark: the state is said by word and shape, never by colour alone. */
export function VanChipOf({ chip }: { chip: VanChip }) {
  const t = useT();
  const { word, tone, icon } = CHIP[chip];
  return (
    <span className={`dk-chip dk-chip--${tone} dk-van-chip`}>
      <span aria-hidden="true">{icon}</span>
      {t(word)}
    </span>
  );
}

/** "Thu 11 Mar, 14:00–16:00", or the day alone while the round has no times. */
function whenOf(fmt: Fmt, order: Row): string {
  const from = fmt.time(order["window_from"]);
  const to = fmt.time(order["window_to"]);
  return [fmt.day(order["delivery_day"]), from === "" || to === "" ? "" : `${from}–${to}`].filter(Boolean).join(fmt.comma);
}

const REASON: Record<string, MessageKey> = {
  nobody_there: "desk.van.reason.nobody",
  wrong_address: "desk.van.reason.address",
  refused: "desk.van.reason.refused",
  damaged: "desk.van.reason.damaged",
  no_access: "desk.van.reason.access",
  out_of_time: "desk.van.reason.time",
  called_back: "desk.van.reason.calledBack",
};
const DONE: Record<number, MessageKey> = { [HOW.door]: "desk.van.how.door", [HOW.neighbour]: "desk.van.how.neighbour", [HOW.left]: "desk.van.how.left", [HOW.counter]: "desk.van.how.counter" };

/** How it ended, with its time: "Nobody there, 15:20". A shop's own words stand in quotes, as it wrote them. */
function Ended({ order }: { order: Row }) {
  const t = useT();
  const fmt = useFmt();
  const note = text(order["delivery_note"]);
  const part = handedInPart(order);
  const key = stageOf(order) === STAGES.delivered ? DONE[howOf(order) ?? 0] : note === null ? undefined : REASON[note];
  const time = fmt.time(order["delivered_at"]);
  const plain: MessageKey = stageOf(order) === STAGES.delivered ? "desk.van.chip.delivered" : "desk.van.chip.failed";
  return (
    <p className="dk-van-big">
      {part !== null ? t("desk.van.part", part) : key !== undefined ? t(key) : note === null ? t(plain) : <bdi>“{note}”</bdi>}
      {time !== "" && (
        <>
          {fmt.comma}
          <Fig>{time}</Fig>
        </>
      )}
    </p>
  );
}

/** Whether an order's stop was made of somebody who has had their details removed in the shop since, or had before. */
const removedOf = (data: DeskData, order: Row): string | null => (num(order["van_receipt"]) === null ? null : text(customerOf(data, order)?.["forgotten_at"]));

/**
 * A person who had their details removed in the shop, whose stop still names them, so that Deliveries is to be told by
 * hand: removed before the shop could pass it on (0.2.43), beside a Deliveries it does not reach, or before the order
 * was packed, which made a stop with the address the order keeps.
 */
export function removedStillInVan(data: DeskData, order: Row, facts: DeskFacts): boolean {
  const removed = removedOf(data, order);
  if (removed === null) return false;
  const before = customerOf(data, order)?.["in_deliveries"];
  return before === true || before === 1 || !removalReaches(facts.addOnVersions?.[DELIVERIES]) || Date.parse(String(order["packed_at"])) > Date.parse(removed);
}

/** The orders of people who had their details removed in the last 30 days: what Today reminds the owner of. */
export function removedLately(data: DeskData, facts: DeskFacts, now: number): Row[] {
  return data.orders.filter((o) => {
    if (!removedStillInVan(data, o, facts)) return false;
    const at = Date.parse(String(customerOf(data, o)?.["forgotten_at"]));
    return !Number.isNaN(at) && now - at <= 30 * 86_400_000;
  });
}

/**
 * Whether this person may put a van order's address right now: the owner or the manager, while the driver is not at the
 * door. While Deliveries is switched off, only an order it has said nothing of: a stop would keep the old address, and
 * Adminium refuses the change. Not on a stop that names nobody any more: the correction would name them again.
 */
export const mayCorrectAddress = (data: DeskData, order: Row, who: Person, facts: DeskFacts): boolean =>
  isVan(order) && (removedOf(data, order) === null || removedStillInVan(data, order, facts)) && (facts.addOns.includes(DELIVERIES) || stageOf(order) === null) && isOwner(who) && who.can("orders", "update") && num(order["address_open"]) === 1 && ["paid", "packed", "shipped"].includes(status(order)) && text(order["address_line1"]) !== null;

/** The card on an order that goes with the shop's own van. */
export function VanCard({ order }: { order: Row }) {
  const t = useT();
  const fmt = useFmt();
  const data = useData();
  const { door } = useEnv();
  const { busy, run } = useRun();
  const who = door.who();
  const owner = isOwner(who);
  const s = status(order);
  if (!isVan(order) || !["paid", "packed", "shipped", "handed", "cancelled"].includes(s)) return null;
  const facts = door.facts();
  const on = facts.addOns.includes(DELIVERIES);
  const chip = vanChip(order);
  // Cancelled before the van heard of it: there is nothing to say.
  if (chip === null && (s === "cancelled" || s === "handed")) return null;

  const still = removedStillInVan(data, order, facts);
  // Removed while the van had yet to come: its stop names nobody, and the driver has to be told the door.
  const nameless = !still && removedOf(data, order) !== null && [STAGES.waiting, STAGES.onVan, STAGES.onWay].some((stage) => stage === stageOf(order));

  const paid = t("desk.status.paid");
  const shipped = t("desk.status.shipped");
  const when = whenOf(fmt, order);
  const again = fmt.day(order["again_on"]);
  const big = (words: ReactNode) => <p className="dk-van-big">{words}</p>;
  const say = (key: MessageKey, vars?: Record<string, string>) => <p className="dk-van-say">{t(key, vars)}</p>;
  const mark = (icon: ReactNode, tone: "info" | "warn", lead: MessageKey, rest: MessageKey) => (
    <div className={`dk-van-mark dk-van-mark--${tone}`} role="note">
      <span aria-hidden="true">{icon}</span>
      <p>
        <strong>{t(lead)}</strong> {t(rest)}
      </p>
    </div>
  );
  const back = s === "packed" && orderMoves(order, who).unpack && (
    <>
      <div className="dk-moves">
        <button
          type="button"
          className="dk-btn"
          disabled={busy}
          onClick={() =>
            void run(async (d) => {
              await d.moveOrder(order, "paid");
              return t("desk.shipment.movedBack", { status: paid });
            })
          }
        >
          <Undo2 size={16} aria-hidden="true" className="dk-flip" />
          {t("desk.shipment.moveBack", { status: paid })}
        </button>
      </div>
      {say("desk.van.backNote")}
    </>
  );

  const moneyBack = owner && who.can("payment_refunds", "create") && (num(order["paid"]) ?? 0) > 0 && (
    <div className="dk-moves">
      <button type="button" className="dk-btn" onClick={() => openSheet({ kind: "refund", orderId: order.id, returnId: null })}>
        <Banknote size={16} aria-hidden="true" />
        {t("desk.order.refund")}
      </button>
    </div>
  );

  let body: ReactNode;
  if (!on) {
    body =
      chip === null ? (
        say("desk.van.off")
      ) : (
        <>
          {when !== "" && big(when)}
          {mark(<CloudOff size={16} />, "warn", "desk.van.gone", "desk.van.goneNote")}
        </>
      );
  } else if (chip === null) {
    body = say(s === "paid" ? "desk.van.notYet" : "desk.van.packed");
  } else {
    switch (chip) {
      case "toPlan":
        body = (
          <>
            {text(order["van_day"]) !== null && big(t("desk.van.for", { day: fmt.day(order["van_day"]) }))}
            {say("desk.van.packed")}
            {back}
          </>
        );
        break;
      case "planned":
        body = (
          <>
            {big(when)}
            {say("desk.van.noLabel")}
            {back}
          </>
        );
        break;
      case "onVan":
        body = (
          <>
            {big(when)}
            {say(s === "packed" ? "desk.van.turns" : "desk.van.said", { status: shipped })}
            {back}
          </>
        );
        break;
      case "onWay":
        body = (
          <>
            {big(when)}
            {say("desk.van.said", { status: shipped })}
          </>
        );
        break;
      case "checking":
        body = (
          <>
            {when !== "" && big(when)}
            {say("desk.van.checking")}
          </>
        );
        break;
      case "delivered":
        body = (
          <>
            <Ended order={order} />
            {when !== "" && say("desk.van.plannedFor", { when })}
            {howOf(order) === HOW.neighbour && say("desk.van.whichNeighbour")}
            {howOf(order) === HOW.left && say("desk.van.photo")}
            {(s === "paid" || s === "cancelled") && say("desk.van.deliveredAnyway")}
          </>
        );
        break;
      case "part":
        body = (
          <>
            <Ended order={order} />
            {say("desk.van.partNote")}
            <p className="dk-van-next">{t("desk.van.decide")}</p>
            {moneyBack}
            {!owner && say("desk.van.ownerMoney")}
          </>
        );
        break;
      case "failed":
        body = (
          <>
            <Ended order={order} />
            {again !== "" ? (
              <>
                <p className="dk-van-next">{t("desk.van.again", { day: again })}</p>
                {say("desk.van.nothing")}
              </>
            ) : (
              <>
                {say("desk.van.comesBack")}
                <p className="dk-van-next">{t("desk.van.decide")}</p>
                {moneyBack}
                {say("desk.van.sendAgain")}
                {!owner && say("desk.van.ownerMoney")}
              </>
            )}
          </>
        );
        break;
      default: {
        // The order was unpacked or cancelled. Until the round takes it off, the van may still hand it over.
        const known = ["withdrawn", "cancelled"].includes(text(order["delivery_state"]) ?? "");
        const time = fmt.time(order["delivered_at"]);
        body = (
          <>
            {big(time === "" || !known ? t("desk.van.chip.takenBack") : t("desk.van.takenBackAt", { time }))}
            {!known && mark(<Truck size={16} className="dk-flip" />, "warn", "desk.van.told", "desk.van.toldNote")}
            {s === "paid" && say("desk.van.packAgain")}
            {(s === "packed" || s === "shipped") && say("desk.van.officeTook")}
          </>
        );
      }
    }
  }
  return (
    <Card id="od-van" title={t("desk.van.title")} icon={<Truck size={18} className="dk-flip" />} aside={chip === null ? undefined : <VanChipOf chip={chip} />}>
      <div className="dk-van">
        {body}
        {on && owner && chip === "onWay" && mark(<Lock size={16} />, "info", "desk.van.locked", "desk.van.lockedNote")}
        {mayCorrectAddress(data, order, who, facts) && (
          <button type="button" className="dk-link dk-van-link" onClick={() => openSheet({ kind: "address", orderId: order.id })}>
            <MapPin size={14} aria-hidden="true" />
            {t("desk.van.address")}
          </button>
        )}
        {owner && still && <div className="dk-note">{t("desk.van.removed")}</div>}
        {owner && nameless && <div className="dk-note">{t("desk.van.nameless")}</div>}
      </div>
    </Card>
  );
}

/** How many of the van's orders the packing screen lists before "Show all". */
const ROWS = 3;

/** What is packed for the van: no label to print, no number to type. */
export function VanPacked({ rows, onBoard }: { rows: Row[]; onBoard: number }) {
  const t = useT();
  const fmt = useFmt();
  const [all, setAll] = useState(false);
  if (rows.length === 0 && onBoard === 0) return null;
  const shown = all ? rows : rows.slice(0, ROWS);
  return (
    <Card id="pk-van-h" title={t("desk.van.goes")} icon={<Truck size={18} className="dk-flip" />} aside={<Fig strong>{rows.length}</Fig>}>
      {shown.map((o) => {
        const chip = vanChip(o);
        const when = whenOf(fmt, o) || (text(o["van_day"]) === null ? "" : t("desk.van.for", { day: fmt.day(o["van_day"]) }));
        return (
          <div key={String(o.id)} className="dk-van-row">
            <a
              href="#main"
              className="dk-num-link"
              onClick={(e) => {
                e.preventDefault();
                go("order", { orderId: o.id });
              }}
            >
              <Fig strong>{text(o["number"])}</Fig>
            </a>
            <div className="dk-van-row-words">
              <div className="dk-strong">
                <bdi>{text(o["ship_name"]) ?? text(o["name"])}</bdi>
              </div>
              {when !== "" && <div className="dk-muted">{when}</div>}
            </div>
            {chip !== null && <VanChipOf chip={chip} />}
          </div>
        );
      })}
      {rows.length > ROWS && !all && (
        <div>
          <button type="button" className="dk-btn" onClick={() => setAll(true)}>
            {t("desk.van.showAll", { count: rows.length })}
          </button>
        </div>
      )}
      <p className="dk-van-say">{t("desk.van.byThemselves", { status: t("desk.status.shipped") })}</p>
      {onBoard > 0 && <p className="dk-van-say">{t("desk.van.onBoard", undefined, onBoard)}</p>}
    </Card>
  );
}
