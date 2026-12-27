/**
 * The shop's start: find the Adminium it talks to, open its door, and draw
 * the shop. A build with nowhere to reach says so and stops; it never shows
 * invented rows.
 *
 * The website's demo builds its own door over a Northline held in the page
 * and mounts `ShopApp` the same way (`../demo/`): the seam is `useShop`'s
 * `port`, which any `ShopPort` fills.
 */
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { Catch } from "../Catch.tsx";
import { I18nProvider, preloadChangedWords } from "../i18n/index.tsx";
import { AdminiumShop } from "./door.ts";
import type { ShopPort } from "./port.ts";
import { readShop, resolveShop } from "./served.ts";
import { takeServedLook } from "./looks/choose.ts";
import { startSkinPreview } from "./preview.ts";
import { bootSkin } from "./skin/kit.tsx";
import ShopApp from "./ShopApp.tsx";
import { useShop } from "./store.ts";

function notConnected(mount: HTMLElement): void {
  mount.innerHTML = "";
  const box = document.createElement("div");
  box.setAttribute("role", "alert");
  box.className = "nl-unconnected";
  const h = document.createElement("h1");
  h.textContent = "This shop is not connected";
  const p = document.createElement("p");
  p.textContent = "It needs a key bound to it in Adminium (or VITE_ADMINIUM_PUBLISHABLE_KEY and VITE_ADMINIUM_API_BASE_URL baked into a build of its own).";
  box.append(h, p);
  mount.append(box);
}

/** Draw the shop over a door: Adminium's, or any other `ShopPort` (the demo's). */
export function mountShop(mount: HTMLElement, port: ShopPort): void {
  useShop.setState({ port });
  createRoot(mount).render(
    <StrictMode>
      <I18nProvider>
        <Catch>
          <ShopApp />
        </Catch>
      </I18nProvider>
    </StrictMode>,
  );
}

export async function bootShop(mount: HTMLElement): Promise<void> {
  const served = await readShop();
  if (served === null) {
    notConnected(mount);
    return;
  }
  // The words people changed in Adminium for the language the shop opens in, before the first frame (none asked
  // when the config names no folder).
  await preloadChangedWords();
  // Adminium closed this surface (its key was taken back, or its domain names a surface that is gone): the shop
  // says so to the shopper, in their language, with nothing else to read.
  if (served === "closed") {
    useShop.setState({ gate: "closed", loading: "ok" });
    createRoot(mount).render(
      <StrictMode>
        <I18nProvider>
          <Catch>
            <ShopApp />
          </Catch>
        </I18nProvider>
      </StrictMode>,
    );
    return;
  }
  // A preview or throwaway server's built-in look, worn for this page load only (stored nowhere); a package draws over it.
  takeServedLook(served.look);
  // This install's own skin, within its budget or not at all; the shop draws Northline meanwhile and never swaps in late (D16).
  await bootSkin(served.skin, async () => (await resolveShop())?.skin);
  // A tab the desk's Skin pane opened as a preview: its unsaved values, from the shop's own origin or the Adminium the
  // served config names, never from the address. Never inside a frame; nothing at all for any other tab.
  if (window.top === window) startSkinPreview([...new Set([window.location.origin, new URL(served.baseUrl, window.location.href).origin])]);
  mountShop(mount, new AdminiumShop(served));
}
