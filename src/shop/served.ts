/**
 * Which Adminium the shop talks to, and with which keys.
 *
 * In order:
 *   1. a build that baked `VITE_ADMINIUM_API_BASE_URL` and
 *      `VITE_ADMINIUM_PUBLISHABLE_KEY` (a shop served on its own) uses them,
 *      with `VITE_ADMINIUM_LINK_KEY` for an order's own link where it has
 *      one;
 *   2. the shop Adminium serves (`/apps/ecommerce-shop/customer/`) asks for
 *      `surface-config.json` beside itself: the newest key bound to the app,
 *      the tables' real names and the other keys by purpose;
 *   3. neither: null, and the page says the shop is not connected.
 *
 * The config names the customer surface the page is on (`surface`, Adminium
 * 0.3.83). A surface whose key was revoked, or a host whose surface is gone,
 * answers `503 SURFACE_CLOSED`: the shop is closed there, and says so.
 *
 * The config says where the owner's live Landing pages are read (`pages`,
 * Adminium 0.3.83; only on a surface open to everyone from 0.3.91), while a
 * Landing pages add-on is attached and on: two paths on the shop's own host,
 * taken as nothing else.
 *
 * A preview or throwaway server may name one of the shop's built-in looks
 * (`look`, plan 86 K2): the shop wears it for that page load, stores nothing,
 * and ignores an id it does not know.
 */
import { setServedWords } from "../i18n/served.ts";
import type { ShopServed } from "./door.ts";
import { servedLegalOf } from "./legal-texts.ts";
import { isSkinId } from "./looks/ids.ts";
import { pagesOf } from "./pages-read.ts";
import type { ShopSurface } from "./port.ts";

/**
 * Where to ask for the config document: the app's own mount, a database's
 * mount (its name before the side), or `/` on a domain of the shop's own.
 */
export function configBase(bakedBase: string, pathname: string): string {
  const baked = bakedBase.endsWith("/") ? bakedBase : `${bakedBase}/`;
  const b = baked.split("/").filter((p) => p !== "");
  if (b.length !== 3 || b[0] !== "apps") return baked;
  const [, appKey, side] = b;
  const parts = pathname.split("/").filter((p) => p !== "");
  const [root, app, slug, foundSide] = parts;
  if (root === "apps" && app === appKey && slug === side) return baked;
  if (parts.length >= 4 && root === "apps" && app === appKey && foundSide === side && slug !== undefined && slug !== "staff" && slug !== "customer") {
    return `/apps/${appKey}/${slug}/${side}/`;
  }
  if (root !== "apps") return "/";
  return baked;
}

/** A map of strings to strings, or null: anything else is ignored. */
function strings(value: unknown): Record<string, string> | null {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) if (typeof v === "string" && v !== "") out[k] = v;
  return Object.keys(out).length === 0 ? null : out;
}

/** A surface id as Adminium writes one (`main`, `members`). */
const SURFACE_ID = /^[a-z][a-z0-9-]{0,31}$/;
const AUDIENCES: readonly ShopSurface["audience"][] = ["open", "signed-in", "group"];

/**
 * The config's `surface` entry, checked, or null for none or one the shop cannot read (it is then drawn as it
 * always was: the one shop, open to all). Its name and primary domain are the owner's, so only text is taken.
 */
export function surfaceOf(value: unknown): ShopSurface | null {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  const { id, name, audience, open, primary } = value as Record<string, unknown>;
  if (typeof id !== "string" || !SURFACE_ID.test(id) || typeof open !== "boolean") return null;
  if (typeof audience !== "string" || !(AUDIENCES as readonly string[]).includes(audience)) return null;
  const words = (v: unknown) => (typeof v === "string" && v.trim() !== "" ? v.trim() : null);
  return { id, name: words(name), audience: audience as ShopSurface["audience"], open, primary: words(primary) };
}

export interface ResolveOptions {
  baked?: { baseUrl?: string; publishableKey?: string; linkKey?: string };
  hosted?: boolean;
  base?: string;
  pathname?: string;
  origin?: string;
  fetchImpl?: typeof fetch;
}

/** The shop as Adminium serves it, or null where it is not connected. A closed surface is not connected either. */
export async function resolveShop(opts: ResolveOptions = {}): Promise<ShopServed | null> {
  const read = await readShop(opts);
  return read === "closed" ? null : read;
}

