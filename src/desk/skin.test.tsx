/**
 * @vitest-environment jsdom
 *
 * THE DESK'S SKIN PANE (`screens/Skin.tsx`), MOUNTED WHOLE ON THE STAND-IN
 * DOOR: the bar says what is live and what is not yet; every field marks the
 * pane changed; a field that can't be saved keeps "Make it live" off and is
 * named; a colour the shop would move is said ("Shown as …"); a section moves
 * from the keyboard with the focus following; "Make it live" writes only
 * what changed; an install a release behind is asked to update; the skin
 * package and the Landing pages are named; the pane in Adminium's sidebar
 * names its right (`requires`); and the screen is swept by axe, as the
 * desk's own screens are.
 */
import axe from "axe-core";
import { act } from "react";
import { afterEach, describe, expect, it } from "vitest";

import { buildSurfaceJson } from "@adminiumjs/app-kit/vite";
import { MESSAGES } from "../i18n/messages/index.ts";
import { APP_KEY, APP_LABEL_KEY, SURFACE_NAV } from "../surface-nav.ts";
import { LOOK_COLUMNS } from "../shop/theme.ts";
import type { DeskData, SkinPackage, StaffLandingPages } from "./door.ts";
import { DESK_NAV } from "./nav.ts";
import { FakeDoor } from "./testing/fakeDoor.ts";
import { $, $$, button, clickEl, mount, press, settle, type, unmount } from "./testing/mount.tsx";
import type { Row } from "./wire.ts";

const AXE: axe.RunOptions = {
  runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] },
  rules: { "color-contrast": { enabled: false }, "target-size": { enabled: false }, "page-has-heading-one": { enabled: false }, region: { enabled: false } },
};

/** A door whose settings row has the pane's columns, its writes kept on the row, its package and pages as given. */
class SkinDoor extends FakeDoor {
  pages: StaffLandingPages = { addOns: [], pages: [] };
  pkg: SkinPackage | null = null;
  studio = false;
  constructor(role: "owner" | "manager" | "packer" = "owner", settings: Partial<Row> = {}, columns = true) {
    super(role);
    const look = columns ? Object.fromEntries(LOOK_COLUMNS.map((c) => [c, null])) : {};
    this.data = { ...this.data, settings: { ...this.data.settings!, ...look, announcement_on: false, ...settings } } as DeskData;
  }
  override async saveSettings(settings: Row, values: Record<string, unknown>): Promise<Row> {
    const row = await super.saveSettings(settings, values);
    Object.assign(this.data.settings!, values);
    return row;
  }
  async landingPages(): Promise<StaffLandingPages> {
    return this.pages;
  }
  async skinPackage(): Promise<SkinPackage | null> {
    return this.pkg;
  }
  async mayOpenStudioSkins(): Promise<boolean> {
    return this.studio;
  }
  shopAt: string | null = null;
  customerAddress(): string | null {
    return this.shopAt;
  }
}

afterEach(unmount);

