/**
 * THE SHOP'S LEGAL TEXTS, AS ADMINIUM KEEPS THEM (0.3.86, Studio › Legal texts).
 *
 * Adminium keeps the legal notice, the privacy notice, the terms and the
 * withdrawal information for each install, numbered as versions, with the
 * business named on them. The shop reads the newest published version from the
 * public API (`GET /api/v1/public/legal`, open on every customer surface) and
 * shows it; while nothing is published there (Adminium's first copy failed, or
 * an owner who never wrote any), it shows its own settings texts, as before.
 *
 * WHAT AN ORDER SENDS. One customer build serves every install of the app on a
 * server, and an install not yet updated takes no version: its rules refuse a
 * column they don't know. So the shop never decides from its own version
 * whether to send one. It sends the version it SHOWED only where the install's
 * own config says that install takes one (`legal.legalVersion`: by table in
 * `surface-config.json`, by the door's ref in `/public/config`), and only while
 * a version was shown. Otherwise it sends nothing, and the order is taken as it
 * always was.
 *
 * The texts are a small Markdown (legal-kit's `parse`), drawn as text, never as
 * HTML; the settings texts read the same way (a plain text is its paragraphs).
 */
import type { ShopBase, ShopLegal, ShopSettings } from "./port.ts";

/** What `GET /api/v1/public/legal` answers, as the shop reads it. */
export interface LegalAnswer {
  version: number | null;
  texts: Partial<Record<LegalKind, string>>;
  identity: ShopLegal["identity"];
}

export const LEGAL_KINDS = ["legal_notice", "privacy", "terms", "withdrawal_info"] as const;
export type LegalKind = (typeof LEGAL_KINDS)[number];

/** Where each kind is shown from on the shop: the settings field it replaces. */
const FIELD: Record<LegalKind, keyof Pick<ShopSettings, "legalNotice" | "privacy" | "terms" | "withdrawalInfo">> = {
  legal_notice: "legalNotice",
  privacy: "privacy",
  terms: "terms",
  withdrawal_info: "withdrawalInfo",
};

/** What the install's config says of its legal texts (Adminium 0.3.86), or null: an install that takes none. */
export interface ServedLegal {
  /** The install the texts are this install's own. */
  scope: string;
  /** Where a create sends the version it showed: by table ref (`surface-config.json`) or by the key's ref (`/public/config`). */
  legalVersion: Record<string, string>;
}

const words = (value: unknown): string | null => (typeof value === "string" && value.trim() !== "" ? value : null);
const record = (value: unknown): Record<string, unknown> | null => (value !== null && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null);
/** A column name as Adminium writes one. */
const COLUMN = /^[a-z][a-z0-9_]{0,62}$/;

/** The config's `legal` entry, checked: null unless it names where a create sends the version (`legalVersion`). */
export function servedLegalOf(value: unknown): ServedLegal | null {
  const entry = record(value);
  const scope = words(entry?.["scope"]);
  const where = record(entry?.["legalVersion"]);
  if (scope === null || where === null) return null;
  const legalVersion: Record<string, string> = {};
  for (const [ref, column] of Object.entries(where)) if (typeof column === "string" && COLUMN.test(column)) legalVersion[ref] = column;
  return Object.keys(legalVersion).length === 0 ? null : { scope, legalVersion };
}

/** The public legal read's answer, checked; null for anything else (an older Adminium answers 404 here). */
export function legalAnswerOf(body: unknown): LegalAnswer | null {
  const data = record(record(body)?.["data"]);
  if (data === null) return null;
  const n = data["version"];
  const version = typeof n === "number" && Number.isSafeInteger(n) && n > 0 ? n : null;
  const texts: Partial<Record<LegalKind, string>> = {};
  const given = record(data["texts"]) ?? {};
  for (const kind of LEGAL_KINDS) {
    const body = words(record(given[kind])?.["body"]);
    if (body !== null) texts[kind] = body;
  }
  const who = record(data["identity"]);
  const name = words(who?.["name"]);
  const identity = who === null || name === null ? null : { name, address: words(who["address"]), email: words(who["email"]), phone: words(who["phone"]) };
  return { version, texts, identity };
}

/**
 * The base with Adminium's texts in place of the settings' own, where Adminium has a version published; as it was
 * otherwise (the settings texts are the shop's fallback). Its `legal` says which version is shown and the business.
 */
export function withLegal(base: ShopBase, answer: LegalAnswer | null): ShopBase {
  if (answer === null) return { ...base, legal: { version: null, identity: null } };
  const legal: ShopLegal = { version: answer.version, identity: answer.identity };
  if (answer.version === null) return { ...base, legal };
  const settings = { ...base.settings };
  for (const kind of LEGAL_KINDS) settings[FIELD[kind]] = answer.texts[kind] ?? null;
  return { ...base, settings, legal };
}

/**
 * The column an order sends its version in, and the version: only where the install takes one and a version was
 * shown. `byTable` is `surface-config.json`'s (`orders`); `byRef` the key's `/public/config`, for the door's ref.
 */
export function versionToSend(shown: number | null, served: ServedLegal | null, ref: string, byRef: Record<string, string> | null): { column: string; value: string } | null {
  if (shown === null) return null;
  const column = served?.legalVersion["orders"] ?? byRef?.[ref] ?? null;
  return column === null ? null : { column, value: String(shown) };
}
