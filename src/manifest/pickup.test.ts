/**
 * An order and the service it goes with agree on pickup (`orders.offer_id`'s `linkable.same`). Adminium judges that
 * pair on the values a write carries, with its entry's defaults merged in, never on the column's own database
 * default: a goods order that leaves `pickup` out reads as empty and matches no service. 0.2.23 shipped so, and
 * every basket's dry run was refused (owner, 2026-12-01).
 */
import { describe, expect, it } from "vitest";

import manifest from "../../manifest.json" with { type: "json" };

type Entry = { table: string; writable?: string[]; defaults?: Record<string, unknown> };
type Col = { ref: string; rules?: { copy?: unknown; linkable?: { same?: { column: string; as: string }[] } } };

const orders = (manifest.requiredSchema.tables as { ref: string; columns: Col[] }[]).find((t) => t.ref === "orders")!;
const entries = (manifest.publicAccess as Entry[]).filter((e) => e.table === "orders" && (e.writable ?? []).includes("offer_id"));

describe("an order's service, and pickup", () => {
  it("is written by three parcel doors and three pickup doors (the last of each takes no e-mail), each saying which it is", () => {
    expect(entries.map((e) => e.defaults?.["pickup"])).toEqual([false, false, true, true, false, true]);
    expect(entries.map((e) => (e.writable ?? []).includes("email"))).toEqual([true, true, true, true, false, false]);
  });

  it("gives every pair of the offer's `same` a value from the write: written, an entry default, or copied", () => {
    const pairs = orders.columns.find((c) => c.ref === "offer_id")!.rules!.linkable!.same!;
    for (const entry of entries) {
      for (const pair of pairs) {
        const own = orders.columns.find((c) => c.ref === pair.as)!;
        const filled = (entry.writable ?? []).includes(pair.as) || Object.prototype.hasOwnProperty.call(entry.defaults ?? {}, pair.as) || own.rules?.copy !== undefined;
        expect(filled, `${pair.as} on an entry with defaults ${JSON.stringify(entry.defaults)}`).toBe(true);
      }
    }
  });
});
