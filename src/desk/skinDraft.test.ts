/**
 * THE SKIN PANE'S DRAFT (`skinDraft.ts`): read from the row, every field a
 * change of its own part, what can't be saved named, "Make it live" writing
 * only what changed and only the columns the install's row has, Preview
 * handing over every column the row has (a picture not yet live left out).
 */
import { describe, expect, it } from "vitest";

import { LOOK_COLUMNS, THEME_COLUMNS } from "../shop/theme.ts";
import { changedParts, columnsOf, draftOf, hasProblems, PANE_COLUMNS, previewOf, problemsOf, saveOf, takes, withSkin } from "./skinDraft.ts";

/** A row of an install with every column of the pane, nothing set. */
const EMPTY = { id: 1, shop_name: "Northline", ...Object.fromEntries(LOOK_COLUMNS.map((c) => [c, null])), announcement_on: false };

describe("the draft", () => {
  it("is Outfitter and the shop's own of everything on a row that sets nothing", () => {
    const d = draftOf(EMPTY);
    expect(d.skin).toBe("northline");
    expect(d.sections.map((s) => s.section)).toEqual(["hero", "new", "featured", "categories", "story", "benefits"]);
    expect(d.pictures.hero).toEqual({ file: null, name: null, alt: "" });
    expect(saveOf(d, d, takes(EMPTY))).toEqual({});
    expect(changedParts(d, d)).toEqual([]);
  });

  it("reads the announcement's link as one of the shop's pages, or an address", () => {
    expect(draftOf({ ...EMPTY, announcement_link: "category:clothing" })).toMatchObject({ annLinkKind: "category:clothing", annAddress: "" });
    expect(draftOf({ ...EMPTY, announcement_link: "https://example.com/sale" })).toMatchObject({ annLinkKind: "address", annAddress: "https://example.com/sale" });
    expect(draftOf({ ...EMPTY, announcement_link: "mailto:hi@example.com" })).toMatchObject({ annLinkKind: "address" });
  });

  it("marks every part it changes, and writes only what changed", () => {
    const saved = draftOf(EMPTY);
    const draft = {
      ...withSkin(saved, "editorial"),
      tagline: "Rain-ready  gear",
      colours: { ...saved.colours, accent: { light: "#2f6f4f", dark: "" } },
      headingFace: "fraunces",
      shape: "round",
      sections: [...saved.sections].reverse(),
      pictures: { ...saved.pictures, hero: { file: "ref-1", name: "shell.jpg", alt: "A shell" } },
      annOn: true,
      annText: "Autumn shells are in",
      annLinkKind: "category:clothing",
      annLabel: "See them",
      contact: ["1400 NW Kearney St", " "],
      links: [{ network: "Instagram", url: "https://instagram.com/northline" }],
    };
    expect(changedParts(draft, saved)).toEqual(["skin", "tagline", "colours", "faces", "shape", "sections", "pictures", "announcement", "footer"]);
    expect(saveOf(draft, saved, takes(EMPTY))).toEqual({
      skin: "editorial",
      tagline: "Rain-ready gear",
      accent: "#2f6f4f",
      heading_face: "fraunces",
      shape: "round",
      home_sections: "benefits,story,categories,featured,new,hero",
      hero_picture: "ref-1",
      hero_picture_alt: "A shell",
      announcement_on: true,
      announcement_text: "Autumn shells are in",
      announcement_link: "category:clothing",
      announcement_link_label: "See them",
      footer_contact: "1400 NW Kearney St",
      footer_links: "Instagram https://instagram.com/northline",
    });
  });

  it("writes only the columns the install's row has: a release behind has none of the theme layer's", () => {
    const behind = { id: 1, shop_name: "Northline", skin: null, announcement_on: false, announcement_text: null, announcement_link: null };
    expect([...takes(behind)].sort()).toEqual(["announcement_link", "announcement_on", "announcement_text", "skin"]);
    const saved = draftOf(behind);
    const draft = { ...saved, skin: "poster" as const, tagline: "Hello", annOn: true, annText: "Hi", colours: { ...saved.colours, accent: { light: "#123456", dark: "" } } };
    expect(saveOf(draft, saved, takes(behind))).toEqual({ skin: "poster", announcement_on: true, announcement_text: "Hi" });
    expect([...takes(EMPTY)].sort()).toEqual([...PANE_COLUMNS].sort());
    expect(PANE_COLUMNS).toEqual(expect.arrayContaining([...THEME_COLUMNS]));
  });

  it("moves to another skin keeping only a face that skin offers", () => {
    const d = { ...draftOf(EMPTY), skin: "soft" as const, headingFace: "pacifico", textFace: "serif" };
    expect(withSkin(d, "poster")).toMatchObject({ skin: "poster", headingFace: "", textFace: "serif" });
    // A heading-only face is never the text, whatever was typed.
    expect(columnsOf({ ...d, textFace: "pacifico" })["text_face"]).toBeNull();
  });
});

