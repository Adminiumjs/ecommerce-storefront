/**
 * Our own van: the manifest with Deliveries named and without, what each says of an order, and the day the one line
 * in `van.ts` is to be switched.
 */
import { validateManifest } from "@adminiumjs/manifest";
import { describe, expect, it } from "vitest";

import { buildManifest } from "./build.ts";
import { DELIVERY_SELECT } from "./public.ts";
import { DELIVERIES, DELIVERIES_NAMED, HEARD, HEARS, VAN_FEATURE } from "./van.ts";

type Json = Record<string, unknown>;
type Table = { ref: string; columns: (Json & { ref: string; rules?: Json })[]; postings?: Json[] };
type Shipped = Json & {
  addOns: { suggests: { key: string }[]; features: { id: string; requires: string[] }[] };
  requiredSchema: { tables: Table[] };
  publicAccess: (Json & { table: string; select?: string[]; writable?: string[] })[];
  roles: { key: string; limits?: Record<string, { readable?: string[]; writable?: string[]; creatable?: string[] }> }[];
  outbox: { producers: (Json & { kind: string; onChange?: Json })[] };
};
const without = buildManifest({ van: false }) as unknown as Shipped;
/** With the van, on an Adminium that takes eight suggestions: one the van has nothing to do with makes room. */
const withVan = buildManifest({ van: true, insteadOf: "live-chat" }) as unknown as Shipped;
const table = (doc: Shipped, ref: string) => doc.requiredSchema.tables.find((t) => t.ref === ref)!;
const issues = (doc: unknown) => {
  const read = validateManifest(doc);
  return read.ok ? [] : read.issues.map((i) => JSON.stringify(i.path));
};

describe("Deliveries in the manifest", () => {
  it("is named as soon as the Adminium this app asks for takes a ninth suggestion, and not before", () => {
    const taken = issues(buildManifest({ van: true })).length === 0;
    // Red with `taken` true: this app's floor now takes more than eight. Set DELIVERIES_NAMED in src/van.ts to true, run
    // `npm run manifest`, add `deliveries` to the contract workflow's add-ons, and say it in the README.
    // Red with `taken` false: the line was switched on before MIN_ADMINIUM reached an Adminium that takes nine.
    expect(DELIVERIES_NAMED).toBe(taken);
  });

  it("passes the validator either way, and differs in the add-on, its feature and the three postings alone", () => {
    expect(issues(without)).toEqual([]);
    expect(issues(withVan)).toEqual([]);
    expect(JSON.stringify(without)).not.toContain(`"${DELIVERIES}"`);
    const strip = (doc: Shipped) => ({
      ...doc,
      addOns: null,
      requiredSchema: { ...doc.requiredSchema, tables: doc.requiredSchema.tables.map((t) => ({ ...t, postings: (t.postings ?? []).filter((p) => p["needs"] !== VAN_FEATURE) })) },
    });
    expect(strip(withVan)).toEqual(strip(without));
    expect(withVan.addOns.features).toContainEqual(expect.objectContaining({ id: VAN_FEATURE, requires: [DELIVERIES] }));
  });

  it("never hands the van the buyer's own words on a piece, nor the shop's note", () => {
    const told = [...table(withVan, "orders").postings!, ...table(withVan, "order_lines").postings!]
      .filter((p) => p["needs"] === VAN_FEATURE)
      .flatMap((p) => Object.values(p["map"] as Json));
    for (const kept of ["line_label", "staff_note", "transfer_note", "text"]) expect(told, kept).not.toContain(kept);
    expect(told).toContain("number");
  });
});

describe("what Deliveries answers", () => {
  const orders = table(without, "orders");
  it("has a column for each thing it hears: empty until an answer comes, and nobody's to type", () => {
    for (const ref of HEARD) {
      const column = orders.columns.find((c) => c.ref === ref)!;
      expect(column["nullable"], ref).toBe(true);
      expect(column["default"], ref).toBeUndefined();
      // No copy, formula, stamp or guard beside it: an answer is the only writer.
      expect(Object.keys(column.rules!).filter((word) => word !== "personal" && word !== "enumLabels"), ref).toEqual([]);
    }
    for (const entry of without.publicAccess) for (const ref of HEARD) expect(entry.writable ?? [], ref).not.toContain(ref);
    const typed = without.roles.flatMap((r) => [...(r.limits?.["orders"]?.writable ?? []), ...(r.limits?.["orders"]?.creatable ?? [])]);
    expect(typed).toContain("staff_note");
    for (const ref of HEARD) expect(typed, ref).not.toContain(ref);
  });

  it("is read whole by everybody who reads it: how it ended too", () => {
    for (const role of without.roles) {
      const reads = role.limits?.["orders"]?.readable;
      if (reads === undefined) continue;
      for (const ref of [...HEARD, "delivery_how"]) expect(reads, `${role.key} ${ref}`).toContain(ref);
    }
  });

  it("reaches the customer as days, times and a figure: never a reason in the shop's own words, nor the stop's state", () => {
    const shown = new Set(without.publicAccess.filter((e) => e.table === "orders").flatMap((e) => e.select ?? []));
    for (const ref of DELIVERY_SELECT) expect(shown.has(ref), ref).toBe(true);
    for (const kept of ["delivery_note", "delivery_state", "van_receipt"]) expect(shown.has(kept), kept).toBe(false);
    expect(Object.keys(HEARS)).toContain("delivery_note");
  });
});

describe("an order that goes with the van", () => {
  it("gets no shipped e-mail while Deliveries tells its customer, and is asked for a review only once delivered", () => {
    const alone = { column: "van_tells", isNull: true };
    const on = (kind: string) => without.outbox.producers.filter((p) => p.kind === kind);
    expect(on("order-shipped").map((p) => p.onChange?.["where"])).toEqual([alone]);
    for (const kind of ["review-request", "review-reminder"]) {
      expect(on(kind).find((p) => p.onChange?.["to"] === "shipped")!.onChange!["where"], kind).toContainEqual(alone);
      expect(on(kind).some((p) => p.onChange?.["column"] === "delivery_state" && p.onChange["to"] === "delivered"), kind).toBe(true);
    }
  });

  it("is never a pickup too: neither can be switched on while the other is", () => {
    const service = table(without, "shipping_services").columns;
    const guard = (ref: string) => (service.find((c) => c.ref === ref)!.rules!["changes"] as Json[])[0];
    for (const ref of ["own_van", "pickup"]) expect(guard(ref), ref).toEqual({ to: [true], while: { column: "both_ways", in: [0] } });
  });
});
