/**
 * THE SHOP AS A SKIN PREVIEW (`preview.ts`), OVER THE KIT'S HANDSHAKE: a tab
 * opened with a one-time number asks its opener, takes values only from it,
 * only from a trusted origin, only with its number, each through the same
 * check a saved row goes through; a tab with no number (a shopper's) is no
 * preview at all; "Make it live" asks the desk; the tab says what came of it.
 */
import type { PreviewWindow } from "@adminiumjs/skin-kit/preview";
import { afterEach, describe, expect, it } from "vitest";

import { askMakeLive, previewed, previewNow, startSkinPreview, stopPreview } from "./preview.ts";

const NONCE = "a".repeat(32);
const DESK = "https://admin.northline.example";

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
