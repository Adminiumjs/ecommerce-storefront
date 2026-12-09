/**
 * @vitest-environment jsdom
 *
 * A product's pictures on the desk, as the manager looks after them: the
 * manager's role opens the desk alone, so seeing, adding, replacing,
 * describing, sorting and taking away a picture all happen here.
 */
import { act } from "react";
import { afterEach, describe, expect, it } from "vitest";

import { FakeDoor } from "./testing/fakeDoor.ts";
import { ownerData } from "./testing/fixture.ts";
import { $, $$, confirm, key, main, mount, press, type, unmount } from "./testing/mount.tsx";
import { fits, picturesOf } from "./screens/ProductPictures.tsx";

afterEach(unmount);

const FRONT = "file_01JFRONT0000000000000000000";
const BACK = "file_01JBACK00000000000000000000";

function withPictures() {
  const data = ownerData();
  data.pictures = [
    // Out of order on purpose: the desk shows them in the shop's order.
    { id: 2, product_id: 1, colour_id: 12, picture: BACK, alt: "Ember, from the back", position: 2 },
    { id: 1, product_id: 1, colour_id: null, picture: FRONT, alt: "The shell, from the front", position: 1 },
    { id: 3, product_id: 2, colour_id: null, picture: "file_01JPACK00000000000000000000", alt: "The pack", position: 1 },
  ];
  return data;
}

const png = (name: string, bytes = 10) => new File([new Uint8Array(bytes)], name, { type: "image/png" });

async function choose(testId: string, files: File[]): Promise<void> {
  const input = $(`[data-testid=${testId}]`) as HTMLInputElement;
  Object.defineProperty(input, "files", { value: files, configurable: true });
  await act(async () => input.dispatchEvent(new Event("change", { bubbles: true })));
  for (let i = 0; i < 6; i += 1) await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
}

