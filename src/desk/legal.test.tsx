/**
 * @vitest-environment jsdom
 *
 * THE DESK'S SIDE OF THE LEGAL DUTIES (plan 83, OS-L): Today's warnings for an
 * empty page the shop needs (never a pause), "Cancellations to check" with
 * its link sheet and its Checked button, the settings' "Legal pages" card,
 * and all of it under axe. EU on and off. Product research, not legal advice.
 */
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";

import { candidates, hintsFor, legalGaps, toCheck } from "./screens/Legal.tsx";
import { FakeDoor } from "./testing/fakeDoor.ts";
import { ownerData } from "./testing/fixture.ts";
import { $, $$, button, clickEl, mount, press, settle, type, unmount } from "./testing/mount.tsx";
import type { DeskData, Person } from "./door.ts";
import type { Row } from "./wire.ts";

afterEach(unmount);

/** A role the admin made for the desk's help: it reads, and checks cancellations; it may not write the settings. */
class DeskHelp extends FakeDoor {
  constructor(options: ConstructorParameters<typeof FakeDoor>[1] = {}) {
    super("owner", options);
  }
  override who(): Person {
    return { name: "Sam Reed", roles: ["desk-help"], can: (table, action) => action === "read" || (table === "withdrawals" && action === "update") };
  }
}

