/**
 * @vitest-environment jsdom
 *
 * THE SKIN PANE'S TWO READS ON A REAL INSTALL (`adminiumDesk.ts`, plan 86
 * N14): the skin package the shop wears, from the customer side's
 * `surface-config.json` (its name, and `"set": "server"` when the server's
 * admin chose it for every shop), and whether this person may open Studio ›
 * Skins (the bootstrap's `systemActions` holds `manifests.manage`; a refusal
 * is a no).
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { AdminiumDesk } from "./adminiumDesk.ts";
import type { SessionTransport } from "./transport/sessionSource.ts";
import type { StaffConfig } from "./transport/staffConnection.ts";

const CONFIG = { installId: null, addOns: {}, csrfToken: null } as unknown as StaffConfig;

/** A door on the shop's staff side, its customer config and its bootstrap as given. */
function door(served: unknown, boot: (() => unknown) | null = () => ({ data: {} })): AdminiumDesk {
  const fetchImpl = (async (url: string) => {
    if (!String(url).endsWith("/apps/ecommerce-shop/customer/surface-config.json")) return new Response(null, { status: 404 });
    return served === undefined ? new Response(null, { status: 404 }) : Response.json(served);
  }) as typeof fetch;
  const transport = {
    get: async (path: string) => {
      expect(path).toBe("/api/v1/bootstrap");
      if (boot === null) throw new Error("refused");
      return boot();
    },
  } as unknown as SessionTransport;
  return new AdminiumDesk(transport, CONFIG, { fetchImpl });
}

beforeEach(() => window.history.pushState({}, "", "/apps/ecommerce-shop/staff/"));
afterEach(() => window.history.pushState({}, "", "/"));

describe("the skin package the shop wears", () => {
  it("is none without a skin entry, or without a served config", async () => {
    expect(await door({ skin: null }).skinPackage()).toBeNull();
    expect(await door(undefined).skinPackage()).toBeNull();
  });

  it("is the package's name, chosen for this shop", async () => {
    expect(await door({ skin: { key: "fennick", name: "Fennick House" } }).skinPackage()).toEqual({ name: "Fennick House", server: false });
    expect(await door({ skin: { key: "fennick" } }).skinPackage()).toEqual({ name: "fennick", server: false });
  });

  it("says when the server's admin chose it for every shop", async () => {
    expect(await door({ skin: { key: "fennick", name: "Fennick House", set: "server" } }).skinPackage()).toEqual({ name: "Fennick House", server: true });
    expect(await door({ skin: { key: "fennick", name: "Fennick House", set: "shop" } }).skinPackage()).toEqual({ name: "Fennick House", server: false });
  });
});

describe("Studio › Skins", () => {
  it("may be opened by someone whose bootstrap holds manifests.manage", async () => {
    expect(await door(undefined, () => ({ data: { systemActions: ["manifests.manage", "users.manage"] } })).mayOpenStudioSkins()).toBe(true);
  });

  it("may not otherwise: another right, none named, or the bootstrap refused", async () => {
    expect(await door(undefined, () => ({ data: { systemActions: ["users.manage"] } })).mayOpenStudioSkins()).toBe(false);
    expect(await door(undefined, () => ({ data: {} })).mayOpenStudioSkins()).toBe(false);
    expect(await door(undefined, null).mayOpenStudioSkins()).toBe(false);
  });
});
