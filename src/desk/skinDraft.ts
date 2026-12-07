/**
 * THE SKIN PANE'S DRAFT: the shop's skin, the line under its name and the
 * owner's theme over the skin, as the desk's Skin pane edits them, read from
 * the settings row and turned back into what "Make it live" writes and what
 * Preview hands a shop tab. Pure, so it is tested without drawing.
 *
 * Nothing here decides how the shop draws: it reads what is saved through
 * the theme layer (`../shop/theme.ts`, `../shop/brand.ts`), which holds every
 * colour and checks every face and link again. What the pane refuses to save
 * is what could not be shown at all: a colour that is no hex value, an
 * announcement address the shop would not link, a footer link that is no
 * `https:` address or names no network of the list. EVERY FIELD MARKS THE
 * PANE CHANGED (CD55), and any field that can't be saved keeps "Make it live"
 * off with the bar naming it.
 *
 * An install a release behind has none of these columns (a server hands
 * every install the newest desk): the pane edits only the columns the row
 * has, and writes only those.
 */
import { allowedFace, isShape, type OwnerTheme } from "@adminiumjs/skin-kit";
import type { PreviewPicture, PreviewValues } from "@adminiumjs/skin-kit/preview";

import { FACE_CATALOGUE, LOOKS } from "../shop/looks/data.ts";
import { isSkinId, type SkinId } from "../shop/looks/ids.ts";
import { checkTarget } from "../shop/skin/routes.ts";
import {
  ANNOUNCEMENT_COLUMNS,
  COLOUR_COLUMNS,
  COLOURS,
  contactTextsOf,
  footerLinksText,
  footerLinksTyped,
  hexOf,
  isNetwork,
  MAX,
  ownerThemeOf,
  PICTURE_COLUMNS,
  PICTURES,
  sectionsOf,
  sectionsText,
  socialTarget,
  THEME_COLUMNS,
  type Colour,
  type PictureSlot,
  type SectionRow,
  type Theme,
} from "../shop/theme.ts";

/** A picture chosen in the pane and uploaded, not live yet: the column value its upload gave (`ref`), and its bytes. */
export interface FreshPicture {
  ref: string;
  picture: PreviewPicture;
}

/** One of the home page's pictures as the pane holds it. */
export interface PictureDraft {
  /** The column's value: the saved picture's, an upload's (`ref`), or null for none. */
  file: string | null;
  /** The name of a picture chosen here and not live yet; null for the saved one. */
  name: string | null;
  /** What it shows, in words. */
  alt: string;
}

export interface SkinDraft {
  skin: SkinId;
  /** The line under the shop's name. */
  tagline: string;
  colours: Record<Colour, Record<Theme, string>>;
  /** A face's id, or "" for the skin's own. */
  headingFace: string;
  textFace: string;
  /** A shape, or "" for the skin's own corners. */
  shape: string;
  sections: SectionRow[];
  pictures: Record<PictureSlot, PictureDraft>;
  annOn: boolean;
  annText: string;
  /** "" no link, a route id of the shop's (`shop`, `category:<slug>`, `page:<address>`), or "address" for one typed below. */
  annLinkKind: string;
  annAddress: string;
  /** The link's words; empty for the shop's own "More". */
  annLabel: string;
  contact: string[];
  links: { network: string; url: string }[];
}

const words = (v: unknown): string => (typeof v === "string" ? v : "");
const yes = (v: unknown): boolean => v === true || v === 1 || v === "1" || v === "true";

/** The announcement's link as the pane shows it: one of the shop's pages by its route id, or an address. */
function linkParts(raw: unknown): { kind: string; address: string } {
  const typed = words(raw).trim();
  if (typed === "") return { kind: "", address: "" };
  if (!/^(https|mailto):/i.test(typed) && checkTarget(typed) === typed) return { kind: typed, address: "" };
  return { kind: "address", address: typed };
}

