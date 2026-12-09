// @vitest-environment jsdom
/**
 * A SERVED LOOK (plan 86 K2): a preview or throwaway server names one of the
 * shop's built-in looks in the customer `surface-config.json` (`look`), and
 * the shop wears it for that page load instead of the owner's choice:
 *
 *   - each of the shop's look ids is read from the config and worn (the page's
 *     `data-skin`, none for Outfitter);
 *   - an unknown id, a non-string or "" is ignored: the owner's choice stays;
 *   - nothing is stored: no setting written, nothing in local or session
 *     storage, and the next page load (nothing served) wears the choice again;
 *   - a preview tab's unsaved choice still wins over it.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "../../i18n/index.tsx";
import { resetCheckout } from "../checkout.ts";
import { ownerLookOf } from "../owner-look.ts";
import { setLeave, setOrderReader } from "../pay.ts";
import { readShop } from "../served.ts";
import ShopApp from "../ShopApp.tsx";
import { resetShop } from "../store.ts";
import { fakePort, type FakePort } from "../testing.ts";
import { servedLook, takeServedLook } from "./choose.ts";
import { SKIN_IDS, type SkinId } from "./ids.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let port: FakePort;
let root: Root | null = null;
let host: HTMLDivElement | null = null;

/** The customer config as a preview server serves it, with `look` as given. */
async function served(look: unknown) {
  const fetchImpl = (async (url: string) => {
    if (!String(url).endsWith("/apps/ecommerce-shop/customer/surface-config.json?pages=2")) return new Response(null, { status: 404 });
    return Response.json({ publishableKey: "pk_test", baseUrl: "http://shop.test", look });
  }) as typeof fetch;
  const read = await readShop({ baked: {}, base: "/apps/ecommerce-shop/customer/", origin: "http://shop.test", fetchImpl });
  if (read === null || read === "closed") throw new Error("no config read");
  return read;
}

/** The page loading as `bootShop` does it: the config's look taken, then the shop drawn over the owner's choice. */
async function load(look: unknown, chosen: SkinId | null): Promise<void> {
  takeServedLook((await served(look)).look);
  Object.assign(port.world.base.settings, { skin: chosen });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => {
    root!.render(
      <I18nProvider>
        <ShopApp />
      </I18nProvider>,
    );
  });
  for (let i = 0; i < 6; i += 1) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(350);
    });
  }
}

const worn = () => document.documentElement.dataset["skin"] ?? "northline";

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  window.scrollTo = () => {};
  window.matchMedia = ((query: string) => ({ matches: false, media: query, addEventListener: () => {}, removeEventListener: () => {} })) as unknown as typeof window.matchMedia;
  window.history.replaceState(null, "", "/");
  localStorage.clear();
  sessionStorage.clear();
  port = fakePort();
  resetShop(port);
  resetCheckout();
  setLeave(() => {});
  setOrderReader(null);
});

afterEach(async () => {
  await act(async () => root?.unmount());
  root = null;
  host?.remove();
  host = null;
  vi.useRealTimers();
  takeServedLook(undefined);
  localStorage.clear();
  sessionStorage.clear();
  delete document.documentElement.dataset["skin"];
});

describe("the served config's look", () => {
  for (const id of SKIN_IDS) {
    it(`wears ${id} when the config names it, over the owner's choice`, async () => {
      // The owner chose another look, so wearing the served one shows.
      const chosen: SkinId = id === "poster" ? "soft" : "poster";
      expect((await served(id)).look).toBe(id);
      await load(id, chosen);
      expect(worn()).toBe(id);
    });
  }

  it("ignores an unknown id, a non-string and an empty string: the owner's choice stays", async () => {
    for (const look of ["glitter", "Soft", 3, "", null, { id: "soft" }]) {
      expect((await served(look)).look, String(look)).toBeUndefined();
    }
    await load("glitter", "editorial");
    expect(worn()).toBe("editorial");
  });

  it("stores nothing: no setting, no storage, and the next load wears the choice again", async () => {
    const keptBefore = [...Object.entries(localStorage), ...Object.entries(sessionStorage)];
    expect(keptBefore).toEqual([]);
    await load("fieldkit", "soft");
    expect(worn()).toBe("fieldkit");
    // The owner's choice is untouched (the shop's door has no settings write at all).
    expect(port.world.base.settings.skin).toBe("soft");
    // Nothing the page kept for the tab or the browser names the served look.
    for (const store of [localStorage, sessionStorage]) {
      for (let i = 0; i < store.length; i += 1) {
        const key = store.key(i)!;
        expect(`${key}=${store.getItem(key)}`).not.toMatch(/fieldkit/i);
      }
    }
    // The next page load: a config with no look leaves nothing behind, and the choice is worn.
    await act(async () => root?.unmount());
    root = null;
    host?.remove();
    await load(undefined, "soft");
    expect(servedLook()).toBeNull();
    expect(worn()).toBe("soft");
  });

  it("stands in for the stored choice only: a preview tab's unsaved choice still wins", () => {
    takeServedLook("poster");
    const settings = { ...port.world.base.settings, skin: "soft" };
    expect(ownerLookOf(settings, null).skin).toBe("poster");
    expect(ownerLookOf(settings, { settings: { skin: "editorial" }, state: "shown" }).skin).toBe("editorial");
  });
});
