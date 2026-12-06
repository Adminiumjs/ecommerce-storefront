/**
 * THE SHOP AS THE OWNER'S SKIN PREVIEW: the unsaved skin and theme over the
 * live shop, in a tab the desk's Skin pane opened, marked "Preview: not live"
 * (`PreviewBand.tsx`).
 *
 * How the values get here, and why no shopper ever sees them, is the skin
 * kit's handshake (`@adminiumjs/skin-kit/preview`): the tab is opened at the
 * shop's own address with a one-time number in its fragment (never sent to a
 * server, never a query string on the live address), asks the window that
 * opened it, and takes values only from that window, only from an origin the
 * served config trusts (the shop's own and the Adminium it talks to), only
 * with its number. Each value goes through the same check a saved row does
 * (`theme.ts` `PREVIEW_SHAPE`); the shop then reads them exactly as it reads
 * the saved row (`previewed`), so a preview can draw nothing a saved skin
 * could not. Nothing is stored or sent: reloading asks again, and a shopper
 * opening the same address has no opener and sees the live shop.
 *
 * Started on the customer side only, and never inside a frame (the dashboard
 * frames the desk, never a preview). "Make it live" in the tab asks the
 * desk's pane to save, as its own button does, and the tab says what came of
 * it.
 */
import { startPreview, type PreviewTab, type PreviewWindow } from "@adminiumjs/skin-kit/preview";
import { useSyncExternalStore } from "react";

import { PREVIEW_SHAPE } from "./theme.ts";

export interface Preview {
  /** The unsaved columns, each checked. */
  settings: Readonly<Record<string, string | boolean | null>>;
  state: "shown" | "saving" | "live" | "failed";
}

let current: Preview | null = null;
let tab: PreviewTab | null = null;
/** The demo's preview, in the page itself (the desk's pane on the same page): its own "Make it live" and "Close preview". */
let local: { makeLive: () => Promise<boolean>; close: () => void } | null = null;
const listeners = new Set<() => void>();

function set(next: Preview | null): void {
  current = next;
  for (const listener of listeners) listener();
}

export const subscribePreview = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** The preview this tab shows now, or null for the live shop. */
export const previewNow = (): Preview | null => current;

/** The preview this tab shows, or null for the live shop. */
export const usePreview = (): Preview | null => useSyncExternalStore(subscribePreview, previewNow, previewNow);

/** The fragment as the page opened: the shop's router rewrites the address, and the preview must outlive that. */
const OPENED_WITH = typeof window === "undefined" ? "" : window.location.hash;

/**
 * Listen for the pane's values when this tab is a preview it opened; nothing at all otherwise. `origins` are the
 * shop's own and the Adminium's it talks to, from the served config, never from the address.
 */
export function startSkinPreview(origins: readonly string[], win?: PreviewWindow, hash: string = win === undefined ? OPENED_WITH : win.location.hash): boolean {
  tab?.stop();
  tab = startPreview(
    PREVIEW_SHAPE,
    {
      origins,
      onValues: (values) => set({ settings: values.settings, state: current?.state === "saving" ? "saving" : "shown" }),
      onSaved: (ok) => {
        if (current !== null) set({ ...current, state: ok ? "live" : "failed" });
      },
    },
    win,
    hash,
  );
  return tab !== null;
}

/** "Make it live": the desk's pane saves the values as its own button does, and says so. */
export function askMakeLive(): void {
  if (current === null) return;
  if (local !== null) {
    set({ ...current, state: "saving" });
    void local.makeLive().then(
      (ok) => current !== null && set({ ...current, state: ok ? "live" : "failed" }),
      () => current !== null && set({ ...current, state: "failed" }),
    );
    return;
  }
  if (tab === null) return;
  set({ ...current, state: "saving" });
  tab.askLive();
}

/** "Close preview": the tab closes; in the demo, back to the desk's pane. */
export function closePreview(): void {
  if (local !== null) local.close();
  else window.close();
}

/** The live shop again (the demo's "Close preview", and tests). */
export function stopPreview(): void {
  tab?.stop();
  tab = null;
  local = null;
  set(null);
}

/**
 * The demo, and tests: show a preview's values, read through the same checks as the handshake's, with the demo's own
 * "Make it live" and "Close preview".
 */
export function showPreview(settings: Preview["settings"], here: { makeLive: () => Promise<boolean>; close: () => void } | null = null): void {
  local = here;
  const checked = Object.fromEntries(Object.entries(settings).filter(([column, value]) => PREVIEW_SHAPE.columns[column]?.(value) === true));
  set({ settings: checked, state: "shown" });
}

/** The settings row with a preview's checked values over it: what the shop reads while it is a preview. */
export function previewed(row: Readonly<Record<string, unknown>>, preview: Preview | null): Record<string, unknown> {
  return preview === null ? { ...row } : { ...row, ...preview.settings };
}
