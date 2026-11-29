/**
 * THE SHOP'S SKIN CONTRACT, HELD (plan 83 OS-C1).
 *
 *  - `public/skin-contract.json` is a contract the kit reads, and it says what
 *    the shop's own code does: the same slots, hosts, routes, rules slots and
 *    icons as `props.ts`, `hosts.tsx` and the icon set.
 *  - A minor only adds: every released contract in `skin-contracts/` stays
 *    additive to the current one (the kit's `assertAdditive`).
 *  - The old skin fits the new shop: Fernlight, the example package, still
 *    passes the kit's checks against the current contract.
 *  - The manifest says the contract the build speaks.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { contractProblems, parseContract, validateSkin, type SkinContract } from "@adminiumjs/skin-kit";
import { assertAdditive } from "@adminiumjs/skin-kit/testing";
import { describe, expect, it } from "vitest";

import { CATEGORY_ICONS } from "../../manifest/tables.ts";
import { BENEFIT_ICONS } from "./northline.tsx";
import { FIXED_ROUTES, HOST_IDS, RULES_SLOTS, SLOT_HOSTS, SLOT_IDS } from "./props.ts";

const root = join(__dirname, "..", "..", "..");
const read = (path: string): unknown => JSON.parse(readFileSync(join(root, path), "utf8"));
const contract = read("public/skin-contract.json") as SkinContract;

describe("the shop's skin contract", () => {
  it("is a contract the kit reads", () => {
    expect(contractProblems(contract)).toEqual([]);
    expect(parseContract(contract).app).toBe("ecommerce-shop");
  });

  it("names what the shop's own code draws", () => {
    expect(Object.keys(contract.slots).sort()).toEqual([...SLOT_IDS].sort());
    expect(Object.keys(contract.hosts).sort()).toEqual([...HOST_IDS].sort());
    for (const id of SLOT_IDS) expect(contract.slots[id]?.hosts ?? [], id).toEqual(SLOT_HOSTS[id] ?? []);
    expect([...contract.rulesSlots].sort()).toEqual([...RULES_SLOTS].sort());
    expect([...contract.routes].sort()).toEqual([...FIXED_ROUTES].sort());
    // Every icon the shop can hand a slot: the category choices, the promises' icons, the stand-in.
    for (const icon of [...CATEGORY_ICONS, ...Object.keys(BENEFIT_ICONS), "package"]) expect(contract.icons, icon).toContain(icon);
  });

  it("only adds within a major", () => {
    for (const file of readdirSync(join(root, "skin-contracts"))) {
      const released = read(join("skin-contracts", file)) as SkinContract;
      if (released.contract.split(".")[0] === contract.contract.split(".")[0]) expect(() => assertAdditive(released, contract), file).not.toThrow();
    }
  });

  it("still fits the example skin, Fernlight", () => {
    const manifest = read("skins/fernlight/manifest.json") as { addOn: { skin: { of: { app: string; contract: string }; assets: string[] } } };
    expect(manifest.addOn.skin.of.app).toBe("ecommerce-shop");
    const result = validateSkin(read("skins/fernlight/skin.json"), contract, { files: manifest.addOn.skin.assets });
    expect(result.problems).toEqual([]);
  });

  it("is the contract the manifest says the customer side speaks", () => {
    const manifest = read("manifest.json") as { frontends: { side: string; skin?: { contract: string } }[] };
    expect(manifest.frontends.find((f) => f.side === "customer")?.skin?.contract).toBe(contract.contract);
  });
});