/** The draft as saved. */
export function draftOf(settings: Readonly<Record<string, unknown>>): SkinDraft {
  const colours = Object.fromEntries(COLOURS.map((c) => [c, { light: words(settings[COLOUR_COLUMNS[c].light]), dark: words(settings[COLOUR_COLUMNS[c].dark]) }])) as SkinDraft["colours"];
  const pictures = Object.fromEntries(PICTURES.map((p) => [p, { file: words(settings[PICTURE_COLUMNS[p].file]).trim() === "" ? null : words(settings[PICTURE_COLUMNS[p].file]), name: null, alt: words(settings[PICTURE_COLUMNS[p].alt]) }])) as SkinDraft["pictures"];
  const link = linkParts(settings["announcement_link"]);
  return {
    skin: isSkinId(settings["skin"]) ? settings["skin"] : "northline",
    tagline: words(settings["tagline"]),
    colours,
    headingFace: words(settings["heading_face"]),
    textFace: words(settings["text_face"]),
    shape: isShape(settings["shape"]) ? (settings["shape"] as string) : "",
    sections: sectionsOf(settings["home_sections"]),
    pictures,
    annOn: yes(settings["announcement_on"]),
    annText: words(settings["announcement_text"]),
    annLinkKind: link.kind,
    annAddress: link.address,
    annLabel: words(settings["announcement_link_label"]),
    contact: contactTextsOf(settings["footer_contact"]),
    links: footerLinksTyped(settings["footer_links"]).slice(0, MAX.links),
  };
}

/** The columns the pane edits: the skin, the theme layer's and the announcement's. */
export const PANE_COLUMNS: readonly string[] = ["skin", ...THEME_COLUMNS, ...ANNOUNCEMENT_COLUMNS];

/** What the install's settings row can take: the columns it has (an install a release behind has none of these). */
export function takes(settings: Readonly<Record<string, unknown>>): ReadonlySet<string> {
  return new Set(PANE_COLUMNS.filter((column) => Object.hasOwn(settings, column)));
}

const orNull = (v: string) => (v.trim() === "" ? null : v.trim());
const line = (v: string) => orNull(v.replace(/\s+/g, " "));

/** The announcement's link as the column keeps it. */
export const annLinkOf = (d: SkinDraft): string | null => (d.annLinkKind === "" ? null : d.annLinkKind === "address" ? orNull(d.annAddress) : d.annLinkKind);

/** Every column the draft writes, as it would be saved. */
export function columnsOf(d: SkinDraft): Record<string, string | boolean | null> {
  const out: Record<string, string | boolean | null> = { skin: d.skin === "northline" ? null : d.skin, tagline: line(d.tagline) };
  for (const colour of COLOURS) for (const theme of ["light", "dark"] as const) out[COLOUR_COLUMNS[colour][theme]] = hexOf(d.colours[colour][theme]);
  out["heading_face"] = allowedFace(LOOKS[d.skin].faces, "heading", d.headingFace, FACE_CATALOGUE);
  out["text_face"] = allowedFace(LOOKS[d.skin].faces, "text", d.textFace, FACE_CATALOGUE);
  out["shape"] = isShape(d.shape) ? d.shape : null;
  out["home_sections"] = sectionsText(d.sections);
  for (const slot of PICTURES) {
    out[PICTURE_COLUMNS[slot].file] = d.pictures[slot].file;
    out[PICTURE_COLUMNS[slot].alt] = d.pictures[slot].file === null ? null : line(d.pictures[slot].alt);
  }
  out["announcement_on"] = d.annOn;
  out["announcement_text"] = line(d.annText);
  out["announcement_link"] = annLinkOf(d);
  out["announcement_link_label"] = annLinkOf(d) === null ? null : line(d.annLabel);
  const contact = d.contact.map((l) => l.replace(/\s+/g, " ").trim()).filter((l) => l !== "");
  out["footer_contact"] = contact.length === 0 ? null : contact.join("\n");
  out["footer_links"] = footerLinksText(d.links);
  return out;
}

/** The parts of the pane the bar counts as one change each. */
export const PARTS = ["skin", "tagline", "colours", "faces", "shape", "sections", "pictures", "announcement", "footer"] as const;
export type Part = (typeof PARTS)[number];

