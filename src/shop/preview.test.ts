/**
 * THE SHOP AS A SKIN PREVIEW (`preview.ts`), OVER THE KIT'S HANDSHAKE: a tab
 * opened with a one-time number asks its opener, takes values only from it,
 * only from a trusted origin, only with its number, each through the same
 * check a saved row goes through; a tab with no number (a shopper's) is no
 * preview at all; "Make it live" asks the desk; the tab says what came of it.
 * A picture chosen and not live yet comes as its bytes (kit 1.2) and is shown
 * through an object URL in its column's place; bytes that are no picture, or
 * a column the shape doesn't take, are not.
 */
import type { PreviewWindow } from "@adminiumjs/skin-kit/preview";
import { afterEach, describe, expect, it } from "vitest";

import { ownerLookOf } from "./owner-look.ts";
import type { ShopSettings } from "./port.ts";
import { askMakeLive, previewed, previewNow, showPreview, startSkinPreview, stopPreview } from "./preview.ts";

const NONCE = "a".repeat(32);
const DESK = "https://admin.northline.example";
/** A PNG's first bytes, and a few more: what the kit's sniff takes for a picture. */
const png = (): ArrayBuffer => new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]).buffer;
/** The live shop's settings with a saved hero picture and none for the story. */
const LIVE = { look: { hero_picture_alt: "The saved hero" }, heroPictureUrl: "/files/hero.jpg", storyPictureUrl: null } as unknown as ShopSettings;

function tab(hash: string, opener = true) {
  const sent: { message: unknown; origin: string }[] = [];
  const listeners: ((event: MessageEvent) => void)[] = [];
  const openerWindow = { postMessage: (message: unknown, origin: string) => sent.push({ message, origin }) };
  const win: PreviewWindow = {
    location: { hash },
    opener: opener ? openerWindow : null,
    addEventListener: (_type, listener) => listeners.push(listener),
    removeEventListener: (_type, listener) => listeners.splice(listeners.indexOf(listener), 1),
  };
  const say = (data: unknown, origin = DESK, source: unknown = openerWindow) => {
    for (const listener of [...listeners]) listener({ data, origin, source } as MessageEvent);
  };
  return { win, sent, say };
}

afterEach(stopPreview);

describe("a skin preview tab", () => {
  it("is none at all without the number, or without the window that opened it", () => {
    expect(startSkinPreview([DESK], tab("").win, "")).toBe(false);
    expect(startSkinPreview([DESK], tab(`#look-preview=${NONCE}`, false).win, `#look-preview=${NONCE}`)).toBe(false);
    expect(previewNow()).toBeNull();
  });

  it("asks its opener, takes its values through the row's checks, and only from it", () => {
    const t = tab(`#look-preview=${NONCE}`);
    expect(startSkinPreview([DESK, "https://shop.northline.example"], t.win, t.win.location.hash)).toBe(true);
    expect(t.sent).toContainEqual({ message: { kind: "shop-skin-preview-ready", nonce: NONCE }, origin: DESK });
    // From another origin, another window, or with another number: nothing.
    t.say({ kind: "shop-skin-preview", nonce: NONCE, values: { settings: { tagline: "x" }, lists: {} } }, "https://evil.example");
    t.say({ kind: "shop-skin-preview", nonce: NONCE, values: { settings: { tagline: "x" }, lists: {} } }, DESK, {});
    t.say({ kind: "shop-skin-preview", nonce: "b".repeat(32), values: { settings: { tagline: "x" }, lists: {} } });
    expect(previewNow()).toBeNull();
    t.say({ kind: "shop-skin-preview", nonce: NONCE, values: { settings: { tagline: "Rain-ready", accent: "red;}", skin: "soft", style: "x" }, lists: {} } });
    expect(previewNow()).toEqual({ settings: { tagline: "Rain-ready", skin: "soft" }, state: "shown" });
    expect(previewed({ tagline: "Live line", accent: "#123456" }, previewNow())).toEqual({ tagline: "Rain-ready", accent: "#123456", skin: "soft" });
  });

  it("asks the desk to make it live, and says what came of it", () => {
    const t = tab(`#look-preview=${NONCE}`);
    startSkinPreview([DESK], t.win, t.win.location.hash);
    t.say({ kind: "shop-skin-preview", nonce: NONCE, values: { settings: { tagline: "Hi" }, lists: {} } });
    askMakeLive();
    expect(previewNow()?.state).toBe("saving");
    expect(t.sent).toContainEqual({ message: { kind: "shop-skin-preview-live", nonce: NONCE }, origin: DESK });
    t.say({ kind: "shop-skin-preview-saved", nonce: NONCE, ok: true });
    expect(previewNow()?.state).toBe("live");
  });
});