const AXE: axe.RunOptions = {
  runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] },
  rules: { "color-contrast": { enabled: false }, "target-size": { enabled: false }, "page-has-heading-one": { enabled: false }, region: { enabled: false } },
};
async function sweep(): Promise<string[]> {
  await settle();
  const result = await axe.run(document.body, AXE);
  return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(", ")}`);
}

/** Two cancellations as typed: Marcus's, close to his order NL-1065, and one that matches nothing; one checked already. */
function withWithdrawals(more: Partial<Row> = {}): DeskData {
  const data = ownerData();
  data.withdrawals = [
    { id: 3, number: "WD-1003", name: "Nobody Known", order_ref: "XX-1", scope: "all", which: null, email: "nobody@example.com", received_at: "2026-08-18T17:00:00.000Z", checked: false, order_id: null },
    { id: 2, number: "WD-1002", name: "M. Hale", order_ref: "nl1065", scope: "some", which: "the shell", email: "marcus.h@example.com", received_at: "2026-08-18T16:00:00.000Z", checked: false, order_id: null, ...more },
    { id: 1, number: "WD-1001", name: "Zoe Carter", order_ref: "NL-1005", scope: "all", which: null, email: "zoe.c@example.com", received_at: "2026-08-10T16:00:00.000Z", checked: true, checked_at: "2026-08-11T09:00:00.000Z", checked_by: "Robin Ash", order_id: 5 },
  ];
  data.messages = [...data.messages, { id: 9, kind: "withdrawal-receipt", status: "failed", to_address: "nobody@example.com", withdrawal_id: 3, error: "Mailbox does not exist" }];
  return data;
}

describe("the pages the shop needs", () => {
  it("the legal notice always; the terms and the withdrawal information only while the EU parts are on", () => {
    expect(legalGaps({ id: 1, legal_notice: null, terms: null, withdrawal_info: null, eu_on: null })).toEqual(["legalNotice"]);
    expect(legalGaps({ id: 1, legal_notice: "Northline LLC", terms: null, withdrawal_info: null, eu_on: null })).toEqual([]);
    expect(legalGaps({ id: 1, legal_notice: "  ", terms: "", withdrawal_info: null, eu_on: 1 })).toEqual(["legalNotice", "terms", "withdrawal"]);
    expect(legalGaps({ id: 1, legal_notice: "x", terms: "y", withdrawal_info: "z", eu_on: 1 })).toEqual([]);
  });

  it("Today warns the owner, with the way to the settings, and pauses nothing", async () => {
    const data = ownerData();
    Object.assign(data.settings!, { eu_on: 1, terms: null, withdrawal_info: null, legal_notice: null });
    await mount(new FakeDoor("owner", { data }));
    const gaps = $$("[data-legal-gap]");
    expect(gaps.map((g) => g.dataset["legalGap"])).toEqual(["legalNotice", "terms", "withdrawal"]);
    expect(gaps[0]!.textContent).toContain("Your legal notice is empty. Every shop needs one. Orders still go through.");
    expect(gaps[1]!.getAttribute("role")).toBe("note");
    await clickEl(gaps[0]!.querySelector("button")!);
    expect($("h1")?.textContent).toBe("Settings");
    expect($("#set-legal")?.textContent).toBe("Legal pages");
  });

  it("on Adminium 0.3.86 the warnings are Adminium's own, for the texts kept in Studio: a privacy notice, the business", async () => {
    const data = ownerData();
    // The settings' own texts no longer count: Adminium says what the install still needs.
    Object.assign(data.settings!, { legal_notice: null, eu_on: 1 });
    data.legalNeeds = ["privacy", "identity"];
    await mount(new FakeDoor("owner", { data }));
    const gaps = $$("[data-legal-gap]");
    expect(gaps.map((g) => g.dataset["legalGap"])).toEqual(["privacy", "identity"]);
    expect(gaps[0]!.textContent).toContain("Your privacy notice is empty. Every shop needs one. Orders still go through.");
    await unmount();
    data.legalNeeds = [];
    await mount(new FakeDoor("owner", { data }));
    expect($$("[data-legal-gap]")).toEqual([]);
  });

  it("EU off: only the legal notice; the packer sees none of it", async () => {
    await mount(new FakeDoor("owner"));
    expect($$("[data-legal-gap]").map((g) => g.dataset["legalGap"])).toEqual(["legalNotice"]);
    await unmount();
    await mount(new FakeDoor("packer"));
    expect($$("[data-legal-gap]")).toEqual([]);
  });
});

describe("cancellations to check", () => {
  it("lists the unchecked ones, oldest first, as typed, with the receipt that did not go", async () => {
    await mount(new FakeDoor("owner", { data: withWithdrawals() }));
    const card = $("[aria-labelledby='wd-check-h']")!;
    expect(card.querySelector("#wd-check-h")?.textContent).toBe("Cancellations to check");
    const rows = [...card.querySelectorAll<HTMLElement>("[data-withdrawal]")];
    expect(rows.map((r) => r.dataset["withdrawal"])).toEqual(["WD-1002", "WD-1003"]);
    expect(rows[0]!.textContent).toContain("M. Hale");
    expect(rows[0]!.textContent).toContain("Order number typed: nl1065");
    expect(rows[0]!.textContent).toContain("Some items: the shell");
    expect(rows[0]!.textContent).not.toContain("Receipt not delivered");
    expect(rows[1]!.textContent).toContain("The whole order");
    expect(rows[1]!.textContent).toContain("Receipt not delivered");
  });

  it("is not drawn while nothing waits, and never for the packer", async () => {
    await mount(new FakeDoor("owner"));
    expect($("[aria-labelledby='wd-check-h']")).toBeNull();
    await unmount();
    // The packer may not check one: none is drawn, even while some wait.
    await mount(new FakeDoor("packer", { data: withWithdrawals() }));
    expect($("[aria-labelledby='wd-check-h']")).toBeNull();
  });

  it("goes by permission, never a role's name: a role that may check cancellations sees them, and no settings warning", async () => {
    const data = withWithdrawals();
    Object.assign(data.settings!, { legal_notice: null });
    await mount(new DeskHelp({ data }));
    const card = $("[aria-labelledby='wd-check-h']")!;
    expect([...card.querySelectorAll<HTMLElement>("[data-withdrawal]")].map((r) => r.dataset["withdrawal"])).toEqual(["WD-1002", "WD-1003"]);
    expect($$("[data-legal-gap]")).toEqual([]);
  });

  it("links one to an order: the likeliest first, with why; only the link is written", async () => {
    const door = new FakeDoor("owner", { data: withWithdrawals() });
    await mount(door);
    await press("Link to an order · WD-1002");
    const sheet = $("[role=dialog]")!;
    expect(sheet.querySelector("h2")?.textContent).toBe("Which order is it?");
    expect(sheet.textContent).toContain("The customer typed nl1065.");
    const first = sheet.querySelector(".dk-list-row")!;
    expect(first.textContent).toContain("NL-1065");
    expect([...first.querySelectorAll(".dk-chip")].map((c) => c.textContent)).toEqual(["Same number", "Same e-mail", "Similar name"]);
    await clickEl(button("Link it · NL-1065")!);
    expect(door.calls.filter((c) => c.op === "saveWithdrawal")).toEqual([{ op: "saveWithdrawal", args: [2, { order_id: 65 }] }]);
    expect($("[role=dialog]")).toBeNull();
    expect($("[data-withdrawal='WD-1002']")?.textContent).toContain("Order NL-1065");
  });

  it("searches every order when nothing looks like it", async () => {
    await mount(new FakeDoor("owner", { data: withWithdrawals() }));
    await press("Link to an order · WD-1003");
    expect($("[role=dialog]")!.textContent).toContain("No order matches.");
    await type($("#wd-link-q")!, "grace");
    expect([...$("[role=dialog]")!.querySelectorAll(".dk-list-row")].map((r) => r.querySelector(".dk-fig")?.textContent)).toEqual(["NL-1008"]);
  });

  it("'Checked' takes it off the list: the check is the server's to stamp", async () => {
    const door = new FakeDoor("owner", { data: withWithdrawals() });
    await mount(door);
    await press("Checked · WD-1002");
    expect(door.calls.filter((c) => c.op === "saveWithdrawal")).toEqual([{ op: "saveWithdrawal", args: [2, { checked: true }] }]);
    expect($$("[data-withdrawal]").map((r) => r.dataset["withdrawal"])).toEqual(["WD-1003"]);
    expect(door.data.withdrawals.find((w) => w.id === 2)).toMatchObject({ checked: true, checked_by: "Robin Ash" });
  });

  it("hints: the same number in any spelling, the same e-mail, a shared name; never a decision", () => {
    const w: Row = { id: 1, order_ref: " NL 1065 ", email: "Marcus.H@example.com", name: "Hale" };
    expect(hintsFor(w, { id: 65, number: "NL-1065", email: "marcus.h@example.com", name: "Marcus Hale" })).toEqual(["sameNumber", "sameEmail", "similarName"]);
    expect(hintsFor({ id: 2, order_ref: "1065" }, { id: 65, number: "NL-1065" })).toEqual(["sameNumber"]);
    expect(hintsFor({ id: 3, order_ref: "NL-1066", name: "Zoë Carter" }, { id: 5, number: "NL-1005", name: "Zoe Carter" })).toEqual(["similarName"]);
    const data = withWithdrawals();
    expect(toCheck(data).map((r) => r["number"])).toEqual(["WD-1002", "WD-1003"]);
    expect(candidates(data, data.withdrawals[1]!, "")[0]!.order["number"]).toBe("NL-1065");
  });
});

describe("the settings' legal pages card", () => {
  it("EU off: the switch is off until the owner turns it on; the texts themselves are written in Studio › Legal texts (0.3.86)", async () => {
    const door = new FakeDoor("owner");
    await mount(door, { view: "settings" });
    const card = $("[aria-labelledby='set-legal']")!;
    const sw = card.querySelector<HTMLElement>("[role=switch]")!;
    expect(sw.getAttribute("aria-checked")).toBe("false");
    expect(card.textContent).toContain("Adminium writes no legal text for you and gives no legal advice.");
    expect(card.querySelector("[data-legal-studio]")?.textContent).toContain("kept by Adminium in Studio › Legal texts");
    expect(card.querySelector("a")?.getAttribute("href")).toBe("/studio/legal");
    // No settings text box for a legal text any more, here or in the shop's words: they are Adminium's now.
    for (const id of ["set-legal_notice", "set-withdrawal_info", "set-privacy", "set-terms"]) expect(document.getElementById(id), id).toBeNull();
    await clickEl(sw);
    await press("Save");
    expect(door.calls.find((c) => c.op === "saveSettings")?.args[0]).toEqual({ sells_eu: true });
  });

  it("a shop whose country is in the EU shows the switch on before the owner chooses", async () => {
    const data = ownerData();
    Object.assign(data.settings!, { sells_eu: null, eu_on: 1 });
    await mount(new FakeDoor("owner", { data }), { view: "settings" });
    expect($("[aria-labelledby='set-legal'] [role=switch]")?.getAttribute("aria-checked")).toBe("true");
  });
});

describe("under axe", () => {
  it.each([
    ["Today with warnings and cancellations", "en-US", false],
    ["Today in Arabic", "ar-EG", false],
    ["the link sheet", "en-US", true],
  ] as const)("%s", async (_label, locale, sheet) => {
    const data = withWithdrawals();
    Object.assign(data.settings!, { eu_on: 1 });
    await mount(new FakeDoor("owner", { data }), {}, locale);
    expect($("[aria-labelledby='wd-check-h']")).not.toBeNull();
    if (sheet) await clickEl($("[data-withdrawal='WD-1002'] .dk-wd-actions .dk-btn:not(.dk-btn--primary)")!);
    expect(await sweep()).toEqual([]);
  });

  it("the settings with the legal pages card", async () => {
    await mount(new FakeDoor("owner"), { view: "settings" });
    expect($("#set-legal")).not.toBeNull();
    expect(await sweep()).toEqual([]);
  });
});
