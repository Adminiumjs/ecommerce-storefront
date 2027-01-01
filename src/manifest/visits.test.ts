/**
 * WHAT THE OWNER'S VISITORS TAB COUNTS OF THE SHOP (Adminium 0.3.98): a look at one product, and nothing else; the
 * manifest asks for the release that reads the word, passes its validator there, and an older floor refuses it.
 */
import { describe, expect, it } from "vitest";

import { validateManifest } from "@adminiumjs/manifest";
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

  it("ask for a floor that reads the words (0.3.98 counts, 0.4.0-rc.5 publishes reviews) and pass its validator; an older floor refuses them", () => {
    expect(MIN_ADMINIUM).toBe("0.4.29");
    expect(shipped.compatibility["minAdminiumVersion"]).toBe(MIN_ADMINIUM);
    const now = validateManifest(shipped);
    expect(now.ok ? [] : now.issues).toEqual([]);
    const older = validateManifest({ ...shipped, compatibility: { ...shipped.compatibility, minAdminiumVersion: "0.3.96" } });
    expect(older.ok ? [] : older.issues.map((i) => JSON.stringify(i.path))).toEqual(expect.arrayContaining([expect.stringContaining("review.publish"), expect.stringContaining("counted")]));
    // An rc before the review word's `publish` reads it not.
    const rc4 = validateManifest({ ...shipped, compatibility: { ...shipped.compatibility, minAdminiumVersion: "0.4.0-rc.4" } });
    expect(rc4.ok ? [] : rc4.issues.map((i) => JSON.stringify(i.path))).toContainEqual(expect.stringContaining("review.publish"));
    // 0.4.28 opens a receipt whatever state its order is in: it knows no `when`.
    const always = validateManifest({ ...shipped, compatibility: { ...shipped.compatibility, minAdminiumVersion: "0.4.28" } });
    expect(always.ok ? [] : always.issues.map((i) => JSON.stringify(i.path))).toEqual([expect.stringContaining("documents"), expect.stringContaining("documents")]);
    // 0.4.16 takes eight suggested add-ons (Deliveries is the ninth), and does not know a posting as a copy of a person.
    const eight = validateManifest({ ...shipped, compatibility: { ...shipped.compatibility, minAdminiumVersion: "0.4.16" } });
    expect(eight.ok ? [] : eight.issues.map((i) => JSON.stringify(i.path))).toEqual([expect.stringMatching(/^"people\.0\.copies\.\d+\.posting"$/), expect.stringContaining("documents"), expect.stringContaining("documents"), expect.stringContaining("addOns.suggests")]);
  });
});