describe("a product's pictures on the desk", () => {
  it("shows the manager each picture of the product, in the shop's order, and sends them to no console", async () => {
    await mount(new FakeDoor("manager", { data: withPictures() }), { view: "product", productId: 1 });
    const cards = $$(".dk-pics--edit > li");
    expect(cards.map((c) => c.querySelector(".dk-pic-head")?.textContent)).toEqual(["First picture", "Picture 2"]);
    expect($$(".dk-pic-thumb img").map((img) => img.getAttribute("src"))).toEqual([`blob:fake/${FRONT}`, `blob:fake/${BACK}`]);
    expect((document.getElementById("pic-1-alt") as HTMLInputElement).value).toBe("The shell, from the front");
    expect((document.getElementById("pic-2-col") as HTMLSelectElement).value).toBe("12");
    expect(main()).not.toContain("console");
    expect($$("a[href*='/p/ecommerce-products']").length).toBe(0);
  });

  it("shows a picture larger", async () => {
    await mount(new FakeDoor("manager", { data: withPictures() }), { view: "product", productId: 1 });
    await press("Show “Picture 2: Ember, from the back” larger");
    const sheet = $("[role=dialog]")!;
    expect(sheet.querySelector("img")?.getAttribute("src")).toBe(`blob:fake/${BACK}`);
    expect(sheet.querySelector("img")?.getAttribute("alt")).toBe("Ember, from the back");
    await confirm("Close");
    expect($("[role=dialog]")).toBeNull();
  });

  it("adds pictures after the last one, and turns away a file the shop does not take", async () => {
    const door = new FakeDoor("manager", { data: withPictures() });
    await mount(door, { view: "product", productId: 1 });
    await choose("pd-pics-add", [png("front.png"), new File(["x"], "anim.gif", { type: "image/gif" }), png("side.png")]);
    expect(door.ops("uploadProductPicture")).toEqual([["front.png"], ["side.png"]]);
    const made = door.ops("createPicture").map(([values]) => values as Record<string, unknown>);
    expect(made.map((v) => [v["product_id"], v["colour_id"], v["alt"], v["position"]])).toEqual([
      [1, null, "Basalt Rain Shell", 3],
      [1, null, "Basalt Rain Shell", 4],
    ]);
    expect(made.every((v) => typeof v["picture"] === "string" && String(v["picture"]).startsWith("file_"))).toBe(true);
    expect(main()).toContain("anim.gif wasn't added: use a PNG, JPEG or WebP of up to 5 MB.");
  });

  it("adds the first picture of a product that has none", async () => {
    const door = new FakeDoor("manager", { data: withPictures() });
    door.data.pictures = [];
    await mount(door, { view: "product", productId: 1 });
    expect(main()).toContain("No pictures yet.");
    await choose("pd-pics-add", [png("front.png")]);
    expect((door.ops("createPicture")[0]![0] as Record<string, unknown>)["position"]).toBe(1);
  });

  it("replaces a picture's file", async () => {
    const door = new FakeDoor("manager", { data: withPictures() });
    await mount(door, { view: "product", productId: 1 });
    await press("Replace: Picture 2");
    await choose("pd-pics-replace", [png("back-new.png")]);
    expect(door.ops("uploadProductPicture")).toEqual([["back-new.png"]]);
    const [id, values] = door.ops("savePicture")[0]!;
    expect(id).toBe(2);
    expect(String((values as Record<string, unknown>)["picture"])).toMatch(/^file_/);
  });

  it("moves a picture later, writing the places that changed", async () => {
    const door = new FakeDoor("manager", { data: withPictures() });
    await mount(door, { view: "product", productId: 1 });
    expect($("button[aria-label='Move earlier: First picture']")?.hasAttribute("disabled")).toBe(true);
    await press("Move later: First picture");
    expect(door.ops("savePicture")).toEqual([
      [2, { position: 1 }],
      [1, { position: 2 }],
    ]);
  });

  it("saves what a picture shows, and asks for words when they are taken away", async () => {
    const door = new FakeDoor("manager", { data: withPictures() });
    await mount(door, { view: "product", productId: 1 });
    const alt = document.getElementById("pic-1-alt") as HTMLInputElement;
    await type(alt, "  ");
    await key(alt, "Enter");
    expect(main()).toContain("Say what the picture shows.");
    expect(door.ops("savePicture")).toEqual([]);
    await type(alt, "The shell, zipped up");
    await key(alt, "Enter");
    expect(door.ops("savePicture")).toEqual([[1, { alt: "The shell, zipped up" }]]);
  });

  it("gives a picture a colour, or all colours", async () => {
    const door = new FakeDoor("manager", { data: withPictures() });
    await mount(door, { view: "product", productId: 1 });
    await type(document.getElementById("pic-1-col") as HTMLSelectElement, "11");
    await type(document.getElementById("pic-2-col") as HTMLSelectElement, "");
    expect(door.ops("savePicture")).toEqual([
      [1, { colour_id: 11 }],
      [2, { colour_id: null }],
    ]);
  });

  it("removes a picture only once asked again", async () => {
    const door = new FakeDoor("manager", { data: withPictures() });
    await mount(door, { view: "product", productId: 1 });
    await press("Remove: Picture 2");
    expect($("[role=alertdialog]")?.textContent).toContain("The shop no longer shows it with Basalt Rain Shell.");
    await confirm("Keep it");
    expect(door.ops("removePicture")).toEqual([]);
    await press("Remove: Picture 2");
    await confirm("Remove picture");
    expect(door.ops("removePicture")).toEqual([[2]]);
  });

  it("speaks German to a German manager", async () => {
    await mount(new FakeDoor("manager", { data: withPictures() }), { view: "product", productId: 1 }, "de-DE");
    expect(main()).toContain("Erstes Bild");
    expect(main()).toContain("Bilder hinzufügen");
    expect(main()).toContain("Was es zeigt");
  });

  it("lets the packer change nothing", async () => {
    await mount(new FakeDoor("packer", { data: withPictures() }), { view: "product", productId: 1 });
    expect($("[data-testid=pd-pics-add]")).toBeNull();
    expect($$("button").some((b) => (b.textContent ?? "").includes("Replace") || (b.textContent ?? "").includes("Remove"))).toBe(false);
  });
});

describe("the pictures' own rules", () => {
  it("takes PNG, JPEG and WebP of up to 5 MB", () => {
    expect(fits(png("a.png"))).toBe(true);
    expect(fits(new File(["x"], "a.jpg", { type: "image/jpeg" }))).toBe(true);
    expect(fits(new File(["x"], "a.webp", { type: "image/webp" }))).toBe(true);
    expect(fits(new File(["x"], "a.svg", { type: "image/svg+xml" }))).toBe(false);
    expect(fits(png("big.png", 5 * 1024 * 1024 + 1))).toBe(false);
    expect(fits(png("empty.png", 0))).toBe(false);
  });

  it("orders a product's pictures by place, then as they were added", () => {
    const rows = [
      { id: 5, product_id: 1, position: 0 },
      { id: 4, product_id: 1, position: 0 },
      { id: 3, product_id: 1, position: -1 },
      { id: 9, product_id: 2, position: 0 },
    ];
    expect(picturesOf(rows, { id: 1 }).map((r) => r.id)).toEqual([3, 4, 5]);
  });
});