/** Is this the config's answer for a surface Adminium closed (`503 SURFACE_CLOSED`)? */
async function closedAnswer(res: Response): Promise<boolean> {
  if (res.status !== 503) return false;
  try {
    const body = (await res.json()) as { error?: { code?: unknown } } | null;
    return body?.error?.code === "SURFACE_CLOSED";
  } catch {
    return false;
  }
}

/**
 * The shop as Adminium serves it; `"closed"` where Adminium says this surface is closed (its key was revoked, or
 * the host's surface is gone); null where it is not connected at all.
 */
export async function readShop(opts: ResolveOptions = {}): Promise<ShopServed | "closed" | null> {
  // Dot access: `define` folds `import.meta.env.VITE_X` by its text; a bracket read is left a lookup.
  const baked = opts.baked ?? {
    baseUrl: import.meta.env.VITE_ADMINIUM_API_BASE_URL,
    publishableKey: import.meta.env.VITE_ADMINIUM_PUBLISHABLE_KEY,
    linkKey: import.meta.env.VITE_ADMINIUM_LINK_KEY,
  };
  if (baked.baseUrl && baked.publishableKey) {
    const publicKeys: Record<string, string> = {};
    if (baked.linkKey) publicKeys["link"] = baked.linkKey;
    return { baseUrl: baked.baseUrl, publishableKey: baked.publishableKey, publicKeys };
  }
  if (opts.hosted === false) return null;
  const base = opts.base ?? configBase(import.meta.env.BASE_URL, opts.pathname ?? window.location.pathname);
  try {
    // `?pages=2`: the shop reads its Landing pages in the site format (kit 1.3), so a server with sites names them.
    const res = await (opts.fetchImpl ?? fetch)(`${base}surface-config.json?pages=2`, { cache: "no-store" });
    if (!res.ok) return (await closedAnswer(res)) ? "closed" : null;
    const doc = (await res.json()) as Record<string, unknown> | null;
    if (doc === null || typeof doc !== "object") return null;
    // Where the words people changed are read, and the server's own languages (Adminium 0.3.99).
    setServedWords(doc, "customer");
    const key = doc["publishableKey"];
    if (typeof key !== "string" || key === "") return null;
    const served = doc["baseUrl"];
    const tables = strings(doc["tables"]);
    const publicKeys = strings(doc["publicKeys"]);
    const settings = doc["settings"];
    const addOns = doc["addOns"];
    // Someone who manages payments, rehearsing the checkout here: their writes carry their own token.
    const rehearsal = doc["rehearsal"] as { csrfToken?: unknown } | null | undefined;
    const rehearsalToken = typeof rehearsal?.csrfToken === "string" && rehearsal.csrfToken !== "" ? rehearsal.csrfToken : undefined;
    const surface = surfaceOf(doc["surface"]);
    // What this install takes of the legal texts (Adminium 0.3.86): absent for an install not updated yet.
    const legal = servedLegalOf(doc["legal"]);
    // Where the owner's live Landing pages are read: two paths on this host, or none.
    const pages = pagesOf(doc["pages"]);
    // A preview or throwaway server's built-in look (plan 86 K2): one of the shop's own ids, or nothing.
    const look = isSkinId(doc["look"]) ? doc["look"] : null;
    return {
      baseUrl: typeof served === "string" && served !== "" ? served : (opts.origin ?? window.location.origin),
      publishableKey: key,
      ...(tables === null ? {} : { tables }),
      ...(publicKeys === null ? {} : { publicKeys }),
      ...(settings !== null && typeof settings === "object" && !Array.isArray(settings) ? { settings: settings as Record<string, unknown> } : {}),
      ...(rehearsalToken === undefined ? {} : { rehearsalToken }),
      ...(addOns !== null && typeof addOns === "object" && !Array.isArray(addOns) ? { addOns: addOns as Record<string, { present?: boolean }> } : {}),
      // This install's own skin package: the skin kit reads and checks it (plan 83 OS-C3).
      ...(doc["skin"] === undefined || doc["skin"] === null ? {} : { skin: doc["skin"] }),
      ...(look === null ? {} : { look }),
      ...(surface === null ? {} : { surface }),
      ...(legal === null ? {} : { legal }),
      ...(pages === null ? {} : { pages }),
    };
  } catch {
    // No answer, or the page's own HTML answered for the document: not configured.
    return null;
  }
}