function partOf(d: SkinDraft, part: Part): unknown {
  switch (part) {
    case "skin":
      return d.skin;
    case "tagline":
      return d.tagline;
    case "colours":
      return d.colours;
    case "faces":
      return [d.headingFace, d.textFace];
    case "shape":
      return d.shape;
    case "sections":
      return d.sections;
    case "pictures":
      return d.pictures;
    case "announcement":
      return [d.annOn, d.annText, d.annLinkKind, d.annAddress, d.annLabel];
    case "footer":
      return [d.contact, d.links];
  }
}

/** The parts the owner changed: any field typed in, even one that can't be saved yet. */
export function changedParts(draft: SkinDraft, saved: SkinDraft): Part[] {
  return PARTS.filter((part) => JSON.stringify(partOf(draft, part)) !== JSON.stringify(partOf(saved, part)));
}

/** What cannot be saved as it stands, each field once (plain words are always savable). */
export interface Problems {
  colours: { colour: Colour; theme: Theme }[];
  /** The announcement's address is typed but would not be linked. */
  annAddress: boolean;
  /** The footer links (by place) whose address is no `https:` one, or whose network is none of the list. */
  links: number[];
}

export function problemsOf(d: SkinDraft): Problems {
  const colours = COLOURS.flatMap((colour) => (["light", "dark"] as const).filter((theme) => d.colours[colour][theme].trim() !== "" && hexOf(d.colours[colour][theme]) === null).map((theme) => ({ colour, theme })));
  const typed = d.annAddress.trim();
  const annAddress = d.annLinkKind === "address" && typed !== "" && (!/^(https|mailto):/i.test(typed) || checkTarget(typed) === null);
  const links = d.links.flatMap((link, i) => (link.url.trim() === "" ? [] : socialTarget(link.url) === null || !isNetwork(link.network) ? [i] : []));
  return { colours, annAddress, links };
}

export const hasProblems = (p: Problems) => p.colours.length > 0 || p.annAddress || p.links.length > 0;

/** What "Make it live" writes: the columns that changed, only those the install's row has. */
export function saveOf(d: SkinDraft, saved: SkinDraft, columns: ReadonlySet<string>): Record<string, string | boolean | null> {
  const now = columnsOf(d);
  const was = columnsOf(saved);
  return Object.fromEntries(Object.entries(now).filter(([k, v]) => columns.has(k) && was[k] !== v));
}

/**
 * What Preview hands the shop tab: every column the install has, as the draft stands. A picture chosen here and not
 * live yet leaves its column as saved there (a shopper's page cannot read an upload before it is live); its bytes go
 * instead (`fresh`, kit 1.2's `pictures`), while the draft still holds that upload. One taken away is gone.
 */
export function previewOf(d: SkinDraft, columns: ReadonlySet<string>, fresh: Partial<Record<PictureSlot, FreshPicture>> = {}): PreviewValues {
  const all = columnsOf(d);
  const pictures: Record<string, PreviewPicture> = {};
  for (const slot of PICTURES) {
    const column = PICTURE_COLUMNS[slot].file;
    if (all[column] !== null) delete all[column];
    // A picture chosen here and still the draft's: its bytes, for the tab to show (kit 1.2).
    const chosen = fresh[slot];
    if (chosen !== undefined && columns.has(column) && d.pictures[slot].file === chosen.ref) pictures[column] = chosen.picture;
  }
  return { settings: Object.fromEntries(Object.entries(all).filter(([k]) => columns.has(k))), lists: {}, ...(Object.keys(pictures).length === 0 ? {} : { pictures }) };
}

/** The owner's theme as the kit reads it, from the draft: what the thumbnails and "Shown as" are worked out from. */
export function ownerOf(d: SkinDraft): OwnerTheme {
  return ownerThemeOf(columnsOf(d));
}

/** A draft moved to another skin: a face that skin does not offer goes back to its own. */
export function withSkin(d: SkinDraft, skin: SkinId): SkinDraft {
  const keep = (use: "heading" | "text", face: string) => allowedFace(LOOKS[skin].faces, use, face, FACE_CATALOGUE) ?? "";
  return { ...d, skin, headingFace: keep("heading", d.headingFace), textFace: keep("text", d.textFace) };
}
