/**
 * The demo's stand-in for the points Offers & gift cards keeps: a small
 * program (a point for each dollar, three rewards, two levels), Priya and Marcus
 * as members of it with points from before, and every order shipped or handed
 * over in the demo bringing its own. The rules are the add-on's: a swap takes
 * the oldest points first, a reward undone gives them back, a refund takes
 * back its part of what the order brought, and whoever leaves starts from
 * nothing, but for points still owed. DEMO BUILD ONLY.
 */
import { brings, POINTS_APP, rewardsOf, type CustomerPoints, type MyPoints, type PointsAct, type PointsEntry, type PointsProgram } from "../points.ts";
import { DemoRefusal } from "./world.ts";
import type { Row } from "./sample.ts";

export const DEMO_MEMBER = "priya.r@example.com";

const addDays = (day: string, days: number): string => new Date(Date.parse(`${day}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
const lower = (email: unknown): string => String(email ?? "").trim().toLowerCase();

const DEMO_TERMS = `You collect a point for each dollar your goods come to before shipping and tax, once your order has shipped. Points can be swapped for the rewards shown on your account page.

Points end 36 months after the month you earned them. We e-mail you 30 days before. A refund takes its points back.

We keep your name and your e-mail for this and nothing else. You can leave at any time on your account page: your details are deleted from the program and your points end.`;

interface DemoMember {
  joined: number;
  ever: number;
  months: { id: number; endsOn: string; points: number }[];
  entries: PointsEntry[];
  held: { id: number; name: string; points: number; value: number; until: string; from: { month: number; points: number }[]; orderId: number | null }[];
}

const levels = [
  { id: "1", name: "Regular", from: 0 },
  { id: "2", name: "Gold", from: 500 },
];
const rewards = rewardsOf([
  { id: 1, name: "$5.00 off", points: 250, worth: "amount", value: "5.00", min_spend: "0", not_alone: false, valid_days: 30, app: null },
  { id: 2, name: "$12.00 off", points: 500, worth: "amount", value: "12.00", min_spend: "0", not_alone: false, valid_days: 30, app: null },
  { id: 3, name: "Northline mug at the counter", points: 180, worth: "thing", value: null, min_spend: "0", not_alone: false, valid_days: 30, app: "pos", said: null },
] as unknown as Row[]);

const refused = () => new DemoRefusal(409, "PUBLIC_CARD_REFUSED", "That card or code was not accepted.", { reason: "not-valid" });
const SENT = new Set(["shipped", "handed"]);

export class DemoPoints {
  readonly program: PointsProgram = { rules: { by: "money", each: 1, from: 0, months: 36, warnDays: 30, terms: DEMO_TERMS }, levels, rewards };
  private readonly members = new Map<string, DemoMember>();
  /** Who left owing points: they start again with what they owed. */
  private readonly owing = new Map<string, DemoMember>();
  /** The orders that brought points already: each once, and what a refund took back of them. */
  private readonly counted = new Map<number, { email: string; month: number; points: number; back: number }>();
  private next = 100;
  private readonly now: () => number;
  private readonly today: () => string;
  private readonly orders: () => Row[];

  constructor(now: () => number, today: () => string, orders: () => Row[]) {
    this.now = now;
    this.today = today;
    this.orders = orders;
    for (const order of orders()) if (SENT.has(String(order["status"]))) this.counted.set(order.id, { email: "", month: 0, points: 0, back: 0 });
    const ago = (days: number) => new Date(now() - days * 86_400_000).toISOString();
    this.members.set(DEMO_MEMBER, {
      joined: now() - 200 * 86_400_000,
      ever: 286,
      months: [
        { id: 1, endsOn: "2029-01-31", points: 120 },
        { id: 2, endsOn: "2029-05-31", points: 166 },
      ],
      entries: [
        { id: "3", at: ago(64), kind: "earn", points: 41, label: "NL-0941", app: POINTS_APP, said: null },
        { id: "2", at: ago(71), kind: "earn", points: 125, label: "NL-0928", app: POINTS_APP, said: null },
        { id: "1", at: ago(190), kind: "earn", points: 120, label: null, app: "pos", said: null },
      ],
      held: [],
    });
    // Whose order the desk is packing: its page says what they have.
    this.members.set("marcus.h@example.com", { joined: now() - 90 * 86_400_000, ever: 142, months: [{ id: 3, endsOn: "2029-06-30", points: 142 }], entries: [{ id: "4", at: ago(30), kind: "earn", points: 142, label: null, app: "pos", said: null }], held: [] });
  }

  private id(): number {
    this.next += 1;
    return this.next;
  }
  private endOf(): string {
    const [year, month] = this.today().split("-").map(Number) as [number, number];
    return addDays(`${String(year + 3)}-${String((month % 12) + 1).padStart(2, "0")}-01`, month === 12 ? 365 - 1 : -1);
  }
  private balance(member: DemoMember): number {
    return member.months.reduce((sum, month) => sum + month.points, 0);
  }

  /** What the orders have done since anybody looked: sent or handed over, or money given back on them. */
  private settle(): void {
    for (const order of this.orders()) {
      if (!SENT.has(String(order["status"]))) continue;
      const at = new Date(this.now()).toISOString();
      const label = String(order["number"]);
      let had = this.counted.get(order.id);
      if (had === undefined) {
        const email = lower(order["email"]);
        const member = this.members.get(email);
        const points = member === undefined ? 0 : brings(this.program.rules, Number(order["net"] ?? 0));
        had = { email, month: this.id(), points, back: 0 };
        this.counted.set(order.id, had);
        if (member !== undefined && points > 0) {
          member.months.push({ id: had.month, endsOn: this.endOf(), points });
          member.ever += points;
          member.entries.unshift({ id: String(this.id()), at, kind: "earn", points, label, app: POINTS_APP, said: null });
        }
      }
      // What was given back counts first against the goods: the delivery brought no points, and takes none.
      const goods = Number(order["total"] ?? 0) + Number(order["gift_used"] ?? 0) - Number(order["shipping"] ?? 0);
      const back = goods <= 0 ? 0 : Math.min(had.points, Math.round((had.points * Number(order["refunded"] ?? 0)) / goods));
      const member = this.members.get(had.email);
      if (back <= had.back) continue;
      const more = back - had.back;
      had.back = back;
      const month = member?.months.find((one) => one.id === had.month);
      if (member === undefined || month === undefined) continue;
      month.points -= more;
      member.ever -= more;
      member.entries.unshift({ id: String(this.id()), at, kind: "return", points: -more, label, app: POINTS_APP, said: null });
    }
  }

  mine(email: string): MyPoints {
    this.settle();
    const member = this.members.get(lower(email));
    if (member === undefined) return { member: null, months: [], entries: [], held: [], keeps: null };
    const cancelled = new Set(this.orders().filter((order) => order["status"] === "cancelled").map((order) => order.id));
    return {
      member: { balance: this.balance(member), ever: member.ever, level: [...levels].reverse().find((level) => member.ever >= level.from)?.name ?? null },
      months: member.months.filter((month) => month.points > 0).map((month) => ({ id: String(month.id), endsOn: month.endsOn, points: month.points })),
      entries: [...member.entries],
      held: member.held.filter((one) => one.orderId === null || cancelled.has(one.orderId)).map((one) => ({ id: String(one.id), name: one.name, points: one.points, minSpend: 0, since: null, until: one.until, here: true })),
      // As Offers keeps them: a year while points are owed, 60 days once a reward was used.
      keeps: this.balance(member) < 0 ? "year" : member.held.some((one) => one.orderId !== null) ? "days" : null,
    };
  }

  customer(email: string): CustomerPoints | null {
    const { member } = this.mine(email);
    return member === null ? null : { name: null, balance: member.balance, level: member.level };
  }

  act(email: string, act: PointsAct): void {
    this.settle();
    const address = lower(email);
    const member = this.members.get(address);
    const at = new Date(this.now()).toISOString();
    if (act.kind === "join") {
      if (member === undefined) this.members.set(address, this.owing.get(address) ?? { joined: this.now(), ever: 0, months: [], entries: [], held: [] });
      this.owing.delete(address);
      return;
    }
    if (member === undefined) throw refused();
    if (act.kind === "leave") {
      this.members.delete(address);
      if (this.balance(member) < 0) this.owing.set(address, { ...member, held: [] });
      return;
    }
    if (act.kind === "swap") {
      const reward = rewards.find((one) => one.id === act.reward);
      if (reward === undefined || this.balance(member) < reward.points) throw refused();
      let left = reward.points;
      const from: { month: number; points: number }[] = [];
      for (const month of member.months) {
        const take = Math.min(left, month.points);
        if (take === 0) continue;
        month.points -= take;
        left -= take;
        from.push({ month: month.id, points: take });
      }
      member.held.push({ id: this.id(), name: reward.name, points: reward.points, value: reward.value ?? 0, until: addDays(this.today(), reward.days), from, orderId: null });
      member.entries.unshift({ id: String(this.id()), at, kind: "swap", points: -reward.points, label: reward.name, app: POINTS_APP, said: null });
      return;
    }
    const held = member.held.find((one) => String(one.id) === act.voucher && one.orderId === null);
    if (held === undefined) throw refused();
    member.held = member.held.filter((one) => one !== held);
    for (const part of held.from) {
      const month = member.months.find((one) => one.id === part.month);
      if (month !== undefined) month.points += part.points;
    }
    member.entries.unshift({ id: String(this.id()), at, kind: "undo", points: held.points, label: held.name, app: POINTS_APP, said: null });
  }

  /** The reward typed on an order as `held:<id>`, for its own customer alone. */
  reward(email: string | null, typed: string): { name: string; amount: number } | null {
    if (email === null) return null;
    const id = /^held:(\d+)$/.exec(typed)?.[1];
    const open = this.mine(email).held.some((one) => one.id === id);
    const held = this.members.get(lower(email))?.held.find((one) => String(one.id) === id);
    return held === undefined || !open ? null : { name: held.name, amount: held.value };
  }
  use(email: string, typed: string, orderId: number): void {
    const held = this.members.get(lower(email))?.held.find((one) => `held:${String(one.id)}` === typed);
    if (held !== undefined) held.orderId = orderId;
  }

  /** The customer deleted their details: Offers forgets them with the shop. */
  forget(email: string): void {
    this.members.delete(lower(email));
    this.owing.delete(lower(email));
  }
}
