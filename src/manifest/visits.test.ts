/**
 * WHAT THE OWNER'S VISITORS TAB COUNTS OF THE SHOP (Adminium 0.3.98): a look at one product, and nothing else; the
 * manifest asks for the release that reads the word, passes its validator there, and an older floor refuses it.
 */
import { describe, expect, it } from "vitest";

import { validateManifest } from "../testing/manifest/validate.ts";
import { buildManifest, MIN_ADMINIUM } from "./build.ts";
import { COUNTED_PRODUCTS } from "./public.ts";

type Json = Record<string, unknown>;
const shipped = buildManifest() as Json & { publicAccess: Json[]; compatibility: Json };

describe("counted entries", () => {
  it("count a look at one product, under the desk's own name, and nothing else", () => {
    const counted = shipped.publicAccess.filter((e) => e["counted"] !== undefined);
    expect(counted.map((e) => [e["key"] ?? "customer", e["table"], e["counted"]])).toEqual([["customer", "products", "Products"]]);
    expect(COUNTED_PRODUCTS).toBe("Products");
    // Only an entry anyone reads, that only reads: never a shopper's own row.
    expect(counted[0]!["methods"]).toEqual(["GET"]);
    for (const word of ["claim", "claimedBy", "visibleWith", "level"]) expect(counted[0]![word], word).toBeUndefined();
  });

  it("ask for a floor that reads the word (0.3.98 or later) and pass its validator; an older floor refuses it", () => {
    expect(MIN_ADMINIUM).toBe("0.3.99");
    expect(shipped.compatibility["minAdminiumVersion"]).toBe(MIN_ADMINIUM);
    const now = validateManifest(shipped);
    expect(now.ok ? [] : now.issues).toEqual([]);
    const older = validateManifest({ ...shipped, compatibility: { ...shipped.compatibility, minAdminiumVersion: "0.3.96" } });
    expect(older.ok ? [] : older.issues.map((i) => JSON.stringify(i.path))).toEqual([expect.stringContaining("counted")]);
  });
});
