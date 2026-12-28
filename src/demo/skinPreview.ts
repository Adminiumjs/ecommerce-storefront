/**
 * The demo's skin preview and the owner's theme, both on the one page: the
 * desk's Skin pane and the shop are drawn by the same page, so Preview shows
 * the unsaved skin on the demo's own shop (marked "Preview: not live", the
 * band's "Make it live" saving it as the pane's own button does), and "Close
 * preview" goes back to the pane. A real shop's pane opens the shop in a tab
 * of its own instead (`../shop/preview.ts`).
 *
 * `OWNER_THEME` is a theme an owner might set in the pane, for the card's
 * shortcuts and the visual run: a line under the name, a green accent and a
 * warm page, a serif for headings, round corners, the promises hidden, the
 * announcement with its own link words, the footer's contact lines and an
 * Instagram link, and two of the sample's pictures as the owner's own (in the demo a picture column holds its address).
 *
 * DEMO BUILD ONLY — nothing in a real build imports it.
 */
import type { PreviewValues } from "@adminiumjs/skin-kit/preview";

import { go as deskGo } from "../desk/store.ts";
import { showPreview, stopPreview } from "../shop/preview.ts";
import { goView, loadShop } from "../shop/store.ts";
import { demoAdminium } from "./adminium.ts";
import { photoUrl } from "./photos.ts";
import { setPersona } from "./shortcuts.ts";

/** The owner's theme the demo shows: what the Skin pane would write. */
export const OWNER_THEME: Readonly<Record<string, string | boolean | null>> = {
  tagline: "Rain-ready gear from Portland",
  accent: "#2f6f4f",
  page_bg: "#f3efe6",
  heading_face: "serif",
  shape: "round",
  home_sections: "hero,featured,new,categories,story,-benefits",
  announcement_on: true,
  announcement_text: "Autumn shells are in: rain-ready, packable, made to last.",
  announcement_link: "category:clothing",
  announcement_link_label: "See the shells",
  footer_contact: "1400 NW Kearney St, Suite 210, Portland\nhello@northline.example",
  footer_links: "Instagram https://instagram.com/northline.example\nMastodon https://mastodon.social/@northline",
  hero_picture: photoUrl("ember-2-2"),
  hero_picture_alt: "An orange tent beside a lake in the mist",
  story_picture: photoUrl("fir-fleece--sand-2"),
  story_picture_alt: "Hands packing a fleece into a box at the shop's counter",
};

/** The owner's theme made live on the demo's settings row, and the shop drawn in it. */
export async function dressInOwnerTheme(): Promise<void> {
  const w = demoAdminium().world;
  w.update("settings", w.settings().id, { ...OWNER_THEME });
  w.changed();
  await setPersona("shopper");
  goView("home");
  await loadShop();
}

/** The Skin pane's Preview in the demo: its values over the demo's own shop, with the band's own buttons. */
export function previewHere(values: PreviewValues, makeLive: () => Promise<boolean>): void {
  showPreview(
    values.settings,
    {
      makeLive: async () => {
        const ok = await makeLive();
        // The shop reads its settings again: what was made live is what it now shows.
        if (ok) await loadShop();
        return ok;
      },
      close: () => {
        stopPreview();
        void setPersona("desk").then(() => deskGo("skin"));
      },
    },
    // A picture chosen in the pane and not live yet: its bytes, shown as the tab would show them.
    values.pictures,
  );
  void setPersona("shopper").then(() => goView("home"));
}

/** The card's "Preview an unsaved skin": the owner's theme, unsaved, over the shop as Preview shows it. */
export async function previewOwnerTheme(): Promise<void> {
  const { hero_picture: _h, story_picture: _s, ...values } = OWNER_THEME;
  previewHere({ settings: { ...values, skin: null }, lists: {} }, async () => {
    const w = demoAdminium().world;
    w.update("settings", w.settings().id, { ...values });
    w.changed();
    return true;
  });
  await loadShop();
}
