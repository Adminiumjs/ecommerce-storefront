// @vitest-environment jsdom
/** The skin switch: which built-in skin is worn, and which drawing a slot gets. */
import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it } from "vitest";

import { I18nProvider } from "../../i18n/index.tsx";
import { SKIN_TABLE_LABELS } from "./testing.ts";
import { isSkinId, SKIN_IDS, skinFor, skinOf, WornSkin } from "./index.ts";
import CONTRACT from "../../../public/skin-contract.json";
import { Slot } from "../skin/slot.tsx";

describe("skinOf", () => {
  it("wears the owner's choice, and Outfitter for none or an unknown one", () => {
    expect(skinOf("soft", "", false)).toBe("soft");
    expect(skinOf(null, "", false)).toBe("northline");
    expect(skinOf("glitter", "", false)).toBe("northline");
  });

  it("takes the demo's ?skin= over the choice, only in the demo", () => {
    expect(skinOf("soft", "?skin=poster", true)).toBe("poster");
    expect(skinOf("soft", "?skin=poster", false)).toBe("soft");
    // `off` is the kit's (it takes a skin package off), never a built-in skin.
    expect(skinOf("soft", "?skin=off", true)).toBe("soft");
  });

  it("knows every skin by id, Outfitter first", () => {
    expect(SKIN_IDS[0]).toBe("northline");
    for (const id of SKIN_IDS) expect(isSkinId(id)).toBe(true);
    expect(isSkinId("Northline")).toBe(false);
  });

  it("names every skin in the settings' choice list", () => {
    expect(Object.keys(SKIN_TABLE_LABELS())).toEqual([...SKIN_IDS]);
  });
});

describe("a slot's drawing", () => {
  const page = { title: "About us", body: [{ p: [{ text: "We make gear." }] }], changed: null, sections: [], toc: false, t: {} };

  it("is Outfitter's while the worn skin draws nothing of its own", () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    for (const id of SKIN_IDS) {
      if (skinFor(id).drawings["page.text"] !== undefined) continue;
      const host = document.createElement("div");
      document.body.append(host);
      const root = createRoot(host);
      act(() =>
        root.render(
          <I18nProvider>
            <WornSkin.Provider value={id}>
              <Slot id="page.text" props={page} />
            </WornSkin.Provider>
          </I18nProvider>,
        ),
      );
      expect(host.querySelector('[data-slot="page.text"] h1')?.textContent).toBe("About us");
      act(() => root.unmount());
      host.remove();
    }
  });
});

describe("a page's title (contract 1.5, heading: 1)", () => {
  /** Each slot whose title the contract names a level-1 heading, with props that draw it. */
  const TITLED = [
    { slot: "home.hero", prop: "title", props: { title: "Rain-ready gear", sub: null, logo: null, picture: null, cta: { label: "Shop all", to: "shop" }, figure: null, t: {} } },
    { slot: "page.text", prop: "title", props: { title: "About us", body: [{ p: [{ text: "We make gear." }] }], changed: null, sections: [], toc: false, t: {} } },
    { slot: "product.info", prop: "name", props: { name: "Ridge Shell", category: null, price: "$180.00", sku: null, blurb: null, promises: [], priceNote: null, t: {} } },
  ] as const;

  it("is the slot's one level-1 heading, holding the title alone, in every built-in skin", () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const slots = (CONTRACT as unknown as { slots: Record<string, { props: Record<string, { heading?: number }> }> }).slots;
    for (const { slot, prop, props } of TITLED) {
      expect(slots[slot]?.props[prop]?.heading, slot).toBe(1);
      for (const id of SKIN_IDS) {
        const host = document.createElement("div");
        document.body.append(host);
        const root = createRoot(host);
        act(() =>
          root.render(
            <I18nProvider>
              <WornSkin.Provider value={id}>
                <Slot id={slot} props={props as never} />
              </WornSkin.Provider>
            </I18nProvider>,
          ),
        );
        const h1s = [...host.querySelectorAll(`[data-slot="${slot}"] h1`)];
        expect(h1s.map((h) => h.textContent?.trim()), `${id} ${slot}`).toEqual([(props as Record<string, unknown>)[prop]]);
        act(() => root.unmount());
        host.remove();
      }
    }
  });
});
