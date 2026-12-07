/**
 * THE OWNER'S THEME LAYER OVER THE CHOSEN SKIN, AS THE SETTINGS ROW KEEPS IT.
 *
 * Every part is a column of the shop's one settings row, empty until the
 * owner (or a manager) sets it in the desk's Skin pane, so a shop that never
 * sets one shows its skin exactly as it is:
 *
 *   tagline                         one short line under the shop's name
 *   accent, accent_dark,            each colour a light value and an optional
 *   accent_2, accent_2_dark,        dark one (`#rrggbb`), held to AA by the
 *   page_bg, page_bg_dark,          kit's `holdOwnerTheme` over the worn
 *   surface_bg, surface_bg_dark     skin before a shopper sees it (`brand.ts`)
 *   heading_face, text_face         a face from the worn skin's own list
 *   shape                           square, soft or round
 *   home_sections                   the home page's six sections in the
 *                                   owner's order, a hidden one marked `-`:
 *                                   `hero,featured,new,-categories,story,benefits`
 *   announcement_link_label         the words of the announcement's link
 *                                   (the line, its switch and its link came
 *                                   before)
 *   footer_contact                  the footer's own lines, one a line
 *   footer_links                    the shop's pages elsewhere, one a line:
 *                                   a network's name and its `https:` address
 *   hero_picture(_alt),             the home page's two pictures (served as
 *   story_picture(_alt)             the logo is) and what each shows, in words
 *
 * Read here, the same way for a saved row and for a skin preview's unsaved
 * values (`preview.ts`), and written by the desk's pane through the same
 * checks: what cannot be read is what a shopper never sees. An install a
 * release behind serves none of these columns: every reader below takes a
 * missing column as empty.
 *
 * Pure: the shop and the desk both import it.
 */
import { isShape, parseHex, sectionOrder, type OwnerTheme, type Shape } from "@adminiumjs/skin-kit";
import { PREVIEW_PICTURE_MAX, type PreviewShape } from "@adminiumjs/skin-kit/preview";

import { isFaceId } from "./looks/data.ts";
import { isSkinId } from "./looks/ids.ts";
import type { ContactLine, OwnLink, Target } from "./skin/props.ts";
import { checkTarget } from "./skin/routes.ts";

// ── the columns ─────────────────────────────────────────────────────────────

export const COLOURS = ["accent", "accent2", "bg", "surface"] as const;
export type Colour = (typeof COLOURS)[number];
export type Theme = "light" | "dark";

/** Each colour's two settings columns. */
export const COLOUR_COLUMNS: Readonly<Record<Colour, Readonly<Record<Theme, string>>>> = {
  accent: { light: "accent", dark: "accent_dark" },
  accent2: { light: "accent_2", dark: "accent_2_dark" },
  bg: { light: "page_bg", dark: "page_bg_dark" },
  surface: { light: "surface_bg", dark: "surface_bg_dark" },
};

/** The home page's two pictures, each a picture column and its words. */
export const PICTURES = ["hero", "story"] as const;
export type PictureSlot = (typeof PICTURES)[number];
export const PICTURE_COLUMNS: Readonly<Record<PictureSlot, { file: string; alt: string }>> = {
  hero: { file: "hero_picture", alt: "hero_picture_alt" },
  story: { file: "story_picture", alt: "story_picture_alt" },
};

/** Every column this release adds to the settings row for the theme layer, in the row's order. */
export const THEME_COLUMNS = [
  "tagline",
  ...COLOURS.flatMap((c) => [COLOUR_COLUMNS[c].light, COLOUR_COLUMNS[c].dark]),
  "heading_face",
  "text_face",
  "shape",
  "home_sections",
  "announcement_link_label",
  "footer_contact",
  "footer_links",
  ...PICTURES.flatMap((p) => [PICTURE_COLUMNS[p].file, PICTURE_COLUMNS[p].alt]),
] as const;
export type ThemeColumn = (typeof THEME_COLUMNS)[number];

/** The announcement's columns, which came before the theme layer. */
export const ANNOUNCEMENT_COLUMNS = ["announcement_on", "announcement_text", "announcement_link"] as const;

/** Every column the shop's look reads from the row: the skin, the theme layer's and the announcement's. */
export const LOOK_COLUMNS = ["skin", ...THEME_COLUMNS, ...ANNOUNCEMENT_COLUMNS] as const;

/** How long each word column may be: the manifest's `maxLength`, and the pane's. */
export const MAX = {
  tagline: 60,
  announcementText: 200,
  announcementLink: 400,
  announcementLabel: 40,
  contactLine: 80,
  contactLines: 4,
  link: 300,
  links: 6,
  sections: 120,
  contact: 400,
  linksColumn: 1000,
  alt: 160,
} as const;

// ── reading a row ───────────────────────────────────────────────────────────

const words = (v: unknown): string | null => (typeof v === "string" && v.trim() !== "" ? v.trim() : null);
const oneLine = (v: unknown): string | null => words(v)?.replace(/\s+/g, " ") ?? null;
const yes = (v: unknown): boolean => v === true || v === 1 || v === "1" || v === "true";

