// @vitest-environment jsdom
/** The skin switch: which built-in skin is worn, and which drawing a slot gets. */
import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it } from "vitest";

import { I18nProvider } from "../../i18n/index.tsx";
import { SKIN_TABLE_LABELS } from "./testing.ts";
import { isSkinId, SKIN_IDS, skinFor, skinOf, WornSkin } from "./index.ts";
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
