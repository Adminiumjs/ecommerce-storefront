/**
 * THE MANIFEST'S LEGAL DUTIES (plan 83, OS-L): the `withdrawals` table, the
 * one public write "Cancel a contract" makes and its protections, its
 * receipt e-mail, what the order e-mails carry, the EU switch and its
 * default, and who may do what. Product research, not legal advice.
 */
import { describe, expect, it } from "vitest";

import { evaluateFormula } from "../testing/manifest/formula.ts";
import { buildManifest } from "./build.ts";
import { templateOf } from "./emails.ts";
import { OUTBOX } from "./outbox.ts";
import { PUBLIC_ACCESS, SETTINGS_SELECT } from "./public.ts";
import { ROLES } from "./roles.ts";
import { EU_COUNTRIES, settleEuSwitch, TABLES, type Column, type Table } from "./tables.ts";

const table = (ref: string) => TABLES.find((t) => t.ref === ref)!;
const column = (t: string, ref: string) => table(t).columns.find((c) => c.ref === ref)!;
type Block = { block: string; id: string; data: Record<string, unknown> };
const blocks = (kind: Parameters<typeof templateOf>[0], tag: Parameters<typeof templateOf>[1] = "en-US") => templateOf(kind, tag).blocks as Block[];

describe("the withdrawals table", () => {
  it("keeps what was typed, as typed, and when Adminium received it; the staff's link and check beside", () => {
    const t = table("withdrawals");
    expect(t.columns.map((c) => c.ref)).toEqual(["id", "number_seq", "number", "name", "order_ref", "scope", "which", "email", "language", "surface", "client_key", "received_at", "order_id", "checked", "checked_at", "checked_by", "staff_note"]);
    expect(column("withdrawals", "received_at").rules).toEqual({ stamp: { set: "now", on: "create" } });
    expect(column("withdrawals", "checked_at").rules).toEqual({ stamp: { set: "now", on: { column: "checked", values: [true] } } });
    expect(column("withdrawals", "checked_by").rules).toEqual({ stamp: { set: "user-name", on: { column: "checked", values: [true] } } });
    expect(column("withdrawals", "order_id")).toMatchObject({ type: "fk", references: "orders", nullable: true });
    expect(column("withdrawals", "surface").nullable).toBe(true);
    expect(t.keep).toEqual({ law: "contract" });
  });

  it("takes few digits in what is typed: the receipt quotes it to any address, so it never carries a phone number", () => {
    expect(column("withdrawals", "order_ref").rules).toEqual({ personal: false, plainText: { digits: 8, max: 40 } });
    expect(column("withdrawals", "which").rules).toEqual({ personal: false, plainText: { digits: 6, max: 200 } });
  });

  it("the outbox links a message to it", () => {
    expect(column("messages", "withdrawal_id")).toMatchObject({ type: "fk", references: "withdrawals" });
    expect(OUTBOX.links.withdrawal).toBe("withdrawal_id");
  });
});

describe("'Cancel a contract', the public write", () => {
  const entries = PUBLIC_ACCESS.filter((e) => e.table === "withdrawals") as Record<string, unknown>[];

  it("is one POST behind the human check, capped per address and per IP, for anyone", () => {
    expect(entries).toHaveLength(1);
    const [entry] = entries;
    expect(entry).toMatchObject({ methods: ["POST"], humanCheck: true, clientKey: "client_key", requires: ["name", "order_ref", "scope", "email"] });
    expect(entry!["anonymous"]).toMatchObject({ perValue: { columns: ["email"], n: 3 }, perIpHour: 6 });
    expect(entry!["level"]).toBeUndefined();
    expect(entry!["claimedBy"]).toBeUndefined();
  });

  it("looks nothing up: no order is read, nothing is agreed against one, and only the reference and the time come back", () => {
    const [entry] = entries;
    expect(entry!["agrees"]).toBeUndefined();
    expect(entry!["visibleWith"]).toBeUndefined();
    expect(entry!["writable"]).toEqual(["name", "order_ref", "scope", "which", "email", "language", "client_key"]);
    expect(entry!["select"]).toEqual(["id", "number", "scope", "received_at"]);
    expect(entry!["writable"]).not.toContain("order_id");
  });

  it("stays open on every customer surface, and so do the legal texts: a closed one, or one for invited customers only", () => {
    expect(entries[0]!["everySurface"]).toBe(true);
    const open = (PUBLIC_ACCESS as Record<string, unknown>[]).filter((e) => e["everySurface"] === true).map((e) => `${(e["methods"] as string[]).join()} ${String(e["table"])}`);
    expect(open.sort()).toEqual(["GET settings", "POST withdrawals"]);
    const settings = (PUBLIC_ACCESS as Record<string, unknown>[]).find((e) => e["table"] === "settings" && e["everySurface"] === true)!;
    expect(settings["select"]).toEqual(expect.arrayContaining(["eu_on", "legal_notice", "withdrawal_info", "terms", "privacy"]));
  });

  it("the shop reads its legal texts and whether its EU parts show, never the owner's own choice", () => {
    expect(SETTINGS_SELECT).toEqual(expect.arrayContaining(["eu_on", "legal_notice", "withdrawal_info", "terms", "privacy"]));
    expect(SETTINGS_SELECT).not.toContain("sells_eu");
  });
});