/** A strict `#rrggbb` value as typed (`#abc` and no `#` are read too); null for anything else. */
export const hexOf = (v: unknown): string | null => (typeof v === "string" ? parseHex(v.trim()) : null);

/** The owner's theme as the kit reads it, from the settings row: each null where the skin decides. */
export function ownerThemeOf(settings: Readonly<Record<string, unknown>>): OwnerTheme {
  const c = (colour: Colour, theme: Theme) => hexOf(settings[COLOUR_COLUMNS[colour][theme]]);
  return {
    accent: c("accent", "light"),
    accentDark: c("accent", "dark"),
    accent2: c("accent2", "light"),
    accent2Dark: c("accent2", "dark"),
    bg: c("bg", "light"),
    bgDark: c("bg", "dark"),
    surface: c("surface", "light"),
    surfaceDark: c("surface", "dark"),
    headingFace: words(settings["heading_face"]),
    textFace: words(settings["text_face"]),
    shape: isShape(settings["shape"]) ? (settings["shape"] as Shape) : null,
  };
}

/** Whether the owner set any part of the theme the hold writes: none, and the page is the skin's alone. */
export const themeSet = (theme: OwnerTheme): boolean => Object.values(theme).some((v) => v !== null && v !== undefined);

/** The line under the shop's name, on one line; null for none. */
export const taglineOf = (settings: Readonly<Record<string, unknown>>): string | null => oneLine(settings["tagline"])?.slice(0, MAX.tagline) ?? null;

// ── the home page's sections ────────────────────────────────────────────────

/**
 * The home page's sections, in the shop's own order: the hero, New this season, Featured, the categories, the
 * shop's story and the promises. A section with nothing to show (no new products, no promises) is left out as
 * before, wherever the owner put it.
 */
export const HOME_SECTIONS = ["hero", "new", "featured", "categories", "story", "benefits"] as const;
export type HomeSection = (typeof HOME_SECTIONS)[number];

export interface SectionRow {
  section: HomeSection;
  shown: boolean;
}

/** The sections as the owner set them: every one once, in their order, each shown or not (the kit's `sectionOrder`). */
export function sectionsOf(raw: unknown): SectionRow[] {
  const rows = (typeof raw === "string" ? raw : "")
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part !== "")
    .map((part) => (part.startsWith("-") ? { section: part.slice(1).trim(), shown: false } : { section: part, shown: true }));
  return sectionOrder(HOME_SECTIONS, rows);
}

/** The sections as the column keeps them; null while they are the shop's own order, all shown. */
export function sectionsText(rows: readonly SectionRow[]): string | null {
  const all = sectionOrder(HOME_SECTIONS, rows);
  const own = all.every((row, i) => row.shown && row.section === HOME_SECTIONS[i]);
  return own ? null : all.map((row) => `${row.shown ? "" : "-"}${row.section}`).join(",");
}

/** The sections a shopper's home page draws, top to bottom. */
export const shownSections = (raw: unknown): HomeSection[] => sectionsOf(raw).flatMap((row) => (row.shown ? [row.section] : []));

// ── the announcement ────────────────────────────────────────────────────────

export interface Announcement {
  text: string;
  /** Its link: the owner's words for it (null for the shop's own "More"), and a target the shop checked. */
  link: { label: string | null; to: Target } | null;
}

/**
 * The line above the header a shopper sees: only while it is switched on and has words. Its link is one of the
 * shop's routes, or an `https:` or `mailto:` address (`checkTarget`); any other is left out, the line kept.
 */
export function announcementOf(settings: Readonly<Record<string, unknown>>): Announcement | null {
  if (!yes(settings["announcement_on"])) return null;
  const text = oneLine(settings["announcement_text"])?.slice(0, MAX.announcementText) ?? null;
  if (text === null) return null;
  const to = checkTarget(words(settings["announcement_link"]));
  return { text, link: to === null ? null : { label: oneLine(settings["announcement_link_label"])?.slice(0, MAX.announcementLabel) ?? null, to } };
}

// ── the footer's own lines ──────────────────────────────────────────────────

/** The networks a footer link may name, each an `https:` address (CD19). */
export const NETWORKS = ["Instagram", "Mastodon", "Facebook", "LinkedIn", "Pinterest"] as const;
export type Network = (typeof NETWORKS)[number];
export const isNetwork = (v: unknown): v is Network => typeof v === "string" && (NETWORKS as readonly string[]).includes(v);

/** The footer's contact lines as typed: plain words, one a line, at most four. */
export function contactTextsOf(raw: unknown): string[] {
  return (typeof raw === "string" ? raw : "")
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter((line) => line !== "")
    .map((line) => line.slice(0, MAX.contactLine))
    .slice(0, MAX.contactLines);
}

const EMAIL = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
const PHONE = /^\+?[0-9][0-9 ().\/-]{5,}$/;

