/**
 * A customer's points, as Offers & gift cards keeps them for every app on the
 * server: what each side of this app reads of them, in the app's own shapes.
 *
 * Offers keeps the balance, the levels, the rewards and every entry; nothing
 * here works a balance out. The shop's pages read the rate where Offers shows
 * it (from 1.0.60), and from the row the owner's desk keeps of the rules
 * (`points_rules`) beside an older one. That row says too whether the shop's
 * orders count for points at all, so without it nothing is promised.
 */

/** A row as either side reads one. */
type Row = Readonly<Record<string, unknown>>;

/** The app's key, as Offers names the app a reward is for and an entry came from. */
export const POINTS_APP = "ecommerce-shop";

/** How the program counts, while it is on. */
export interface PointsRules {
  by: "money" | "order";
  each: number;
  /** An order below this brings nothing. */
  from: number;
  months: number;
  warnDays: number;
  terms: string | null;
}
export interface PointsLevel {
  id: string;
  name: string;
  from: number;
}
export interface PointsReward {
  id: string;
  name: string;
  points: number;
  worth: "amount" | "thing";
  value: number | null;
  minSpend: number;
  notAlone: boolean;
  days: number;
  /** Swapped here; false for one good only in another app of the business (the till). */
  here: boolean;
}
/** What the shop shows of the program to anyone. */
export interface PointsProgram {
  rules: PointsRules;
  levels: PointsLevel[];
  rewards: PointsReward[];
}
/** A reward the customer swapped points for and has not used. */
export interface HeldReward {
  id: string;
  name: string;
  points: number;
  minSpend: number;
  /** The first and the last day it is good, `YYYY-MM-DD`; null for none. */
  since: string | null;
  until: string | null;
  here: boolean;
}
export interface PointsMonth {
  id: string;
  endsOn: string | null;
  points: number;
}
export interface PointsEntry {
  id: string;
  at: string;
  kind: string;
  points: number;
  label: string | null;
  app: string | null;
  /** What the owner wrote for the customer; null for nothing, and from an older Offers. */
  said: string | null;
}
/** A signed-in customer's own points; `member` null for somebody who has not joined. */
export interface MyPoints {
  member: { balance: number; ever: number; level: string | null } | null;
  months: PointsMonth[];
  entries: PointsEntry[];
  held: HeldReward[];
  /**
   * What Offers keeps of who leaves now (from 1.0.62, known by what its entries say): a year while points are owed, 60
   * days once a reward was used, in case what was bought comes back. Null: nothing.
   */
  keeps: "year" | "days" | null;
}
/** What the desk sees of the customer of an order. */
export interface CustomerPoints {
  name: string | null;
  balance: number;
  level: string | null;
}
/** What a customer does with their points: each a yes of their own, pressed on the shop's pages. */
export type PointsAct = { kind: "join"; name: string | null; language: string } | { kind: "swap"; reward: string } | { kind: "undo"; voucher: string } | { kind: "leave" };

const num = (value: unknown, none = 0): number => (value === null || value === undefined || value === "" || !Number.isFinite(Number(value)) ? none : Number(value));
const text = (value: unknown): string | null => (value === null || value === undefined || value === "" ? null : String(value));
const yes = (value: unknown): boolean => value === true || value === 1 || value === "1" || value === "true";
const day = (value: unknown): string | null => text(value)?.slice(0, 10) ?? null;
const forHere = (app: unknown): boolean => text(app) === null || text(app) === POINTS_APP;

/** The rules, from the row the owner's desk keeps; null while points are off. */
export function rulesOf(row: Row | undefined): PointsRules | null {
  if (row === undefined || num(row["points_on"]) !== 1) return null;
  return { by: row["points_by"] === "order" ? "order" : "money", each: num(row["points_each"], 1), from: num(row["points_from"]), months: num(row["points_months"], 36), warnDays: num(row["points_warn_days"], 30), terms: text(row["points_terms"]) };
}

/** The rules as Offers shows them itself: a row while points are on or ending, no row while they are off. */
export const shownRules = (row: Row | undefined): PointsRules | null => (row === undefined || row["points_state"] !== "on" ? null : rulesOf({ ...row, points_on: 1 }));

/** What an order says of the rate its customer read, as it was read; what the row says it takes, and nothing beside an older Offers. */
export const promised = (row: Row): Record<string, unknown> => ({ rate_each: row["points_each"] ?? null, rate_by: row["points_by"] ?? null, rate_from: row["points_from"] ?? null });

/**
 * Whether this Offers keeps to the rate of an order's day and takes what of a refund is for goods: it does from the
 * release that writes a changed rate down in a table of its own. The table says so, not the version's number.
 */
export const ratesKept = (tables: Readonly<Record<string, string>> | undefined): boolean => tables?.["points_rate_changes"] !== undefined;

export const levelsOf = (rows: readonly Row[]): PointsLevel[] => rows.map((row) => ({ id: String(row["id"]), name: String(row["name"] ?? ""), from: num(row["from_points"]) })).sort((a, b) => a.from - b.from);

export const rewardsOf = (rows: readonly Row[]): PointsReward[] =>
  rows
    .map((row) => ({
      id: String(row["id"]),
      name: String(row["name"] ?? ""),
      points: num(row["points"]),
      worth: row["worth"] === "thing" ? ("thing" as const) : ("amount" as const),
      value: text(row["value"]) === null ? null : num(row["value"]),
      minSpend: num(row["min_spend"]),
      notAlone: yes(row["not_alone"]),
      days: num(row["valid_days"], 30),
      here: forHere(row["app"]),
    }))
    .sort((a, b) => a.points - b.points || a.name.localeCompare(b.name));

