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
 *  - 1.6 (kit 1.3) only takes the owner's pages in the site format.
 *  - 1.7 (plan 91) only adds the reviews' two rules screens and the `reviews` route.
 *  - The manifest says the contract the build speaks.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { contractProblems, parseContract, validateSkin, type SkinContract } from "@adminiumjs/skin-kit";
import { kebabView } from "@adminiumjs/skin-kit/boot";
import { assertAdditive, contractConformance, diffContracts } from "@adminiumjs/skin-kit/testing";
import { describe, expect, it } from "vitest";

import type { TFunction } from "../../i18n/index.tsx";
import { CATEGORY_ICONS } from "../../manifest/tables.ts";
import { SHOP_VIEWS } from "../route.ts";
import { FREE, SKIN } from "./kit.tsx";
import { BENEFIT_ICONS } from "./northline.tsx";
import { FIXED_ROUTES, HOST_IDS, RULES_SLOTS, SLOT_HOSTS, SLOT_IDS } from "./props.ts";
import { WORDS } from "./slot.tsx";

const root = join(__dirname, "..", "..", "..");
const read = (path: string): unknown => JSON.parse(readFileSync(join(root, path), "utf8"));
const contract = read("public/skin-contract.json") as SkinContract;

describe("the shop's skin contract", () => {
  it("is a contract the kit reads", () => {
    expect(contractProblems(contract)).toEqual([]);
    expect(parseContract(contract).app).toBe("ecommerce-shop");
  });

  it("names what the shop's own code draws, and every view of its router once (the kit's conformance)", () => {
    const key = ((k: string) => k) as unknown as TFunction;
    const problems = contractConformance(contract, {
      slots: SLOT_IDS,
      hosts: HOST_IDS,
      slotHosts: SLOT_HOSTS,
      rulesSlots: RULES_SLOTS,
      routes: FIXED_ROUTES,
      // Every icon the shop can hand a slot: the category choices, the promises' icons, the stand-in.
      icons: [...CATEGORY_ICONS, ...Object.keys(BENEFIT_ICONS), "package"],
      words: Object.fromEntries(SLOT_IDS.map((id) => [id, Object.keys(WORDS[id](key))])),
      views: SHOP_VIEWS.map(kebabView),
      free: FREE,
    });
    expect(problems).toEqual([]);
  });

  it("fails closed: the views a skin dresses are the ones contract 1.3 left free, by name, and every other is a rules screen", () => {
    expect(SHOP_VIEWS.filter((v) => SKIN.screenOf(v) === "free").map(kebabView).sort()).toEqual([...FREE].sort());
    // The surface's gate is in no list of the contract: the shop's own, a rules screen.
    expect(SKIN.screenOf("gate")).toBe("rules");
    // A view the shop might add later, listed nowhere, is a rules screen until it is named free.
    expect(SKIN.isRulesScreen("someNewView")).toBe(true);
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

  it("takes its pages in the site format and changes nothing else (1.6, kit 1.3): a 1.5 skin fits as it is", () => {
    expect(contract.kit).toBe("1.3");
    expect(parseContract(contract).pages).toEqual({ prefix: "/pages/", format: 2 });
    // 1.6 against 1.5, as released: 1.7 adds more (below).
    const changes = diffContracts(read("skin-contracts/1.5.json") as SkinContract, read("skin-contracts/1.6.json") as SkinContract);
    expect(changes.map((c) => `${c.kind} ${c.path} ${c.what}`)).toEqual(["additive pages.format takes its pages in the site format"]);
    const manifest = read("skins/fernlight/manifest.json") as { addOn: { skin: { assets: string[] } } };
    expect(validateSkin(read("skins/fernlight/skin.json"), contract, { files: manifest.addOn.skin.assets }).problems).toEqual([]);
  });

  it("moves only the contract button's corner (1.8): a 1.7 skin fits as it is", () => {
    expect(contract.contract).toBe("1.8");
    expect(contract.kit).toBe("1.3");
    const changes = diffContracts(read("skin-contracts/1.7.json") as SkinContract, contract);
    expect(changes.map((c) => [c.kind, c.path])).toEqual([["additive", "contractRadius"]]);
    expect(read("skin-contracts/1.8.json")).toEqual(contract);
  });

  it("adds the reviews' two rules screens and their route, and changes nothing else (1.7): a 1.6 skin fits as it is", () => {
    const reviews = read("skin-contracts/1.7.json") as SkinContract;
    const changes = diffContracts(read("skin-contracts/1.6.json") as SkinContract, reviews);
    expect(changes.every((c) => c.kind === "additive"), JSON.stringify(changes)).toBe(true);
    expect(changes.map((c) => c.path).sort()).toEqual(changes.map((c) => c.path).filter((p) => /route|screen|rules/.test(p)).sort());
    expect(SKIN.screenOf("reviews")).toBe("rules");
    expect(SKIN.screenOf("review")).toBe("rules");
    const manifest = read("skins/fernlight/manifest.json") as { addOn: { skin: { assets: string[] } } };
    expect(validateSkin(read("skins/fernlight/skin.json"), contract, { files: manifest.addOn.skin.assets }).problems).toEqual([]);
  });

  it("pins the contract button's corner the shop draws it with (kit 1.2's contractRadius)", () => {
    const tokens = readFileSync(join(root, "src/styles/tokens.css"), "utf8");
    const drawn = /--app-contract-radius:\s*([^;]+);/.exec(tokens)?.[1]?.trim();
    expect(contract.contractRadius).toBe(drawn);
  });

  it("is the contract the manifest says the customer side speaks", () => {
    const manifest = read("manifest.json") as { frontends: { side: string; skin?: { contract: string } }[] };
    expect(manifest.frontends.find((f) => f.side === "customer")?.skin?.contract).toBe(contract.contract);
  });
});