/** Where a contact line leads, when it is an address of its own: an e-mail, a phone number or an `https:` page. */
function contactTarget(line: string): Target | null {
  if (EMAIL.test(line)) return checkTarget(`mailto:${line}`);
  if (PHONE.test(line) && line.replace(/\D/g, "").length >= 6) return checkTarget(`tel:${line.startsWith("+") ? "+" : ""}${line.replace(/\D/g, "")}`, { tel: true });
  if (/^https:\/\//i.test(line)) return checkTarget(line);
  return null;
}

/** The footer's contact lines a shopper sees: each its words, and a link where the line is an address of its own. */
export function contactLinesOf(raw: unknown): ContactLine[] {
  return contactTextsOf(raw).map((text) => ({ text, to: contactTarget(text) }));
}

/** One footer link's address, checked: an `https:` one, as the browser writes it; null for anything else. */
export function socialTarget(raw: unknown): Target | null {
  const typed = words(raw);
  if (typed === null) return null;
  const to = checkTarget(typed);
  return to !== null && to.startsWith("https:") ? to : null;
}

/** The footer's links, as typed: one a line, the network's name, a space, the address. */
export function footerLinksTyped(raw: unknown): { network: string; url: string }[] {
  return (typeof raw === "string" ? raw : "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== "")
    .map((line) => {
      const at = line.search(/\s/);
      return at === -1 ? { network: "", url: line } : { network: line.slice(0, at), url: line.slice(at).trim() };
    });
}

/** The footer's links a shopper sees: a known network and a checked `https:` address each, at most six; any other line is left out. */
export function ownLinksOf(raw: unknown): OwnLink[] {
  return footerLinksTyped(raw)
    .flatMap(({ network, url }) => {
      const to = socialTarget(url);
      return isNetwork(network) && to !== null ? [{ label: network, to }] : [];
    })
    .slice(0, MAX.links);
}

/** The footer's links as the column keeps them. */
export const footerLinksText = (links: readonly { network: string; url: string }[]): string | null => {
  const lines = links.filter((l) => l.url.trim() !== "").map((l) => `${l.network} ${l.url.trim()}`);
  return lines.length === 0 ? null : lines.join("\n");
};

// ── the pictures ────────────────────────────────────────────────────────────

/** What a picture shows, in the owner's words; null for none (the picture is then decoration). */
export const pictureAltOf = (settings: Readonly<Record<string, unknown>>, slot: PictureSlot): string | null => oneLine(settings[PICTURE_COLUMNS[slot].alt])?.slice(0, MAX.alt) ?? null;

// ── the skin preview ────────────────────────────────────────────────────────

/** Plain words within a length, or empty. */
const wordsUpTo = (max: number) => (v: string | boolean | null) => v === null || (typeof v === "string" && v.length <= max);

/**
 * What a skin preview may carry from the desk's Skin pane to a shop tab it opened (the kit's handshake,
 * `@adminiumjs/skin-kit/preview`), and each column's check: the same the shop reads a saved row with, so a preview
 * can show nothing a saved skin could not. A column that fails is left as saved. A picture column is carried only as
 * taken away (null): a new one is an upload no shopper's page can read until it is live. Its bytes come instead
 * (kit 1.2, `pictures`): the hero's and the story's, each a PNG, JPEG, WebP or AVIF its first bytes name, at most
 * 4 MiB, shown in the tab through an object URL made in its own memory (plan 86 SH-E1).
 */
export const PREVIEW_SHAPE: PreviewShape = {
  prefix: "shop-skin-preview",
  columns: {
    skin: (v) => v === null || isSkinId(v),
    tagline: wordsUpTo(MAX.tagline),
    ...Object.fromEntries(COLOURS.flatMap((c) => [COLOUR_COLUMNS[c].light, COLOUR_COLUMNS[c].dark]).map((column) => [column, (v: string | boolean | null) => v === null || hexOf(v) !== null])),
    heading_face: (v) => v === null || isFaceId(v),
    text_face: (v) => v === null || isFaceId(v),
    shape: (v) => v === null || isShape(v),
    home_sections: (v) => v === null || (typeof v === "string" && v.length <= MAX.sections && /^[-a-z, ]*$/.test(v)),
    announcement_on: (v) => v === null || typeof v === "boolean",
    announcement_text: wordsUpTo(MAX.announcementText),
    announcement_link: (v) => v === null || (typeof v === "string" && v.length <= MAX.announcementLink && checkTarget(v) !== null),
    announcement_link_label: wordsUpTo(MAX.announcementLabel),
    footer_contact: wordsUpTo(MAX.contact),
    footer_links: wordsUpTo(MAX.linksColumn),
    hero_picture: (v) => v === null,
    hero_picture_alt: wordsUpTo(MAX.alt),
    story_picture: (v) => v === null,
    story_picture_alt: wordsUpTo(MAX.alt),
  },
  pictures: Object.fromEntries(PICTURES.map((p) => [PICTURE_COLUMNS[p].file, { maxBytes: PREVIEW_PICTURE_MAX }])),
};

/** The columns a preview carries. */
export const PREVIEW_COLUMNS = Object.keys(PREVIEW_SHAPE.columns);
