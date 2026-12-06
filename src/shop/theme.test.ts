/**
 * THE OWNER'S THEME LAYER AS THE ROW KEEPS IT (`theme.ts`): each column read
 * the same way for a saved row and a preview's values; what cannot be read is
 * what a shopper never sees; a row without the columns (an install a release
 * behind) reads as empty.
 */
import { describe, expect, it } from "vitest";

import {
  announcementOf,
  contactLinesOf,
  HOME_SECTIONS,
  ownerThemeOf,
  ownLinksOf,
  PREVIEW_SHAPE,
  sectionsOf,
  sectionsText,
  shownSections,
  taglineOf,
  themeSet,
  THEME_COLUMNS,
} from "./theme.ts";
import { TABLES } from "../manifest/tables.ts";
import { PUBLIC_ACCESS, SETTINGS_SELECT } from "../manifest/public.ts";

describe("the owner's theme", () => {
  it("is empty on a row that sets nothing, and on one that has none of the columns", () => {
    for (const row of [{}, Object.fromEntries(THEME_COLUMNS.map((c) => [c, null]))]) {
      expect(themeSet(ownerThemeOf(row))).toBe(false);
      expect(taglineOf(row)).toBeNull();
      expect(shownSections(row["home_sections" as never])).toEqual([...HOME_SECTIONS]);
      expect(contactLinesOf(undefined)).toEqual([]);
      expect(ownLinksOf(undefined)).toEqual([]);
    }
  });

  it("reads each colour as #rrggbb, faces as typed, and only the kit's three shapes", () => {
    const theme = ownerThemeOf({ accent: "#ABC", accent_dark: "navy", accent_2: " 0f766e ", page_bg: "#f3efe6", surface_bg_dark: "#1a1a1a", heading_face: "serif", text_face: " ", shape: "blob" });
    expect(theme).toEqual({ accent: "#aabbcc", accentDark: null, accent2: "#0f766e", accent2Dark: null, bg: "#f3efe6", bgDark: null, surface: null, surfaceDark: "#1a1a1a", headingFace: "serif", textFace: null, shape: null });
    expect(ownerThemeOf({ shape: "round" }).shape).toBe("round");
  });

  it("keeps the line under the name on one line, and no longer than the column", () => {
    expect(taglineOf({ tagline: "  Rain-ready\n gear  " })).toBe("Rain-ready gear");
    expect(taglineOf({ tagline: "x".repeat(90) })).toHaveLength(60);
  });
});

describe("the home page's sections", () => {
  it("are every one of the shop's six once, in the owner's order, a hidden one marked", () => {
    expect(sectionsOf("featured,-hero,story")).toEqual([
      { section: "featured", shown: true },
      { section: "hero", shown: false },
      { section: "story", shown: true },
      { section: "new", shown: true },
      { section: "categories", shown: true },
      { section: "benefits", shown: true },
    ]);
    expect(shownSections("benefits,nonsense,benefits,-new")).toEqual(["benefits", "hero", "featured", "categories", "story"]);
  });

  it("are kept as null while they are the shop's own order, all shown", () => {
    expect(sectionsText(sectionsOf(null))).toBeNull();
    expect(sectionsText(sectionsOf("hero,new,featured,categories,story,benefits"))).toBeNull();
    // The ones the owner placed first, the rest after in the shop's order (the kit's `sectionOrder`).
    expect(sectionsText(sectionsOf("-benefits"))).toBe("-benefits,hero,new,featured,categories,story");
    expect(sectionsText(sectionsOf("hero,new,featured,categories,story,-benefits"))).toBe("hero,new,featured,categories,story,-benefits");
  });
});

describe("the announcement", () => {
  it("shows only while switched on and worded, its link checked and its own words kept", () => {
    expect(announcementOf({ announcement_on: false, announcement_text: "Hi" })).toBeNull();
    expect(announcementOf({ announcement_on: 1, announcement_text: "  " })).toBeNull();
    expect(announcementOf({ announcement_on: true, announcement_text: " Autumn   shells ", announcement_link: "category:clothing", announcement_link_label: "See them" })).toEqual({ text: "Autumn shells", link: { label: "See them", to: "category:clothing" } });
    // No words of its own: the shop's "More" (the slot point's).
    expect(announcementOf({ announcement_on: "1", announcement_text: "Hi", announcement_link: "https://example.com/x" })?.link).toEqual({ label: null, to: "https://example.com/x" });
    // A link that fails the check is left out; the line stays.
    for (const bad of ["javascript:alert(1)", "http://example.com", "/about", "category:../x"]) expect(announcementOf({ announcement_on: true, announcement_text: "Hi", announcement_link: bad })).toEqual({ text: "Hi", link: null });
  });
});

describe("the footer's own lines", () => {
  it("are words, at most four, each linked where it is an address of its own", () => {
    expect(contactLinesOf("1400 NW Kearney St\nhello@northline.example\n\n+1 503 555 0142\nhttps://northline.example/visit\nfifth")).toEqual([
      { text: "1400 NW Kearney St", to: null },
      { text: "hello@northline.example", to: "mailto:hello@northline.example" },
      { text: "+1 503 555 0142", to: "tel:+15035550142" },
      { text: "https://northline.example/visit", to: "https://northline.example/visit" },
    ]);
  });

  it("links only a network of the list, to an https: address", () => {
    expect(ownLinksOf("Instagram https://instagram.com/northline\nMySpace https://myspace.com/x\nFacebook http://facebook.com/x\nMastodon javascript:alert(1)\nPinterest   https://pinterest.com/northline")).toEqual([
      { label: "Instagram", to: "https://instagram.com/northline" },
      { label: "Pinterest", to: "https://pinterest.com/northline" },
    ]);
  });
});

describe("a skin preview's values", () => {
  it("are checked as a saved row is: a column that fails is left as saved", () => {
    const ok = (column: string, value: string | boolean | null) => PREVIEW_SHAPE.columns[column]?.(value) === true;
    expect(ok("skin", "poster")).toBe(true);
    expect(ok("skin", "fennick")).toBe(false);
    expect(ok("accent", "#123456")).toBe(true);
    expect(ok("accent", "red; background:url(x)")).toBe(false);
    expect(ok("heading_face", "fraunces")).toBe(true);
    expect(ok("heading_face", "Comic Sans")).toBe(false);
    expect(ok("announcement_link", "javascript:alert(1)")).toBe(false);
    expect(ok("home_sections", "hero,<b>")).toBe(false);
    // A picture is carried only as taken away: an upload is not live, and no shopper's page can read it.
    expect(ok("hero_picture", null)).toBe(true);
    expect(ok("hero_picture", "abc123")).toBe(false);
    expect(ok("css", "body{}")).toBe(false);
  });
});

describe("the columns", () => {
  const settings = TABLES.find((t) => t.ref === "settings")!;
  it("are on the settings row, every one empty by default, and read by the shop's public settings", () => {
    for (const ref of THEME_COLUMNS) {
      const column = settings.columns.find((c) => c.ref === ref);
      expect(column, ref).toBeDefined();
      expect(column!.nullable, ref).toBe(true);
      expect(column!.default, ref).toBeUndefined();
      expect(SETTINGS_SELECT, ref).toContain(ref);
    }
  });

  it("serve the hero and story pictures as the logo is, six public pictures at most", () => {
    const entry = PUBLIC_ACCESS.find((e) => e.table === "settings") as { pictures?: string[] };
    expect(entry.pictures).toEqual(["logo", "tab_icon", "hero_picture", "story_picture"]);
    expect(entry.pictures!.length).toBeLessThanOrEqual(6);
  });
});