async function sweep(): Promise<string[]> {
  await settle();
  const result = await axe.run(document.body, AXE);
  return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(", ")}`);
}

const bar = () => ($("#sk-bar-line")?.textContent ?? "").trim();
const makeLive = () => button("Make it live")!;
const input = (selector: string) => $(selector) as HTMLInputElement;

describe("the Skin pane", () => {
  it("says everything is live while nothing changed, with Make it live off, and passes axe", async () => {
    await mount(new SkinDoor(), { view: "skin" });
    expect($("h1")?.textContent).toBe("Skin");
    expect(bar()).toBe("Live: Outfitter. Nothing changed.");
    expect(makeLive().disabled).toBe(true);
    // Five skins, Outfitter picked and marked live.
    expect($$(".sk-thumb").length).toBe(5);
    expect(($$("input[name=sk-pick]") as HTMLInputElement[]).filter((r) => r.checked).map((r) => r.closest("label")?.textContent)).toEqual([expect.stringContaining("Outfitter")]);
    expect(await sweep()).toEqual([]);
  });

  it("marks every field as a change, names a colour it can't save, and keeps Make it live off", async () => {
    const door = new SkinDoor();
    await mount(door, { view: "skin" });
    await type(input("#sk-tag"), "Rain-ready gear");
    expect(bar()).toBe("Not live yet: tagline. Customers see Outfitter.");
    expect(makeLive().disabled).toBe(false);
    await type(input("#sk-c-bg-light"), "beige");
    expect(bar()).toBe("Can't be made live until these are fixed: Page background, light.");
    expect(makeLive().disabled).toBe(true);
    expect(input("#sk-c-bg-light").getAttribute("aria-invalid")).toBe("true");
    expect($("#sk-c-bg-light-msg")?.textContent).toContain("Use six hex digits");
    await type(input("#sk-c-bg-light"), "");
    expect(makeLive().disabled).toBe(false);
    expect(await sweep()).toEqual([]);
  });

  it("says a colour the shop would move, as the hold moves it", async () => {
    await mount(new SkinDoor(), { view: "skin" });
    await type(input("#sk-c-accent-light"), "#ffe14d");
    expect($("#sk-c-accent-light-msg")?.textContent).toMatch(/^Shown as #[0-9a-f]{6} so text stays readable\.$/);
    expect($("#sk-c-accent-light-msg")?.textContent).not.toContain("#ffe14d");
    await type(input("#sk-c-accent-light"), "#2f6f4f");
    expect($("#sk-c-accent-light-msg")?.textContent).toBe("Readable as it is.");
    expect($("#sk-c-accent-dark-msg")?.textContent).toBe("Uses the skin's own dark value.");
  });

  it("makes it live writing only what changed, and says so", async () => {
    const door = new SkinDoor();
    await mount(door, { view: "skin" });
    await clickEl($("#sk-thumb-poster")!);
    await type(input("#sk-tag"), "Rain-ready gear");
    await clickEl(button("Make it live")!);
    const saved = door.calls.filter((c) => c.op === "saveSettings").map((c) => c.args[0]);
    expect(saved).toEqual([{ skin: "poster", tagline: "Rain-ready gear" }]);
    expect(bar()).toBe("Live: Poster. Nothing changed.");
    expect($(".dk-toast")?.textContent).toBe("Live. Customers see it now.");
  });

  it("moves a section from the keyboard, the focus following, and hides one with its switch", async () => {
    const door = new SkinDoor();
    await mount(door, { view: "skin" });
    const down = $("#sk-sec-hero-down") as HTMLButtonElement;
    down.focus();
    await clickEl(down);
    expect($$(".sk-item .sk-item-words > .dk-strong").map((n) => n.textContent)).toEqual(["New this season", "Hero", "Featured products", "Categories", "Your story", "Promises"]);
    expect(document.activeElement?.id).toBe("sk-sec-hero-down");
    await clickEl($('.sk-item:last-child [role="switch"]')!);
    expect($('.sk-item:last-child [role="switch"]')?.getAttribute("aria-checked")).toBe("false");
    expect(bar()).toBe("Not live yet: home page. Customers see Outfitter.");
    await clickEl(button("Make it live")!);
    expect(door.calls.filter((c) => c.op === "saveSettings").map((c) => c.args[0])).toEqual([{ home_sections: "new,hero,featured,categories,story,-benefits" }]);
  });

  it("links the announcement to a page of the shop, with its own words, or names an address it can't use", async () => {
    const door = new SkinDoor();
    await mount(door, { view: "skin" });
    await clickEl($('[aria-labelledby="sk-ann-h"][role="switch"]')!);
    await type(input("#sk-ann-text"), "Autumn shells are in");
    await type($("#sk-ann-link")!, "address");
    await type(input("#sk-ann-address"), "javascript:alert(1)");
    expect(bar()).toBe("Can't be made live until these are fixed: Address.");
    await type($("#sk-ann-link")!, "category:clothing");
    await type(input("#sk-ann-label"), "See the shells");
    await clickEl(button("Make it live")!);
    expect(door.calls.filter((c) => c.op === "saveSettings").map((c) => c.args[0])).toEqual([{ announcement_on: true, announcement_text: "Autumn shells are in", announcement_link: "category:clothing", announcement_link_label: "See the shells" }]);
  });

  it("takes footer lines and links, refusing a link that is no https: address", async () => {
    const door = new SkinDoor();
    await mount(door, { view: "skin" });
    await press("Add a line");
    await type($('[aria-label="Contact line 1"]')!, "hello@northline.example");
    await press("Add a link");
    await type($('[aria-label="Address of link 1"]')!, "http://instagram.com/northline");
    expect(bar()).toBe("Can't be made live until these are fixed: Social links.");
    expect(await sweep()).toEqual([]);
    await type($('[aria-label="Address of link 1"]')!, "https://instagram.com/northline");
    await clickEl(button("Make it live")!);
    expect(door.calls.filter((c) => c.op === "saveSettings").map((c) => c.args[0])).toEqual([{ footer_contact: "hello@northline.example", footer_links: "Instagram https://instagram.com/northline" }]);
  });

  it("uploads a picture as it is chosen, and writes it with what it shows on Make it live", async () => {
    const door = new SkinDoor();
    let asked: [string, string] | null = null;
    (door as unknown as { uploadPicture: (column: string, file: File) => Promise<{ ref: string; name: string }> }).uploadPicture = async (column, file) => {
      asked = [column, file.name];
      return { ref: "file-77", name: file.name };
    };
    await mount(door, { view: "skin" });
    const picker = $("#sk-pic-hero-h")!.closest("section")!.querySelector<HTMLInputElement>('input[type="file"]')!;
    const file = new File(["x"], "shell.jpg", { type: "image/jpeg" });
    await act(async () => {
      Object.defineProperty(picker, "files", { value: [file], configurable: true });
      picker.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await settle();
    expect(asked).toEqual(["hero_picture", "shell.jpg"]);
    expect($("#sk-pic-hero-state")?.textContent).toBe("shell.jpg, not live yet");
    await type(input("#sk-pic-hero-alt"), "A shell drying on a line");
    await clickEl(button("Make it live")!);
    expect(door.calls.filter((c) => c.op === "saveSettings").map((c) => c.args[0])).toEqual([{ hero_picture: "file-77", hero_picture_alt: "A shell drying on a line" }]);
  });

  it("shows a picture chosen and not live yet in an open preview tab, from its bytes", async () => {
    const door = new SkinDoor();
    door.shopAt = "https://shop.northline.example/apps/ecommerce-shop/customer/";
    (door as unknown as { uploadPicture: (column: string, file: File) => Promise<{ ref: string; name: string }> }).uploadPicture = async (_column, file) => ({ ref: "file-78", name: file.name });
    await mount(door, { view: "skin" });
    const link = $$("a.dk-btn").find((a) => a.textContent?.includes("Preview")) as HTMLAnchorElement;
    const nonce = /#look-preview=(.+)$/.exec(link.getAttribute("href") ?? "")![1]!;
    // The tab the link opened says it is ready, from the shop's origin; the pane answers it alone.
    type Sent = { kind: string; values?: { settings: Record<string, unknown>; pictures?: Record<string, { type: string; bytes: ArrayBuffer }> } };
    const got: Sent[] = [];
    const shopTab = { postMessage: (message: Sent) => got.push(message), closed: false };
    const say = (data: unknown) => {
      const event = new Event("message");
      Object.defineProperties(event, { data: { value: data }, origin: { value: "https://shop.northline.example" }, source: { value: shopTab } });
      window.dispatchEvent(event);
    };
    await act(async () => say({ kind: "shop-skin-preview-ready", nonce }));
    expect(got.at(-1)?.kind).toBe("shop-skin-preview");
    expect(got.at(-1)?.values?.pictures).toBeUndefined();
    // A PNG chosen for the story: uploaded, and its bytes go to the open tab.
    const bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
    const picker = $("#sk-pic-story-h")!.closest("section")!.querySelector<HTMLInputElement>('input[type="file"]')!;
    await act(async () => {
      Object.defineProperty(picker, "files", { value: [new File([bytes], "counter.png", { type: "image/png" })], configurable: true });
      picker.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await settle();
    const sent = got.at(-1)?.values;
    expect(Object.keys(sent?.pictures ?? {})).toEqual(["story_picture"]);
    expect(sent?.pictures?.["story_picture"]?.type).toBe("image/png");
    expect([...new Uint8Array(sent!.pictures!["story_picture"]!.bytes)]).toEqual([...bytes]);
    // The column itself stays as saved in the tab: a shopper's page can't read the upload before it is live.
    expect(Object.hasOwn(sent!.settings, "story_picture")).toBe(false);
    // Taken away again: no bytes, and the column comes as none.
    await press("Remove");
    expect(got.at(-1)?.values?.pictures).toBeUndefined();
    expect(got.at(-1)?.values?.settings["story_picture"]).toBeNull();
  });

  it("names the skin package worn over the skin, and the Landing pages with their state and editor", async () => {
    const door = new SkinDoor();
    door.pkg = { name: "Fennick House", server: false };
    door.pages = {
      addOns: [{ key: "landing-pages", address: "landing-pages", name: "Landing pages", href: "/add-ons/landing-pages" }],
      pages: [
        { addOn: "landing-pages", key: "1", title: "Our story", address: "our-story", state: "live", href: "/add-ons/landing-pages/pages/page/1" },
        { addOn: "landing-pages", key: "2", title: "Winter guide", address: "winter-guide", state: "draft", href: null },
      ],
    };
    await mount(door, { view: "skin" });
    expect($(".dk-banner")?.textContent).toContain("Your own skin package is worn over Outfitter: Fennick House.");
    expect($(".dk-banner")?.textContent).toContain("It is chosen in Studio › Skins.");
    // Not someone who may open Studio: no link.
    expect($(".sk-package a")).toBeNull();
    const rows = $$(".sk-pages tbody tr").map((r) => r.textContent);
    expect(rows).toEqual(["Our story/pages/our-storyLiveEdit", "Winter guide/pages/winter-guideDraft"]);
    expect($('.sk-pages a[aria-label="Edit Our story"]')?.getAttribute("href")).toBe("/add-ons/landing-pages/pages/page/1");
    // A live page is among the announcement's links.
    expect([...($("#sk-ann-link") as HTMLSelectElement).options].map((o) => o.value)).toContain("page:our-story");
    expect(await sweep()).toEqual([]);
  });

  it("says no package where the shop wears none", async () => {
    await mount(new SkinDoor(), { view: "skin" });
    expect($(".sk-package")).toBeNull();
    expect(document.body.textContent).not.toContain("Studio › Skins");
  });

  it("links a package worn to Studio › Skins for someone who may open it, in a tab of its own", async () => {
    const door = new SkinDoor();
    door.pkg = { name: "Fennick House", server: false };
    door.studio = true;
    await mount(door, { view: "skin" });
    expect($(".sk-package")?.getAttribute("data-set")).toBe("shop");
    const link = $(".sk-package a") as HTMLAnchorElement;
    expect(link.textContent).toBe("Open Studio › Skins");
    expect(link.getAttribute("href")).toBe("/studio/add-ons#skins");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener");
    expect(await sweep()).toEqual([]);
  });

  it("says a package the server's admin chose for every shop, and that only Studio's managers change it", async () => {
    const door = new SkinDoor();
    door.pkg = { name: "Fennick House", server: true };
    await mount(door, { view: "skin" });
    expect($(".sk-package")?.getAttribute("data-set")).toBe("server");
    expect($(".sk-package")?.textContent).toBe(
      "Fennick House was chosen by the server's admin for every shop, over Outfitter. Its layout is the package's; your colours and corners still apply. Only someone who manages Studio can change it.",
    );
    expect($(".sk-package a")).toBeNull();
    await unmount();
    door.studio = true;
    await mount(door, { view: "skin" });
    expect($(".sk-package a")?.textContent).toBe("Open Studio › Skins");
  });

  it("asks an install a release behind to update first", async () => {
    await mount(new SkinDoor("owner", {}, false), { view: "skin" });
    expect($(".sk-pane .dk-banner")?.textContent).toContain("Update Online Shop");
    expect(button("Make it live")).toBeUndefined();
  });

  it("is the owner's and the manager's: a packer is told so, and is offered no row", async () => {
    await mount(new SkinDoor("manager"), { view: "skin" });
    expect(button("Make it live")).toBeDefined();
    await unmount();
    await mount(new SkinDoor("packer"), { view: "skin" });
    expect($$(".dk-nav-link .dk-nav-label").map((n) => n.textContent)).not.toContain("Skin");
    expect(button("Make it live")).toBeUndefined();
    expect($("main")?.textContent).toContain("Only the owner can open this.");
  });
});

describe("the Skin row in Adminium's sidebar", () => {
  it("names the column right a reader must hold (Adminium 0.3.91), and no other row names one", () => {
    expect(DESK_NAV.find((e) => e.id === "skin")).toMatchObject({ path: "skin", view: "skin", icon: "palette", requires: "column:@settings.skin:update" });
    const doc = buildSurfaceJson("staff", { appKey: APP_KEY, nav: SURFACE_NAV, appLabelKey: APP_LABEL_KEY, messages: MESSAGES });
    expect(doc.nav.filter((n) => n.requires !== undefined).map((n) => [n.id, n.requires])).toEqual([["skin", "column:@settings.skin:update"]]);
    expect(doc.nav.find((n) => n.id === "skin")?.labels["de-DE"]).toBe("Skin");
  });
});
