// @vitest-environment jsdom
/**
 * THE BUYER'S WORDS AT THE DESK (plan 84 §1b).
 *
 * An order line of NL-1065 carries "Lena" on a pack that takes a name of up
 * to twelve characters: the order shows the words and lets the owner change
 * them on the customer's word, with a reason, held to the product's limit;
 * the packer sees them and changes nothing; the packing desk lists them to
 * print; a product's words setting asks for a limit from 1 to 40; and a
 * returned piece with words is never offered back to the shelf.
 */
import { afterEach, describe, expect, it } from "vitest";

import { FakeDoor } from "./testing/fakeDoor.ts";
import { ownerData, packerData } from "./testing/fixture.ts";
import { $, button, clickEl, main, mount, press, type, unmount } from "./testing/mount.tsx";
import type { DeskData } from "./door.ts";

afterEach(unmount);

const field = (id: string) => document.getElementById(id) as HTMLInputElement;

/** The owner's fixture with words on NL-1065's line, on a pack that takes a name. */
function withWords(data: DeskData): DeskData {
  const line = data.lines.find((l) => l["order_id"] === 65)!;
  Object.assign(line, { lettering: "Lena", lettering_as_ordered: "Lena", line_label: "Moss · M/L · “Lena”", kept_back: 1 });
  const product = data.products.find((p) => p.id === 2);
  if (product !== undefined) Object.assign(product, { takes_lettering: true, lettering_limit: 12, lettering_max: 12 });
  return data;
}

describe("the buyer's words at the desk", () => {
  it("shows them on the order, and the owner changes them with a reason", async () => {
    const door = new FakeDoor("owner", { data: withWords(ownerData()) });
    await mount(door, { view: "order", orderId: 65 });
    expect(main()).toContain("Printed: “Lena”");
    await press("Change the words");
    expect(document.body.textContent).toContain("Ordered as “Lena”");
    // Too long for the pack, and no reason: neither is sent.
    await type(field("words-new"), "Magdalena Rose");
    await press("Change and tell the customer");
    expect(field("words-new").getAttribute("aria-invalid")).toBe("true");
    expect(document.body.textContent).toContain("Say why the words change.");
    expect(door.ops("changeWords")).toEqual([]);
    await type(field("words-new"), "  Lena   M ");
    await type(field("words-why"), "Asked by e-mail");
    await press("Change and tell the customer");
    expect(door.ops("changeWords")).toEqual([["NL-1065", 1, { lettering: "Lena M", lettering_change_reason: "Asked by e-mail" }]]);
  });

  it("lets the packer see the words and change nothing, and lists them to print", async () => {
    const data = packerData();
    const line = data.lines.find((l) => l["order_id"] === 65)!;
    Object.assign(line, { lettering: "Lena", line_label: "Moss · M/L · “Lena”", kept_back: 1 });
    await mount(new FakeDoor("packer", { data }), { view: "order", orderId: 65 });
    expect(main()).toContain("Printed: “Lena”");
    expect(button("Change the words")).toBeUndefined();
    await unmount();
    await mount(new FakeDoor("packer", { data }), { view: "packing" });
    expect(main()).toContain("To print");
    expect($(".dk-print-list")?.textContent).toContain("NL-1065");
    expect($(".dk-print-list")?.textContent).toContain("“Lena”");
  });

  it("asks a product that takes words for a limit from 1 to 40", async () => {
    const door = new FakeDoor("owner");
    await mount(door, { view: "product", productId: 2 });
    await clickEl($("#pd-words ~ label input[type=checkbox]")!);
    await type(field("pd-words-limit"), "60");
    await press("Save");
    expect(document.body.textContent).toContain("Use a number from 1 to 40.");
    expect(door.ops("saveProduct")).toEqual([]);
    await type(field("pd-words-limit"), "12");
    await type(field("pd-words-prompt"), "Name on the lid");
    await press("Save");
    expect(door.ops("saveProduct")[0]?.[1]).toMatchObject({ takes_lettering: true, lettering_limit: 12, lettering_prompt: "Name on the lid", lettering_hint: null });
  });
});
