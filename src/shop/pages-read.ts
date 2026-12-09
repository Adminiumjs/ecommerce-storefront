/**
 * THE OWNER'S LANDING PAGES, AS THE SHOP READS THEM: the pages the owner
 * made on the dashboard and switched live, which Adminium serves this
 * install beside the shop (`_pages/`) while a Landing pages add-on is
 * attached and switched on, on a surface open to everyone (Adminium 0.3.91
 * names no `pages` on one that keeps visitors out). The shop draws one at
 * `/pages/<address>` inside its own header and footer
 * (`screens/OwnerPage.tsx`) and names them in its nav, its phone menu and
 * its footer.
 *
 * Read as plain data, with the page's own cookies only: the list of the live
 * pages, and a page by its address. A draft, a page switched off and a page
 * nobody made are one answer (none), so a shopper can never tell them apart;
 * no answer at all is none too. The kit checks every page again before it
 * draws it. A page is asked for in the site page format (`?v=2`, and the
 * config with `?pages=2`); a server without sites reads that as nothing and
 * sends version 1, so both are read.
 *
 * Pure: the shop's door and the demo both use it.
 */
import { isPageAddress } from "@adminiumjs/skin-kit";

/** One of the owner's live Landing pages, as the list of them names it. */
export interface PageEntry {
  address: string;
  title: string;
  language: string;
}

/**
 * A live Landing page as a server without sites serves it (and every Adminium before 0.3.96): the skin kit's version
 * 1 served page document (`{ v: 1, title, description, language?, picture?, blocks }`), each picture's `file` its
 * address on the shop's host.
 */
export interface ServedPageV1 {
  v: 1;
  title: string;
  description: string;
  /** The language the page is written in (a BCP 47 tag), and so its direction. */
  language?: string;
  picture?: unknown;
  blocks: unknown[];
}

/**
 * A live Landing page in the site page format (Adminium 0.3.96 with sites, kit 1.3): a one-page site document, its
 * words by language, each picture's `src` its address on the shop's host and each link to another page that page's
 * address. The kit reads the rest, and checks it, before drawing.
 */
export interface ServedSitePage {
  v: 2;
  rev?: number;
  defaultLanguage: string;
  languages: string[];
  /** The one page. */
  pages: unknown[];
  words: Record<string, Record<string, string>>;
}

/** A live Landing page as the shop's own read serves it: the site format, or version 1 where the server still serves that. */
export type ServedPage = ServedPageV1 | ServedSitePage;

/** Where this install's live Landing pages are read, while Adminium serves any to it (the config's `pages`). */
export interface PagesAt {
  base: string;
  list: string;
}

/** A path on the shop's host (`/…`, never `//…`): the only place it reads its Landing pages from. */
const SITE_PATH = /^\/(?!\/)[^\s?#\\]*$/;
/** The list's path, which names the site format (`?v=2`) on a server with sites. */
const LIST_PATH = /^\/(?!\/)[^\s?#\\]*(?:\?v=2)?$/;

/**
 * The config's `pages` entry: two paths on the page's host, the folder and its list (which may name the site format,
 * `?v=2`); null for anything else.
 */
export function pagesOf(value: unknown): PagesAt | null {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  const { base, list } = value as Record<string, unknown>;
  if (typeof base !== "string" || typeof list !== "string" || !SITE_PATH.test(base) || !base.endsWith("/") || !LIST_PATH.test(list)) return null;
  return { base, list };
}

/** One entry of the pages list, or nothing for one that isn't (an address no page may have: the kit's rule and its reserved words). */
export function pageEntry(value: unknown): PageEntry[] {
  if (value === null || typeof value !== "object") return [];
  const { address, title, language } = value as Record<string, unknown>;
  if (!isPageAddress(address) || typeof title !== "string" || title.trim() === "") return [];
  return [{ address, title: title.trim(), language: typeof language === "string" ? language : "" }];
}

/**
 * A served page as the shop reads it, or null for anything else: a one-page site document (the site format, asked for
 * with `?v=2`), or the kit's version 1 document, which a server without sites still sends. The kit checks the rest.
 */
export function servedPage(value: unknown): ServedPage | null {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  const doc = value as Record<string, unknown>;
  if (doc["v"] === 2) {
    const { defaultLanguage, languages, pages, words } = doc;
    if (typeof defaultLanguage !== "string" || !Array.isArray(languages) || !Array.isArray(pages) || pages.length !== 1) return null;
    if (words === null || typeof words !== "object" || Array.isArray(words)) return null;
    return doc as unknown as ServedPage;
  }
  if (doc["v"] !== 1 || typeof doc["title"] !== "string" || typeof doc["description"] !== "string" || !Array.isArray(doc["blocks"])) return null;
  if (doc["language"] !== undefined && typeof doc["language"] !== "string") return null;
  return doc as unknown as ServedPage;
}

/** The owner's pages the shop may show: read from where the config says, with its own cookies, never cached. */
export function readPages(at: PagesAt, fetchImpl: typeof fetch): { list(): Promise<PageEntry[]>; page(address: string): Promise<ServedPage | null> } {
  const get = (url: string) => fetchImpl(url, { credentials: "same-origin", cache: "no-store" });
  return {
    list: async () => {
      try {
        const res = await get(at.list);
        if (!res.ok) return [];
        const doc = (await res.json()) as { pages?: unknown } | null;
        return Array.isArray(doc?.pages) ? doc.pages.flatMap(pageEntry) : [];
      } catch {
        return [];
      }
    },
    page: async (address) => {
      if (!isPageAddress(address)) return null;
      try {
        const res = await get(`${at.base}${encodeURIComponent(address)}?v=2`);
        if (!res.ok) return null;
        return servedPage(await res.json());
      } catch {
        return null;
      }
    },
  };
}

/** The pages the nav and the footer name: the live Landing pages in Adminium's order, then a skin package's own at any other address. */
export function ownerPages(landing: readonly PageEntry[], skin: readonly { address: string; title: string }[]): { address: string; title: string }[] {
  const made = new Set(landing.map((p) => p.address));
  return [...landing.map(({ address, title }) => ({ address, title })), ...skin.filter((p) => !made.has(p.address))];
}