describe("an unsaved picture in a preview tab", () => {
  it("is shown from its bytes, through an object URL, where the saved one would be", () => {
    const t = tab(`#look-preview=${NONCE}`);
    startSkinPreview([DESK], t.win, t.win.location.hash);
    t.say({
      kind: "shop-skin-preview",
      nonce: NONCE,
      values: { settings: { story_picture_alt: "The counter on Kearney Street" }, lists: {}, pictures: { story_picture: { type: "image/png", bytes: png() }, logo: { type: "image/png", bytes: png() } } },
    });
    const url = previewNow()?.pictures?.["story_picture"];
    expect(url).toMatch(/^blob:/);
    // Only the columns the shape takes: no logo column is carried.
    expect(Object.keys(previewNow()?.pictures ?? {})).toEqual(["story_picture"]);
    const look = ownerLookOf(LIVE, previewNow());
    expect(look.storyPicture).toEqual({ url, alt: "The counter on Kearney Street" });
    // The saved hero is left as it is.
    expect(look.heroPicture).toEqual({ url: "/files/hero.jpg", alt: "The saved hero" });
  });

  it("is not shown when its bytes are no picture, or say another type than they are", () => {
    const t = tab(`#look-preview=${NONCE}`);
    startSkinPreview([DESK], t.win, t.win.location.hash);
    const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>').buffer;
    t.say({ kind: "shop-skin-preview", nonce: NONCE, values: { settings: { tagline: "Hi" }, lists: {}, pictures: { hero_picture: { type: "image/png", bytes: svg } } } });
    t.say({ kind: "shop-skin-preview", nonce: NONCE, values: { settings: { tagline: "Hi" }, lists: {}, pictures: { hero_picture: { type: "image/jpeg", bytes: png() } } } });
    expect(previewNow()).toBeNull();
    expect(ownerLookOf(LIVE, previewNow()).heroPicture).toEqual({ url: "/files/hero.jpg", alt: "The saved hero" });
  });

  it("is dropped with the next values that don't carry it", () => {
    const t = tab(`#look-preview=${NONCE}`);
    startSkinPreview([DESK], t.win, t.win.location.hash);
    t.say({ kind: "shop-skin-preview", nonce: NONCE, values: { settings: {}, lists: {}, pictures: { hero_picture: { type: "image/png", bytes: png() } } } });
    expect(ownerLookOf(LIVE, previewNow()).heroPicture?.url).toMatch(/^blob:/);
    // Taken away in the pane: the column comes as null and no bytes, and the hero is gone.
    t.say({ kind: "shop-skin-preview", nonce: NONCE, values: { settings: { hero_picture: null }, lists: {} } });
    expect(previewNow()?.pictures).toBeUndefined();
    expect(ownerLookOf(LIVE, previewNow()).heroPicture).toBeNull();
  });

  it("is shown in the demo's own preview too, from the same bytes", () => {
    showPreview({ hero_picture_alt: "A shell on a line" }, null, { hero_picture: { type: "image/png", bytes: png() }, story_picture: { type: "image/webp", bytes: png() } });
    // The story's bytes are no WebP: left as saved.
    expect(Object.keys(previewNow()?.pictures ?? {})).toEqual(["hero_picture"]);
    expect(ownerLookOf(LIVE, previewNow()).heroPicture).toEqual({ url: expect.stringMatching(/^blob:/), alt: "A shell on a line" });
  });
});
