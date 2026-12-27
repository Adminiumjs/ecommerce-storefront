/**
 * A customer's points on the shop's pages: the shop's program (read once
 * somebody is signed in, where Offers & gift cards keeps one), their own
 * balance, months, rewards and entries, and what they press — join, swap,
 * undo, leave.
 *
 * A press counts once: its key goes with it, and what came of it is read from
 * the points themselves, never from the answer. So a lost answer, or one sent
 * twice, never tells a customer it failed when it did not.
 */
import { newClientKey } from "@adminiumjs/public-client";
import { create } from "zustand";

import { brings, type HeldReward, type MyPoints, type PointsAct, type PointsProgram, type PointsReward } from "../points.ts";
import { isShopError } from "./port.ts";
import { forgetReward, today, useReward, useShop } from "./store.ts";

/** What is asked before it is done: a swap (`use`: straight onto the order at checkout), an undo, leaving. */
export type PointsAsk = { kind: "swap"; reward: PointsReward; use: boolean } | { kind: "undo"; held: HeldReward } | { kind: "leave" };
export type PointsDone = "joined" | "swapped" | "undone" | "left";

interface PointsState {
  program: PointsProgram | null;
  /** The signed-in customer's own; null until read, and for nobody signed in. */
  mine: MyPoints | null;
  ask: PointsAsk | null;
  /** What is open beside the card: every point, or the program's terms. */
  open: "entries" | "terms" | null;
  busy: boolean;
  failed: boolean;
  done: PointsDone | null;
}

const NOTHING: PointsState = { program: null, mine: null, ask: null, open: null, busy: false, failed: false, done: null };
export const usePoints = create<PointsState>(() => ({ ...NOTHING }));

const get = usePoints.getState;
const set = usePoints.setState;
const door = () => useShop.getState().port?.points?.() ?? null;

/** For tests: nothing read yet. */
export function resetPoints(): void {
  set({ ...NOTHING });
}

/** The program and the signed-in customer's points: read as they sign in and as their account opens. Never throws. */
export async function readPoints(): Promise<void> {
  const d = door();
  if (d === null || useShop.getState().customer === null) return;
  const program = await d.program().catch(() => null);
  set({ program });
  await readMyPoints();
}

/** The signed-in customer's points, again. True when they were read. */
export async function readMyPoints(): Promise<boolean> {
  const d = door();
  const { program } = get();
  const who = useShop.getState().customer?.email ?? null;
  if (d === null || program === null || who === null) {
    set({ mine: null });
    forgetReward();
    return false;
  }
  try {
    const mine = await d.mine(program, today() ?? new Date().toISOString().slice(0, 10));
    // Signed out, or somebody else signed in, while it was read: not theirs to see.
    if ((useShop.getState().customer?.email ?? null) !== who) return false;
    set({ mine });
    forgetReward(mine.held.map((one) => one.id));
    return true;
  } catch {
    // Not read: what was shown stays.
    return false;
  }
}

/** Nobody is signed in any more: their points leave the page with them, and a reward leaves the order. */
export function forgetPoints(): void {
  set({ mine: null, ask: null, open: null, busy: false, failed: false, done: null });
  forgetReward();
}

export function askPoints(ask: PointsAsk | null): void {
  if (!get().busy) set({ ask, failed: false });
}
export function openPoints(open: PointsState["open"]): void {
  set({ open });
}

const DONE: Record<PointsAct["kind"], PointsDone> = { join: "joined", swap: "swapped", undo: "undone", leave: "left" };

/** Whether what was pressed is so now, as the points say it. */
function came(act: PointsAct, before: MyPoints | null, now: MyPoints | null): boolean {
  if (act.kind === "join") return now?.member != null;
  if (act.kind === "leave") return now !== null && now.member === null;
  const had = new Set((before?.held ?? []).map((one) => one.id));
  if (act.kind === "swap") return (now?.held ?? []).some((one) => !had.has(one.id));
  return now !== null && !now.held.some((one) => one.id === act.voucher);
}

/** Does what the customer pressed, once, and reads what came of it. True when it did. */
export async function doPoints(act: PointsAct): Promise<boolean> {
  const d = door();
  if (d === null || get().busy) return false;
  set({ busy: true, failed: false, done: null });
  const before = get().mine;
  const key = newClientKey();
  try {
    await d.act(act, key);
  } catch (error) {
    // No answer: the same press again, by its key, counts once whatever came of the first.
    if (!isShopError(error) || error.refused.status === 0 || error.refused.status >= 500) await d.act(act, key).catch(() => undefined);
  }
  const read = await readMyPoints();
  const did = read && came(act, before, get().mine);
  set({ busy: false, failed: !did, ...(did ? { done: DONE[act.kind], ask: null } : {}) });
  return did;
}

/** The answer to what was asked: a swap at checkout goes straight onto the order. */
export async function answerAsk(): Promise<boolean> {
  const { ask, mine } = get();
  if (ask === null) return false;
  const had = new Set((mine?.held ?? []).map((one) => one.id));
  const did = await doPoints(ask.kind === "swap" ? { kind: "swap", reward: ask.reward.id } : ask.kind === "undo" ? { kind: "undo", voucher: ask.held.id } : { kind: "leave" });
  if (!did || ask.kind !== "swap" || !ask.use) return did;
  const made = get().mine?.held.find((one) => !had.has(one.id));
  // Its own line there says it, the balance and all.
  set({ done: null });
  if (made !== undefined) useReward(made);
  return did;
}

/** What a customer can get with what they have now, and what comes next: the figures the page shows, all from the balance. */
export function standing(mine: MyPoints, program: PointsProgram): { points: number; open: number; best: PointsReward | null; next: PointsReward | null } {
  const balance = mine.member?.balance ?? 0;
  const here = program.rewards.filter((one) => one.here);
  const reach = here.filter((one) => one.points <= balance);
  return {
    // Below nothing (a refund took back more than was left) the customer reads nothing, and how much is still open.
    points: Math.max(0, balance),
    open: Math.max(0, -balance),
    best: reach.at(-1) ?? null,
    next: here.find((one) => one.points > balance) ?? null,
  };
}

/** The reward to offer at checkout for points not swapped yet: money off, the most the balance and the order allow. */
export function offerFor(mine: MyPoints, program: PointsProgram, net: number): PointsReward | null {
  const balance = mine.member?.balance ?? 0;
  return program.rewards.filter((one) => one.here && one.worth === "amount" && one.points <= balance && one.minSpend <= net).at(-1) ?? null;
}

/** What this order brings, or 0: for a signed-in member alone, whose order always goes on their own address. */
export function orderBrings(mine: MyPoints | null, program: PointsProgram | null, net: number): number {
  return program === null || mine?.member == null ? 0 : brings(program.rules, net);
}
