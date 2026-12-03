// @vitest-environment jsdom
/**
 * WHAT SKIN CONTRACT 1.1 ADDS, AS A SKIN MEETS IT.
 *
 * `freeFrom`: the header and the announcement are given the home zone's
 * shipping offer's "free from" amount, as money in the shopper's language,
 * or null when that offer has none. What this holds:
 *
 *   - a skin package written for 1.1 may draw it under `when`, and one that
 *     reads it is refused by contract 1.0 (the figure is new in 1.1);
 *   - a skin draws the shop's own figure, in the app's mono face, so changing
 *     the offer changes the line; with no free-from amount the line is gone;
 *   - Northline itself draws the owner's words alone, as before.
 *
 * Wide home sections: the home page is marked `data-wide-home` while a skin
 * written for 1.1 or later is worn, and `shop.css` then draws its hero and
 * story across the page (measured in a real browser by the skins contract).
 * A 1.0 skin, and the shop's own look, keep the inset.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { validateSkin, type SkinContract, type SkinPackage } from "@adminiumjs/skin-kit";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "../../i18n/index.tsx";
import ShopApp from "../ShopApp.tsx";
import { resetShop } from "../store.ts";
import { fakePort, type FakePort } from "../testing.ts";
import { CONTRACT, SKIN } from "./kit.tsx";
import { checkTarget } from "./routes.ts";

/** The kit's loader, held: a test wears a checked package as the kit's start-up would after loading it (jsdom adopts no sheet). */
const loader = vi.hoisted(() => ({ outcome: null as unknown }));
vi.mock("@adminiumjs/skin-kit/loader", async (original) => ({
  ...(await original<typeof import("@adminiumjs/skin-kit/loader")>()),
  loadSkin: () => Promise.resolve(loader.outcome),
  applySkin: () => () => undefined,
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Json = Record<string, unknown>;
const root = join(__dirname, "..", "..", "..");
const read = (path: string): Json => JSON.parse(readFileSync(join(root, path), "utf8")) as Json;

/** Fernlight as it is: a skin written for contract 1.0. */
const fernlight = (): Json => read("skins/fernlight/skin.json");

/** Fernlight, asking for 1.1 and drawing "Free shipping from {freeFrom}" in its announcement, under `when`. */
function freeFromSkin(): Json {
  const skin = read("skins/fernlight/skin.json");
  skin["of"] = { app: "ecommerce-shop", contract: "1.1" };
  const words = skin["words"] as Record<string, Record<string, string>>;
  words["en"] = { ...words["en"], freeShipping: "Free shipping from " };
  words["ar"] = { ...words["ar"], freeShipping: "شحن مجاني من " };
  const announcement = (skin["slots"] as Json)["announcement"] as { c: unknown[] };
  announcement.c.push({ t: "text", inline: true, when: "freeFrom", cls: "free", text: "{w.freeShipping}{freeFrom}" });
  return skin;
}

const files = (read("skins/fernlight/manifest.json") as { addOn: { skin: { assets: string[] } } }).addOn.skin.assets;

let port: FakePort;
let rootEl: Root | null = null;
let host: HTMLDivElement | null = null;

async function mount(): Promise<void> {
  localStorage.setItem("northline-locale", "en-US");
  window.matchMedia = ((query: string) => ({ matches: false, media: query, addEventListener: () => {}, removeEventListener: () => {} })) as unknown as typeof window.matchMedia;
  host = document.createElement("div");
  document.body.append(host);
  rootEl = createRoot(host);
  await act(async () => {
    rootEl!.render(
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

/** Wear a checked skin package, as the kit's start-up does after loading it. */
async function wear(skin: SkinPackage): Promise<void> {
  const loaded = { config: { key: "local-free-skin", version: "1.0.0", contract: "1.1", kit: "1.0", base: "/skin/", files: {}, data: { path: "skin.json", integrity: "" } }, skin, tokens: {}, sheet: null, report: { css: [], problems: [] } };
  loader.outcome = { loaded };
  await SKIN.boot({ held: true });
}

const announce = () => {
  port.world.base.settings.announcement = { on: true, text: "Thank you for shopping with us", link: checkTarget(null) };
};
const line = () => document.querySelector('[data-slot="announcement"]');

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  window.history.replaceState(null, "", "/");
  port = fakePort();
  resetShop(port);
});

afterEach(() => {
  act(() => rootEl?.unmount());
  rootEl = null;
  host?.remove();
  SKIN.drop();
  vi.useRealTimers();
  localStorage.clear();
});

describe("freeFrom in the skin contract", () => {
  it("is an optional figure on the header and the announcement, new in 1.1", () => {
    expect(Number(CONTRACT.contract.split(".")[1])).toBeGreaterThanOrEqual(1);
    for (const slot of ["header", "announcement"]) expect(CONTRACT.slots[slot]?.props["freeFrom"], slot).toEqual({ kind: "figure", optional: true });
    const old = read("skin-contracts/1.0.json") as unknown as SkinContract;
    expect(old.slots["announcement"]?.props["freeFrom"]).toBeUndefined();
  });

  it("lets a 1.1 skin draw it under `when`, and refuses that skin on a 1.0 shop", () => {
    expect(validateSkin(freeFromSkin(), CONTRACT, { files }).problems).toEqual([]);
    const old = read("skin-contracts/1.0.json") as unknown as SkinContract;
    expect(validateSkin(freeFromSkin(), old, { files }).problems.length).toBeGreaterThan(0);
  });
});

describe("freeFrom drawn by a shop's own skin", () => {
  it("draws the home zone's free-from amount as the shop's figure", async () => {
    announce();
    const checked = validateSkin(freeFromSkin(), CONTRACT, { files });
    await wear(checked.skin!);
    await mount();
    expect(line()?.querySelector("[data-kit-slot]")).not.toBeNull();
    const free = line()!.querySelector(".sk-announcement-free");
    // The sample shop is in Oregon: Standard to the contiguous zone is free from $100.00.
    expect(free?.textContent).toBe("Free shipping from $100.00");
    expect(free?.querySelector(".kit-figure")?.textContent).toBe("$100.00");
  });

  it("follows the offer: a new amount is drawn, and none draws no line", async () => {
    announce();
    const standard = port.world.base.offers.find((o) => o.serviceId === 1 && o.zoneId === 1)!;
    standard.freeFrom = "75.00";
    await wear(validateSkin(freeFromSkin(), CONTRACT, { files }).skin!);
    await mount();
    expect(line()!.querySelector(".sk-announcement-free")?.textContent).toBe("Free shipping from $75.00");
    act(() => rootEl?.unmount());
    host?.remove();

    port = fakePort();
    resetShop(port);
    announce();
    port.world.base.offers.find((o) => o.serviceId === 1 && o.zoneId === 1)!.freeFrom = null;
    await mount();
    expect(line()?.querySelector("[data-kit-slot]")).not.toBeNull();
    expect(line()!.querySelector(".sk-announcement-free")).toBeNull();
    expect(line()!.textContent).toContain("Thank you for shopping with us");
  });

  it("leaves Northline's own line as the owner's words alone", async () => {
    announce();
    await mount();
    expect(line()!.querySelector(".nl-announce")?.textContent).toBe("Thank you for shopping with us");
  });
});

describe("wide home sections", () => {
  const wide = () => document.querySelector("main#main")?.hasAttribute("data-wide-home") ?? null;

  it("marks the home page while a skin for 1.1 is worn", async () => {
    await wear(validateSkin(freeFromSkin(), CONTRACT, { files }).skin!);
    await mount();
    expect(wide()).toBe(true);
    expect(document.querySelector('[data-slot="home.hero"] > [data-kit-slot]')).not.toBeNull();
  });

  it("leaves a 1.0 skin, and the shop's own look, inset", async () => {
    await wear(validateSkin(fernlight(), CONTRACT, { files }).skin!);
    await mount();
    expect(wide()).toBe(false);
    act(() => rootEl?.unmount());
    host?.remove();
    SKIN.drop();
    port = fakePort();
    resetShop(port);
    await mount();
    expect(wide()).toBe(false);
  });
});
