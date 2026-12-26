/**
 * Our own van: what the manifest says to Deliveries of an order, and what it hears back.
 */
import { validateManifest } from "@adminiumjs/manifest";
import { describe, expect, it } from "vitest";

import { buildManifest } from "./build.ts";
import { DELIVERY_SELECT } from "./public.ts";
import { DELIVERIES, HEARD, HEARS, VAN_FEATURE } from "./van.ts";

type Json = Record<string, unknown>;
type Table = { ref: string; columns: (Json & { ref: string; rules?: Json })[]; postings?: Json[] };
type Shipped = Json & {
  addOns: { suggests: { key: string }[]; features: { id: string; requires: string[] }[] };
  requiredSchema: { tables: Table[] };
  publicAccess: (Json & { table: string; select?: string[]; writable?: string[] })[];
  roles: { key: string; limits?: Record<string, { readable?: string[]; writable?: string[]; creatable?: string[] }> }[];
  outbox: { producers: (Json & { kind: string; onChange?: Json })[] };
};
const shipped = buildManifest() as unknown as Shipped;
const table = (doc: Shipped, ref: string) => doc.requiredSchema.tables.find((t) => t.ref === ref)!;
const issues = (doc: unknown) => {
  const read = validateManifest(doc);
  return read.ok ? [] : read.issues.map((i) => JSON.stringify(i.path));
};

describe("Deliveries in the manifest", () => {
  it("is offered as the ninth add-on, unticked, for a feature of its own that the three postings need", () => {
    expect(issues(shipped)).toEqual([]);
    expect(shipped.addOns.suggests).toHaveLength(9);
    expect(shipped.addOns.suggests.at(-1)).toMatchObject({ key: DELIVERIES, range: "^1.0.58" });
    expect(shipped.addOns.suggests.at(-1)).not.toHaveProperty("checked");
    expect(shipped.addOns.features).toContainEqual(expect.objectContaining({ id: VAN_FEATURE, requires: [DELIVERIES] }));
    const postings = shipped.requiredSchema.tables.flatMap((t) => (t.postings ?? []).filter((p) => p["needs"] === VAN_FEATURE).map((p) => [t.ref, p["id"]]));
    expect(postings).toEqual([["orders", "van"], ["orders", "van-address"], ["order_lines", "van-line"]]);
  });

  it("never hands the van the buyer's own words on a piece, nor the shop's note", () => {
    const told = [...table(shipped, "orders").postings!, ...table(shipped, "order_lines").postings!]
      .filter((p) => p["needs"] === VAN_FEATURE)
      .flatMap((p) => Object.values(p["map"] as Json));
    for (const kept of ["line_label", "staff_note", "transfer_note", "text"]) expect(told, kept).not.toContain(kept);
    expect(told).toContain("number");
  });
});

describe("what Deliveries answers", () => {
  const orders = table(shipped, "orders");
  it("has a column for each thing it hears: empty until an answer comes, and nobody's to type", () => {
    for (const ref of HEARD) {
      const column = orders.columns.find((c) => c.ref === ref)!;
      expect(column["nullable"], ref).toBe(true);
      expect(column["default"], ref).toBeUndefined();
      // No copy, formula, stamp or guard beside it: an answer is the only writer.
      expect(Object.keys(column.rules!).filter((word) => word !== "personal" && word !== "enumLabels"), ref).toEqual([]);
    }
    for (const entry of shipped.publicAccess) for (const ref of HEARD) expect(entry.writable ?? [], ref).not.toContain(ref);
    const typed = shipped.roles.flatMap((r) => [...(r.limits?.["orders"]?.writable ?? []), ...(r.limits?.["orders"]?.creatable ?? [])]);
    expect(typed).toContain("staff_note");
    for (const ref of HEARD) expect(typed, ref).not.toContain(ref);
  });

  it("is read whole by everybody who reads it: how it ended too", () => {
    for (const role of shipped.roles) {
      const reads = role.limits?.["orders"]?.readable;
      if (reads === undefined) continue;
      for (const ref of [...HEARD, "delivery_how"]) expect(reads, `${role.key} ${ref}`).toContain(ref);
    }
  });

  it("reaches the customer as days, times and a figure: never a reason in the shop's own words, nor the stop's state", () => {
    const shown = new Set(shipped.publicAccess.filter((e) => e.table === "orders").flatMap((e) => e.select ?? []));
    for (const ref of DELIVERY_SELECT) expect(shown.has(ref), ref).toBe(true);
    for (const kept of ["delivery_note", "delivery_state", "van_receipt"]) expect(shown.has(kept), kept).toBe(false);
    expect(Object.keys(HEARS)).toContain("delivery_note");
  });
});

describe("an order that goes with the van", () => {
  it("gets no shipped e-mail while Deliveries tells its customer, and is asked for a review only once delivered", () => {
    const alone = { column: "van_tells", isNull: true };
    const on = (kind: string) => shipped.outbox.producers.filter((p) => p.kind === kind);
    expect(on("order-shipped").map((p) => p.onChange?.["where"])).toEqual([alone]);
    for (const kind of ["review-request", "review-reminder"]) {
      expect(on(kind).find((p) => p.onChange?.["to"] === "shipped")!.onChange!["where"], kind).toContainEqual(alone);
      expect(on(kind).some((p) => p.onChange?.["column"] === "delivery_state" && p.onChange["to"] === "delivered"), kind).toBe(true);
    }
  });

  it("is never a pickup too: neither can be switched on while the other is", () => {
    const service = table(shipped, "shipping_services").columns;
    const guard = (ref: string) => (service.find((c) => c.ref === ref)!.rules!["changes"] as Json[])[0];
    for (const ref of ["own_van", "pickup"]) expect(guard(ref), ref).toEqual({ to: [true], while: { column: "both_ways", in: [0] } });
  });
});
