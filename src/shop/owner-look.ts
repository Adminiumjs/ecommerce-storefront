/**
 * THE OWNER'S LOOK AS THE SHOP DRAWS IT: the settings row's theme layer
 * (`theme.ts`), with a skin preview's unsaved values over it while this tab
 * is one (`preview.ts`), read once for every slot point and the page's hold.
 *
 * With nothing set (every column empty, as the demo's row has them), every
 * part below is empty and the shop draws exactly as it did before the theme
 * layer: no tagline, the shop's own order of sections, the announcement as
 * Settings words it, no contact lines or own links, no pictures, no sheet.
 */
import type { OwnerTheme } from "@adminiumjs/skin-kit";
import { useMemo } from "react";

import type { ShopSettings } from "./port.ts";
import { servedLook } from "./looks/choose.ts";
import { previewed, usePreview, type Preview } from "./preview.ts";
import type { ContactLine, Image, OwnLink } from "./skin/props.ts";
import { useShop } from "./store.ts";
import { announcementOf, contactLinesOf, ownerThemeOf, ownLinksOf, pictureAltOf, shownSections, taglineOf, type Announcement, type HomeSection } from "./theme.ts";

export interface OwnerLook {
  /**
   * The built-in skin the owner chose (a preview's while this tab is one), as typed. A served config's `look` (a
   * preview or throwaway server's) stands in for the stored choice for this page load; a preview tab's still wins.
   */
  skin: string | null;
  theme: OwnerTheme;
  tagline: string | null;
  /** The home page's sections a shopper sees, top to bottom. */
  sections: HomeSection[];
  announcement: Announcement | null;
  contact: ContactLine[];
  links: OwnLink[];
  heroPicture: Image;
  storyPicture: Image;
}

const has = (preview: Preview | null, column: string): boolean => preview !== null && Object.hasOwn(preview.settings, column);

/** The owner's look from the shop's settings and a preview's values over them. */
export function ownerLookOf(settings: ShopSettings | null, preview: Preview | null): OwnerLook {
  const row = previewed(settings?.look ?? {}, preview);
  // The announcement as Settings reads it (on, its words, its checked link), the link's words beside it.
  const said = settings?.announcement ?? { on: false, text: null, link: null };
  const announcement = announcementOf({
    announcement_on: has(preview, "announcement_on") ? row["announcement_on"] : said.on,
    announcement_text: has(preview, "announcement_text") ? row["announcement_text"] : said.text,
    announcement_link: has(preview, "announcement_link") ? row["announcement_link"] : said.link,
    announcement_link_label: row["announcement_link_label"],
  });
  // A picture a preview takes away is gone; a new one, not live yet, is shown from its bytes (the tab's object URL).
  const picture = (slot: "hero" | "story", url: string | null): Image => {
    const column = `${slot}_picture`;
    const unsaved = preview?.pictures?.[column];
    if (unsaved !== undefined) return { url: unsaved, alt: pictureAltOf(row, slot) ?? "" };
    if (url === null || (has(preview, column) && preview!.settings[column] === null)) return null;
    return { url, alt: pictureAltOf(row, slot) ?? "" };
  };
  return {
    skin: has(preview, "skin") ? ((row["skin"] as string | null) ?? null) : (servedLook() ?? settings?.skin ?? null),
    theme: ownerThemeOf(row),
    tagline: taglineOf(row),
    sections: shownSections(row["home_sections"]),
    announcement,
    contact: contactLinesOf(row["footer_contact"]),
    links: ownLinksOf(row["footer_links"]),
    heroPicture: picture("hero", settings?.heroPictureUrl ?? null),
    storyPicture: picture("story", settings?.storyPictureUrl ?? null),
  };
}

/** The owner's look, the same object while neither the settings nor the preview change. */
export function useOwnerLook(): OwnerLook {
  const settings = useShop((s) => s.base?.settings ?? null);
  const preview = usePreview();
  return useMemo(() => ownerLookOf(settings, preview), [settings, preview]);
}
