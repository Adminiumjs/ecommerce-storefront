/**
 * How reviews go out, and the staff verbs beyond the reviews table: why each review waits, and Delete.
 *
 * The engine (Adminium 0.4.0-rc.5 and later) answers both under `/api/v1/reviews/<connection>/<reviews table>/`:
 * `holds?ids=…` (codes only, never words) and `<id>/delete` with a reason from the fixed list. The app hands its own
 * fetches (`get`, `post`), which answer the parsed JSON or throw an error carrying the HTTP `status`; an engine
 * before them answers 404, read as "nothing known" for the holds.
 */
import { RV_HOLD_CODES, RV_MODES, type RvHold, type RvHoldCode, type RvMode, type RvPromise, type RvReason, type RvTaken } from "./types.ts";

type Get = (path: string) => Promise<unknown>;
type Post = (path: string, body: unknown) => Promise<unknown>;

/** A mode the setting holds, or `check` for anything else (an empty column reads as the engine reads it). */
export const modeOf = (value: unknown): RvMode => ((RV_MODES as readonly unknown[]).includes(value) ? (value as RvMode) : "check");

/**
 * The promise the "How was it?" page makes, from the settings at the moment it is shown: only the team reads it while
 * the site shows no reviews; else every one is read first, or it goes up now.
 */
export const promiseOf = (siteOn: boolean, mode: unknown): RvPromise => (!siteOn ? "private" : modeOf(mode) === "check" ? "checked" : "now");

/** What the engine answered a review sent (`{ data: { state } }`): published, waiting, or null from an engine that says neither. */
export function takenOf(reply: unknown): RvTaken {
  const state = (reply as { data?: { state?: unknown } } | null)?.data?.state;
  return { state: state === "published" || state === "waiting" ? state : null };
}

/** The most reviews one holds read asks about (the engine's own cap). */
export const RV_HOLDS_MOST = 100;

const base = (connectionId: string, table: string) => `/api/v1/reviews/${encodeURIComponent(connectionId)}/${encodeURIComponent(table)}`;

const holdOf = (row: unknown): RvHold | null => {
  const r = row as { id?: unknown; reasons?: unknown; private?: unknown; mode?: unknown; held?: unknown } | null;
  if (r === null || typeof r !== "object" || r.id === undefined) return null;
  const reasons = Array.isArray(r.reasons) ? r.reasons.filter((code): code is RvHoldCode => (RV_HOLD_CODES as readonly unknown[]).includes(code)) : [];
  return { id: String(r.id), reasons, private: r.private === "site-off" || r.private === "not-allowed" ? r.private : null, mode: modeOf(r.mode), held: r.held === true };
}

/**
 * Why each of these reviews waits, by id: only those the engine keeps a note of (a review taken before it had the
 * filter has none). An engine without the route, or a reader it answers nothing, gives an empty map.
 */
export async function readHolds(get: Get, connectionId: string, table: string, ids: readonly string[]): Promise<Map<string, RvHold>> {
  const out = new Map<string, RvHold>();
  const all = [...new Set(ids.map(String))];
  for (let at = 0; at < all.length; at += RV_HOLDS_MOST) {
    const some = all.slice(at, at + RV_HOLDS_MOST);
    let reply: unknown;
    try {
      reply = await get(`${base(connectionId, table)}/holds?ids=${some.map(encodeURIComponent).join(",")}`);
    } catch (error) {
      const status = (error as { status?: unknown } | null)?.status;
      if (status === 404 || status === 403) return out;
      throw error;
    }
    const rows = (reply as { data?: unknown } | null)?.data;
    for (const row of Array.isArray(rows) ? rows : []) {
      const hold = holdOf(row);
      if (hold !== null) out.set(hold.id, hold);
    }
  }
  return out;
}

/** Deletes one review for good, with a reason from the fixed list. Only the Super Admin and the Admin may: the engine refuses anyone else. */
export async function deleteReview(post: Post, connectionId: string, table: string, id: string, reason: RvReason): Promise<void> {
  await post(`${base(connectionId, table)}/${encodeURIComponent(id)}/delete`, { reason });
}

/**
 * Whether a review may be published now, as far as its note says: never one taken private. (The engine refuses it
 * too; this keeps the button away.)
 */
export const keptPrivate = (hold: RvHold | undefined): boolean => hold !== undefined && hold.private !== null;
