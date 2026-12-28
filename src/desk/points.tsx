/**
 * Points at the desk: the program's rules carried from Offers & gift cards to
 * the shop's own row by the owner's desk, where its orders and pages read them, and a customer's points
 * beside their order.
 *
 * The rules are carried while a desk is open: as it opens, when somebody comes
 * back to it (from switching points on in Offers, say), and every ten minutes.
 * Never in the way: what could not be done is tried again at the next look.
 */
import { AlertTriangle, Award } from "lucide-react";
import { useEffect, useState } from "react";

import { useI18n } from "../i18n/index.tsx";
import type { CustomerPoints } from "../points.ts";
import type { DeskDoor } from "./door.ts";
import { useEnv } from "./env.tsx";
import { useFmt } from "./format.ts";

const EVERY_MS = 10 * 60_000;
const BACK_MS = 30_000;

/** Carries the rules now and from now on; answers how to stop. */
export function keepPoints(door: DeskDoor): () => void {
  if (door.carryPoints === undefined) return () => undefined;
  let last = 0;
  const carry = (least: number) => {
    if (Date.now() - last < least) return;
    last = Date.now();
    void door.carryPoints!().catch(() => undefined);
  };
  const back = () => {
    if (document.visibilityState === "visible") carry(BACK_MS);
  };
  carry(0);
  const timer = setInterval(() => carry(EVERY_MS - 1000), EVERY_MS);
  window.addEventListener("focus", back);
  document.addEventListener("visibilitychange", back);
  return () => {
    clearInterval(timer);
    window.removeEventListener("focus", back);
    document.removeEventListener("visibilitychange", back);
  };
}

/** Points are on in Offers & gift cards and the shop's orders bring none yet: only the owner's desk carries the rules over. */
export function PointsWait() {
  const { door } = useEnv();
  const { t } = useI18n();
  const [waits, setWaits] = useState(false);
  useEffect(() => {
    let live = true;
    door.pointsWait?.().then((so) => live && setWaits(so), () => undefined);
    return () => {
      live = false;
    };
  }, [door]);
  if (!waits) return null;
  return (
    <div className="dk-banner dk-banner--warn" role="note">
      <AlertTriangle size={16} aria-hidden="true" />
      <span>{t("desk.banner.pointsWait")}</span>
    </div>
  );
}

/** The customer's points under their address, where they collect them: read as the order opens, and again as it moves on. */
export function CustomerPointsLine({ email, status }: { email: string; status: string }) {
  const { door } = useEnv();
  const { t } = useI18n();
  const fmt = useFmt();
  const [points, setPoints] = useState<CustomerPoints | null>(null);
  useEffect(() => {
    let live = true;
    door.customerPoints?.(email).then((found) => live && setPoints(found), () => undefined);
    return () => {
      live = false;
    };
  }, [door, email, status]);
  if (points === null) return null;
  return (
    <span className="dk-muted dk-points">
      <Award size={14} aria-hidden="true" />
      <span>
        {t("desk.order.points", { count: fmt.number(points.balance) }, points.balance)}
        {points.level !== null && (
          <>
            {" "}
            · <bdi>{points.level}</bdi>
          </>
        )}
      </span>
    </span>
  );
}
