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
import { LEGAL } from "./build.ts";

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
    // Legal-kit's caps (`withdrawEntry`): 2 a day per address, 3 an hour per visitor, 30 an hour for the shop.
    expect(entry!["anonymous"]).toMatchObject({ perValue: { columns: ["email"], n: 2 }, perIpHour: 3, perKeyHour: 30 });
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
  it("the receipt goes at once to the address typed, the same e-mail whatever was typed, at most 50 a day (legal-kit)", () => {
    const producer = OUTBOX.producers.find((p) => p.kind === "withdrawal-receipt")!;
    expect(producer).toEqual({ kind: "withdrawal-receipt", link: "withdrawal_id", onCreate: { table: "withdrawals" }, recipient: { column: "email", name: "name", language: "language" }, dailyCap: 50 });
    // A receipt past the day's cap is kept, held, until staff let it go: the outbox's status offers `held`.
    expect(column("messages", "status").enum).toContain("held");
    const json = JSON.stringify(blocks("withdrawal-receipt"));
    for (const v of ["withdrawal.number", "recipient.name", "withdrawal.order_ref", "withdrawal.scope.label", "withdrawal.received_at", "withdrawal.which"]) expect(json).toContain(`{{${v}}}`);
    expect(json).not.toMatch(/\{\{order\./);
    // No link at all: a closed surface never stops it.
    expect(json).not.toMatch(/url|link_token|https?:/);
    expect(json).toContain("{{legal.business.name}}");
    expect(templateOf("withdrawal-receipt").subject).toBe("We received your cancellation {{withdrawal.number}}");
    expect(templateOf("withdrawal-receipt", "de-DE").subject).toMatch(/\{\{withdrawal\.number\}\}/);
  });

  it.each(["order-paid", "order-transfer"] as const)("%s carries the terms of the version the order was placed under, and while EU was on then its withdrawal information and the model form", (kind) => {
    const b = blocks(kind) as (Block & { showWhen?: { var: string } })[];
    const ids = b.map((x) => x.id);
    expect(ids.slice(-7)).toEqual(["terms-title", "terms", "withdraw-title", "withdraw", "form-title", "form", "legal-older"]);
    const only = (id: string) => b.find((x) => x.id === id)!.data["onlyWith"];
    const when = (id: string) => b.find((x) => x.id === id)!.showWhen?.var;
    expect(only("terms-title")).toBe("order.legal.terms");
    expect(only("terms")).toBe("order.legal.terms");
    for (const id of ["keep-it", "withdraw-title", "withdraw", "form-title", "form"]) expect(only(id), id).toBe("order.eu_at_order");
    // Never today's texts: the version the order holds, and nothing of the withdrawal information for an order with none.
    expect(JSON.stringify(b)).not.toMatch(/practice\.(terms|withdrawal_info|privacy|legal_notice)/);
    expect(b.find((x) => x.id === "terms")!.data["paras"]).toEqual(["{{order.legal.terms}}"]);
    expect(b.find((x) => x.id === "withdraw")!.data["paras"]).toEqual(["{{order.legal.withdrawal_info|This text has not been written yet.}}"]);
    expect(when("withdraw")).toBe("order.legal.version");
    expect(when("withdraw-title")).toBe("order.legal.version");
    // An order with no version, while the shop has texts now: one line saying where its terms are.
    const older = b.find((x) => x.id === "legal-older")!;
    expect(older.data["onlyWithout"]).toBe("order.legal.version");
    expect(older.showWhen?.var).toBe("legal.version");
    const form = b.find((x) => x.id === "form")!.data["paras"] as string[];
    expect(form[1]).toBe("To {{legal.business.name}}, {{legal.business.address|}}, {{legal.business.email|}}:");
    expect(form).toContain("Name of consumer(s),");
  });

  it("every copy of an order's confirmation keeps its legal blocks, whoever edited it (mustCarry)", () => {
    const templates = buildManifest()["emailTemplates"] as { key: string; mustCarry?: string[]; locales: Record<string, { blocks: Block[] }> }[];
    for (const kind of ["order-paid", "order-transfer"]) {
      const t = templates.find((x) => x.key === `ecommerce-shop-${kind}`)!;
      expect(t.mustCarry).toEqual(["keep-it", "terms-title", "terms", "withdraw-title", "withdraw", "form-title", "form", "legal-older"]);
      for (const [tag, locale] of Object.entries(t.locales)) for (const id of t.mustCarry!) expect(locale.blocks.map((x) => x.id), `${kind} ${tag} ${id}`).toContain(id);
    }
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

describe("the legal texts Adminium keeps (0.3.86)", () => {
  it("names the four texts, the EU-only two, the EU answer, the business's columns and the settings texts to copy in once", () => {
    expect(buildManifest()["legal"]).toEqual(LEGAL);
    expect(LEGAL.kinds).toEqual(["legal_notice", "privacy", "terms", "withdrawal_info"]);
    expect(LEGAL.whenEu).toEqual(["terms", "withdrawal_info"]);
    expect(LEGAL.identity).toEqual({ table: "settings", name: "shop_name", address: ["address_line1", "address_line2", "town_line"], email: "email", phone: "phone" });
    expect(LEGAL.import.settings.columns).toEqual({ legal_notice: "legal_notice", privacy: "privacy", terms: "terms", withdrawal_info: "withdrawal_info" });
    for (const c of [...Object.values(LEGAL.import.settings.columns), ...LEGAL.identity.address, LEGAL.identity.name, LEGAL.identity.email, LEGAL.identity.phone, LEGAL.eu.column]) expect(column("settings", c), c).toBeDefined();
  });

  it("answers the EU switch as a yes or a no: eu_on's empty is a no, never 'not said'", () => {
    const rules = column("settings", "eu_answer").rules as { formula: never };
    expect(evaluateFormula(rules.formula, { eu_on: 1 }, 0)).toBe("1");
    expect(evaluateFormula(rules.formula, { eu_on: null }, 0)).toBe("0");
  });

  it("writes the postcode and town on one line for the business's address", () => {
    const rules = column("settings", "town_line").rules as { formula: never };
    expect(evaluateFormula(rules.formula, { zip: "10969", city: "Berlin" }, 0)).toBe("10969 Berlin");
  });

  it("keeps on each order the version it was placed under, its acceptance and whether it was assumed; every door that places one may send it", () => {
    expect(column("orders", "legal_version")).toMatchObject({ type: "text", nullable: true, maxLength: 30, rules: { legalVersion: { acceptedAt: "terms_accepted_at", assumed: "legal_assumed" } } });
    expect(column("orders", "terms_accepted_at")).toMatchObject({ type: "timestamptz", nullable: true });
    expect(column("orders", "legal_assumed")).toMatchObject({ type: "bool", nullable: true });
    const doors = (PUBLIC_ACCESS as Record<string, unknown>[]).filter((e) => e["table"] === "orders" && (e["methods"] as string[]).includes("POST"));
    expect(doors.length).toBeGreaterThan(0);
    for (const door of doors) expect(door["writable"]).toContain("legal_version");
    // Adminium's own: no door writes the acceptance or the mark.
    for (const door of doors) expect(door["writable"]).not.toEqual(expect.arrayContaining(["terms_accepted_at"]));
  });

  it("lets the owner, and no desk-only role, write this install's legal texts in Studio", () => {
    const has = (key: string) => ROLES.find((r) => r.key === key)!.permissions.includes("legal:@:edit");
    expect(has("owner")).toBe(true);
    expect(has("manager")).toBe(false);
    expect(has("packer")).toBe(false);
  });
});