export function myPointsOf(rows: { members: readonly Row[]; lots: readonly Row[]; entries: readonly Row[]; vouchers: readonly Row[] }, program: Pick<PointsProgram, "levels" | "rewards">, today: string): MyPoints {
  const row = rows.members.find((one) => one["state"] !== "left");
  const member = row === undefined ? null : { balance: num(row["balance"]), ever: num(row["ever"]), level: program.levels.find((level) => level.id === String(row["level_id"] ?? ""))?.name ?? null };
  const spoken = rows.entries.some((entry) => "said" in entry);
  const used = rows.entries.filter((entry) => entry["kind"] === "swap").length - rows.entries.filter((entry) => entry["kind"] === "undo").length;
  const unused = rows.vouchers.filter((voucher) => num(voucher["points_spent"]) > 0 && num(voucher["uses_left"] ?? voucher["uses_total"], 1) > 0).length;
  return {
    member,
    keeps: !spoken || member === null ? null : member.balance < 0 ? "year" : used > unused ? "days" : null,
    months: rows.lots
      .filter((lot) => lot["state"] !== "ended" && num(lot["points_left"]) > 0)
      .map((lot) => ({ id: String(lot["id"]), endsOn: day(lot["ends_on"]), points: num(lot["points_left"]) }))
      .sort((a, b) => (a.endsOn ?? "9").localeCompare(b.endsOn ?? "9")),
    entries: rows.entries
      .filter((entry) => num(entry["points"]) !== 0)
      .map((entry) => ({ id: String(entry["id"]), at: String(entry["at"] ?? ""), kind: String(entry["kind"] ?? ""), points: num(entry["points"]), label: text(entry["source_label"]), app: text(entry["app"]), said: text(entry["said"]) }))
      .sort((a, b) => Date.parse(b.at) - Date.parse(a.at) || Number(b.id) - Number(a.id)),
    held: rows.vouchers
      // A voucher points paid for, with a use left: the figure of uses is empty until the first one is taken.
      .filter((voucher) => num(voucher["points_spent"]) > 0 && num(voucher["uses_left"] ?? voucher["uses_total"], 1) > 0 && (day(voucher["expires_on"]) ?? today) >= today)
      .map((voucher) => {
        const name = String(voucher["public_name"] ?? "");
        const points = num(voucher["points_spent"]);
        // A voucher does not say which app it is for: the reward it was swapped for does, while it is offered.
        const from = program.rewards.find((reward) => reward.name === name && reward.points === points);
        return { id: String(voucher["id"]), name, points, minSpend: num(voucher["min_spend"]), since: day(voucher["usable_from"]), until: day(voucher["expires_on"]), here: from?.here ?? true };
      })
      .sort((a, b) => (a.until ?? "9").localeCompare(b.until ?? "9") || Number(a.id) - Number(b.id)),
  };
}

/** What an order whose goods come to `net` brings once it is sent or picked up: Offers' own sum, for the line that says so. */
export function brings(rules: PointsRules, net: number): number {
  if (net <= 0 || net < rules.from) return 0;
  return Math.max(0, Math.floor((rules.by === "order" ? rules.each : net * rules.each) + 1e-9));
}

/** What a held reward is typed as in an order's codes: its number, never a code anyone could use. */
export const heldCode = (voucher: string): string => `held:${voucher}`;
/** Whether what is typed on an order is such a reward. */
export const isHeld = (typed: unknown): boolean => typeof typed === "string" && /^held:/i.test(typed);

/** An address as points are kept by it. */
export const pointsAddress = (email: unknown): string | null => {
  const clean = String(email ?? "").trim().toLowerCase();
  return clean === "" ? null : clean;
};

/**
 * The program's row as the shop's pages are to read it, from Offers' own settings; `null` stands for "no points here"
 * (Offers is not attached, is switched off, keeps none yet or has them off).
 */
export function carriedRules(settings: Row | null, rated = false): Record<string, unknown> {
  const on = settings !== null && settings["points_state"] === "on";
  const of = (column: string): unknown => (on ? (settings[column] ?? null) : null);
  return { points_on: on ? 1 : null, points_by: of("points_by"), points_each: of("points_each"), points_from: of("points_from"), points_months: of("points_months"), points_warn_days: of("points_warn_days"), points_terms: of("points_terms"), points_rated: settings !== null && rated ? 1 : null };
}

/** The columns that differ, whatever each engine spells a number as; null when the row says it already. */
export function toCarry(kept: Row | undefined, wanted: Record<string, unknown>): Record<string, unknown> | null {
  // `points_rated` came with 0.2.46: a shop not updated yet has no such column, and a row not made yet cannot say.
  const known = ([column]: [string, unknown]) => column !== "points_rated" || (kept !== undefined && column in kept);
  const plain = (value: unknown): string => (value === null || value === undefined || value === "" ? "" : Number.isFinite(Number(value)) ? String(Number(value)) : String(value));
  const moved = Object.entries(wanted).filter(known).filter(([column, value]) => plain(kept?.[column]) !== plain(value));
  return moved.length === 0 ? null : Object.fromEntries(moved);
}

/** The members to ask after one: the row a member was joined into, or nobody. */
export const nextOf = (row: Row): number | null => {
  const into = row["merged_into"];
  return into === null || into === undefined || String(into) === String(row["id"]) ? null : Number(into);
};
export const standsFor = (row: Row): boolean => row["state"] !== "left" && !yes(row["forgotten"]);
