/** One line on the order's own page: where the shop's own van is with it. The delivery's own page is in the mail Deliveries sent. */
import { CalendarDays, Check, Navigation, Truck, Undo2, X } from "lucide-react";
import type { ReactNode } from "react";

import { useI18n } from "../../i18n/index.tsx";
import { HOW, howOf, vanState } from "../../van.ts";
import { dayShort, shopDay, shopTime } from "../format.ts";
import type { Row } from "../port.ts";
import { today, useShop } from "../store.ts";
import { Mono, rich } from "../words.tsx";

export function VanLine({ order }: { order: Row }) {
  const { t, locale } = useI18n();
  const zone = useShop((s) => s.config.timezone);
  const state = vanState(order);
  if (state === null) return null;
  const day = (value: unknown) => dayShort(shopDay(value, zone), locale);
  const time = (value: unknown) => shopTime(value, zone, locale);
  const from = time(order["window_from"]);
  const to = time(order["window_to"]);
  const window = from === "" || to === "" ? "" : `${from}–${to}`;
  const planned = shopDay(order["delivery_day"], zone);
  const when = [day(order["delivery_day"]), window].filter(Boolean).join(", ");
  const plannedFor =
    planned === null ? null : planned === today() ? (window === "" ? t("van.today") : rich(t, "van.todayAt", { window: <Mono>{window}</Mono> })) : rich(t, "van.plannedFor", { when: <Mono>{when}</Mono> });
  const at = <Mono>{time(order["delivered_at"])}</Mono>;
  const how = howOf(order);
  const again = shopDay(order["again_on"], zone);

  let icon: ReactNode;
  let head: ReactNode;
  let sub: ReactNode;
  switch (state) {
    case "waits":
      icon = <CalendarDays size={20} />;
      head = t("van.waits");
      sub = order["van_day"] == null ? t("van.waits.sub") : rich(t, "van.waits.likely", { day: <Mono>{day(order["van_day"])}</Mono> });
      break;
    case "planned":
      icon = <CalendarDays size={20} />;
      head = t("van.planned");
      sub = <Mono>{when}</Mono>;
      break;
    case "van":
      icon = <Truck size={20} className="nl-flip" />;
      head = t("van.onVan");
      sub = plannedFor;
      break;
    case "way":
      icon = <Navigation size={20} />;
      head = t("van.onWay");
      sub = plannedFor;
      break;
    case "delivered":
      icon = <Check size={20} />;
      head = rich(t, "van.delivered", { time: at });
      sub = how === HOW.part ? t("van.part") : how === HOW.neighbour ? t("van.neighbour") : how === HOW.left ? t("van.left") : how === HOW.counter ? t("van.counter") : t("van.door");
      break;
    case "failed":
      icon = <X size={20} />;
      head = how === HOW.nobody ? rich(t, "van.missed", { time: at }) : t("van.failed");
      sub = again === null ? t("van.failed.sub") : rich(t, "van.again", { day: <Mono>{dayShort(again, locale)}</Mono> });
      break;
    default:
      icon = <Undo2 size={20} className="nl-flip" />;
      head = t("van.stopped");
      sub = t("van.stopped.sub");
  }
  return (
    <section aria-label={t("van.label")} className="nl-after-track nl-after-van">
      <span className="nl-accent nl-after-van-icon" aria-hidden="true">
        {icon}
      </span>
      <div className="nl-min0">
        <div className="nl-after-track-label">{t("van.label")}</div>
        <div className="nl-after-van-head">{head}</div>
        {sub !== null && <div className="nl-after-van-sub">{sub}</div>}
        {["planned", "van", "way"].includes(state) && order["email"] != null && order["email"] !== "" && <p className="nl-after-van-mail">{t("van.inMail")}</p>}
      </div>
    </section>
  );
}