describe("what can't be saved", () => {
  it("names a colour that is no hex, an announcement address the shop would not link, a footer link that is no https: one", () => {
    const saved = draftOf(EMPTY);
    const draft = {
      ...saved,
      colours: { ...saved.colours, bg: { light: "beige", dark: "#000" } },
      annLinkKind: "address",
      annAddress: "javascript:alert(1)",
      links: [
        { network: "Instagram", url: "http://instagram.com/x" },
        { network: "MySpace", url: "https://myspace.com/x" },
        { network: "Mastodon", url: "" },
      ],
    };
    const p = problemsOf(draft);
    expect(p).toEqual({ colours: [{ colour: "bg", theme: "light" }], annAddress: true, links: [0, 1] });
    expect(hasProblems(p)).toBe(true);
    // Every field still marks the pane changed (CD55).
    expect(changedParts(draft, saved)).toEqual(["colours", "announcement", "footer"]);
    expect(hasProblems(problemsOf({ ...draft, colours: saved.colours, annAddress: "https://example.com", links: [] }))).toBe(false);
  });
});

describe("a preview's values", () => {
  it("are every column the row has, as the draft stands; a picture not yet live is left as saved", () => {
    const saved = draftOf({ ...EMPTY, hero_picture: "live-ref" });
    const values = previewOf({ ...saved, tagline: "Hi", pictures: { ...saved.pictures, story: { file: "new-ref", name: "s.jpg", alt: "" } } }, takes(EMPTY));
    expect(values.settings["tagline"]).toBe("Hi");
    expect(Object.hasOwn(values.settings, "story_picture")).toBe(false);
    expect(Object.hasOwn(values.settings, "hero_picture")).toBe(false);
    const removed = previewOf({ ...saved, pictures: { ...saved.pictures, hero: { file: null, name: null, alt: "" } } }, takes(EMPTY));
    expect(removed.settings["hero_picture"]).toBeNull();
    expect(values.lists).toEqual({});
    expect(values.pictures).toBeUndefined();
  });

  it("carry the bytes of a picture chosen here while the draft still holds its upload", () => {
    const bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).buffer;
    const fresh = { story: { ref: "new-ref", picture: { type: "image/png" as const, bytes } } };
    const saved = draftOf(EMPTY);
    const chosen = { ...saved, pictures: { ...saved.pictures, story: { file: "new-ref", name: "s.png", alt: "The counter" } } };
    const values = previewOf(chosen, takes(EMPTY), fresh);
    expect(values.pictures).toEqual({ story_picture: { type: "image/png", bytes } });
    expect(Object.hasOwn(values.settings, "story_picture")).toBe(false);
    expect(values.settings["story_picture_alt"]).toBe("The counter");
    // Replaced by another upload, or taken away: its bytes no longer go.
    expect(previewOf({ ...chosen, pictures: { ...chosen.pictures, story: { file: "other-ref", name: "t.png", alt: "" } } }, takes(EMPTY), fresh).pictures).toBeUndefined();
    expect(previewOf({ ...chosen, pictures: { ...chosen.pictures, story: { file: null, name: null, alt: "" } } }, takes(EMPTY), fresh).pictures).toBeUndefined();
    // An install a release behind, without the column: none.
    expect(previewOf(chosen, new Set(["tagline"]), fresh).pictures).toBeUndefined();
  });
});
