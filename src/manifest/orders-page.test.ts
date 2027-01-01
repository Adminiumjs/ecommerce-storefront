/**
 * The Orders list opens on what an order is and what it came to: its number, when, who, its state, its kind and its
 * money. Left to itself, Adminium showed the table's first columns, goods among them and no total, so a gift card
 * order (no goods) read €0.
 */
import { describe, expect, it } from "vitest";

import { PAY_HELP, pages, STATUS_HELP } from "./pages.ts";
import { ROLES } from "./roles.ts";
import { TABLES } from "./tables.ts";

describe("the Orders list", () => {
  it("opens on the number, the date, the name, the e-mail and phone, the state, the total and what is due: eight, Adminium's most", () => {
    const orders = (pages() as { ref: string; config: { columns?: string[] } }[]).find((page) => page.ref === "ecommerce-orders");
    expect(orders?.config.columns).toEqual(["number", "placed_at", "name", "email", "phone", "status", "total", "due"]);
  });
});

describe("an order the owner types in", () => {
  const limits = (role: string) => (ROLES as { key: string; limits?: Record<string, { creatable?: string[]; creatableValues?: Record<string, string[]> }> }[]).find((one) => one.key === role)!.limits!["orders"]!;

  it("is paid in cash or by a bank transfer, and starts being paid or waiting for the transfer; online is the shop's own doors'", () => {
    expect(limits("owner").creatable).toEqual(expect.arrayContaining(["status", "pay_method"]));
    expect(limits("owner").creatableValues).toEqual({ status: ["paying", "awaiting_transfer"], pay_method: ["cash", "transfer"] });
    // The manager has the desk alone, which sells for cash.
    expect(limits("manager").creatableValues).toEqual({ pay_method: ["cash"] });
    expect(limits("manager").creatable).not.toContain("status");
  });

  it("never stands as being paid when a transfer is to pay it, as the clock would end it within minutes, nor waits for a transfer when cash does", () => {
    const pay = TABLES.find((one) => one.ref === "orders")!.columns.find((one) => one.ref === "pay_method")!;
    expect(pay.rules?.["changes"]).toEqual([{ to: ["transfer"], while: { column: "status", in: ["awaiting_transfer", "paid", "packed", "shipped", "sent", "handed", "cancelled"] } }, { to: ["cash"], while: { column: "status", in: ["paying", "paid", "packed", "shipped", "sent", "handed", "cancelled"] } }]);
  });

  it("says at both fields what to choose, in eight languages, naming the choices as the form shows them", () => {
    const form = (pages() as unknown as { ref: string; config: { form: { sections: { fields: { column?: string; help?: Record<string, string> }[] }[] } } }[]).find((page) => page.ref === "ecommerce-orders")!.config.form;
    const help = (column: string) => form.sections.flatMap((section) => section.fields).find((field) => field.column === column)!.help!;
    expect([help("status")["en-US"], help("pay_method")["en-US"]]).toEqual([STATUS_HELP, PAY_HELP]);
    const orders = TABLES.find((one) => one.ref === "orders")!.columns as unknown as { ref: string; enumLabels?: Record<string, Record<string, string>> }[];
    const words = JSON.stringify(orders.find((one) => one.ref === "status"));
    for (const [tag, text] of [...Object.entries(help("status")), ...Object.entries(help("pay_method"))]) {
      expect(text.length, tag).toBeLessThanOrEqual(200);
      const quoted = [...text.matchAll(/[“„«「]\s?([^”“»」]+?)\s?[”“»」]/g)].map((match) => match[1]!);
      expect(quoted.length, `${tag}: ${text}`).toBeGreaterThan(0);
      const choices = words + JSON.stringify(orders.find((one) => one.ref === "pay_method"));
      for (const one of quoted) expect(choices, `${tag}: ${one}`).toContain(one);
    }
    expect(Object.keys(help("status"))).toHaveLength(8);
  });
});