describe("the EU switch", () => {
  const formula = (tables: Table[]) => (tables.find((t) => t.ref === "settings")!.columns.find((c) => c.ref === "eu_on")!.rules as { formula: never }).formula;
  const on = (tables: Table[], row: Record<string, unknown>) => evaluateFormula(formula(tables), row, 0);

  it("without the shop's country: on only when the owner says yes", () => {
    expect(on(TABLES, { sells_eu: true })).toBe("1");
    expect(on(TABLES, { sells_eu: false })).toBeNull();
    expect(on(TABLES, { sells_eu: null })).toBeNull();
  });

  it("with the shop's country (OS-EU's `home_country`): left alone, on in the EU and off elsewhere; the owner's yes or no wins", () => {
    const copy = structuredClone(TABLES) as Table[];
    copy.find((t) => t.ref === "settings")!.columns.push({ ref: "home_country", type: "text", maxLength: 2 } as Column);
    settleEuSwitch(copy);
    expect(EU_COUNTRIES).toHaveLength(27);
    for (const code of ["DE", "FR", "DK", "CZ", "AT", "SE"]) expect(on(copy, { sells_eu: null, home_country: code }), code).toBe("1");
    for (const code of ["US", "GB", "CH", "NO"]) expect(on(copy, { sells_eu: null, home_country: code }), code).toBeNull();
    expect(on(copy, { sells_eu: false, home_country: "DE" })).toBeNull();
    expect(on(copy, { sells_eu: true, home_country: "US" })).toBe("1");
  });

  it("the legal notice and the withdrawal information are texts of the settings, beside the privacy and the terms", () => {
    expect(column("settings", "legal_notice")).toMatchObject({ type: "text", nullable: true });
    expect(column("settings", "withdrawal_info")).toMatchObject({ type: "text", nullable: true });
    expect(column("settings", "sells_eu")).toMatchObject({ type: "bool", nullable: true });
    expect(column("settings", "sells_eu").default).toBeUndefined();
  });
});

describe("the e-mails", () => {
  it("the receipt goes at once to the address typed, the same e-mail whatever was typed", () => {
    const producer = OUTBOX.producers.find((p) => p.kind === "withdrawal-receipt")!;
    expect(producer).toEqual({ kind: "withdrawal-receipt", link: "withdrawal_id", onCreate: { table: "withdrawals" }, recipient: { column: "email", name: "name", language: "language" } });
    const json = JSON.stringify(blocks("withdrawal-receipt"));
    for (const v of ["withdrawal.number", "recipient.name", "withdrawal.order_ref", "withdrawal.scope.label", "withdrawal.received_at", "withdrawal.which"]) expect(json).toContain(`{{${v}}}`);
    expect(json).not.toMatch(/\{\{order\./);
    expect(templateOf("withdrawal-receipt").subject).toBe("We received your cancellation {{withdrawal.number}}");
    expect(templateOf("withdrawal-receipt", "de-DE").subject).toBe("Ihr Widerruf {{withdrawal.number}} ist bei uns eingegangen");
  });

  it.each(["order-paid", "order-transfer"] as const)("%s carries the shop's terms, and while EU is on its withdrawal information and the model form", (kind) => {
    const b = blocks(kind);
    const ids = b.map((x) => x.id);
    expect(ids.slice(-6)).toEqual(["terms-title", "terms", "withdraw-title", "withdraw", "form-title", "form"]);
    const only = (id: string) => b.find((x) => x.id === id)!.data["onlyWith"];
    expect(only("terms-title")).toBe("practice.terms");
    expect(only("terms")).toBe("practice.terms");
    for (const id of ["keep-it", "withdraw-title", "withdraw", "form-title", "form"]) expect(only(id), id).toBe("practice.eu_on");
    expect(b.find((x) => x.id === "terms")!.data["paras"]).toEqual(["{{practice.terms}}"]);
    expect(b.find((x) => x.id === "withdraw")!.data["paras"]).toEqual(["{{practice.withdrawal_info|The shop has not written this text yet.}}"]);
    const form = b.find((x) => x.id === "form")!.data["paras"] as string[];
    expect(form[1]).toBe("To {{appName}}, {{practice.address_line1}}, {{practice.city}} {{practice.zip}}, {{practice.email}}:");
    expect(form).toContain("Name of consumer(s),");
  });

  it("in German the model form is the statutory Anlage 2; in Arabic and Chinese it says it is a translation", () => {
    const de = blocks("order-paid", "de-DE");
    expect(de.find((x) => x.id === "form-title")!.data["text"]).toBe("Muster-Widerrufsformular");
    expect((de.find((x) => x.id === "form")!.data["paras"] as string[])[2]).toMatch(/^Hiermit widerrufe\(n\) ich\/wir/);
    const zh = blocks("order-paid", "zh-CN");
    expect((zh.find((x) => x.id === "form")!.data["paras"] as string[])[0]).toMatch(/^欧盟示范表格的译文，仅供参考。/);
  });

  it("the manifest carries the receipt template in all eight languages", () => {
    const templates = buildManifest()["emailTemplates"] as { key: string; locales: Record<string, unknown> }[];
    const receipt = templates.find((t) => t.key === "ecommerce-shop-withdrawal-receipt")!;
    expect(Object.keys(receipt.locales).sort()).toEqual(["ar-EG", "cs-CZ", "da-DK", "de-DE", "en-US", "fr-FR", "zh-CN", "zh-TW"]);
  });
});

describe("who may do what", () => {
  it("the owner reads, links and checks a cancellation; nobody makes or removes one; the packer never sees one", () => {
    const owner = ROLES.find((r) => r.key === "owner")!;
    const packer = ROLES.find((r) => r.key === "packer")!;
    expect(owner.permissions.filter((p) => p.startsWith("table:@withdrawals:"))).toEqual(["table:@withdrawals:read", "table:@withdrawals:update", "table:@withdrawals:read_pii"]);
    expect((owner.limits as Record<string, unknown>)["withdrawals"]).toEqual({ writable: ["order_id", "checked", "staff_note"] });
    expect(packer.permissions.filter((p) => p.includes("withdrawals"))).toEqual([]);
  });
});
