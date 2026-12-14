/**
 * The desk's own part of the staff config: the wrapper asks nothing outside a hosted staff build, and hands the
 * document's words to the app. Reading the document is the kit's, and tested there.
 */
import { loadStaffConfig as loadServed } from "@adminiumjs/app-kit/staff";
import { afterEach, describe, expect, it, vi } from "vitest";

import { servedLanguages } from "../../i18n/served.ts";
import { loadStaffConfig, onStaffDocument } from "./staffConnection.ts";

const ok = (doc: unknown) => vi.fn(async () => new Response(JSON.stringify(doc), { status: 200, headers: { "content-type": "application/json" } })) as unknown as typeof fetch;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the staff config", () => {
  it("is null outside a hosted staff build, and asks nothing", async () => {
    const fetchImpl = ok({});
    vi.stubGlobal("fetch", fetchImpl);
    vi.stubGlobal("location", { pathname: "/apps/ecommerce-shop/staff/orders" });
    expect(await loadStaffConfig()).toBeNull();
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("hands the server's languages to the desk's words", async () => {
    const doc = { connectionId: "con_7", languages: [{ tag: "de-DE", name: "Deutsch" }] };
    const config = await loadServed({ hosted: true, base: "/apps/ecommerce-shop/staff/", pathname: null, fetch: ok(doc), onDocument: onStaffDocument });
    expect(config?.connectionId).toBe("con_7");
    expect(servedLanguages()?.map((l) => l.tag)).toContain("de-DE");
  });

  it("says nothing of payments or access where the server said nothing: the desk reads them off", async () => {
    const config = await loadServed({ hosted: true, base: "/apps/ecommerce-shop/staff/", pathname: null, fetch: ok({ connectionId: "con_7" }), onDocument: onStaffDocument });
    expect([config?.payments, config?.access, config?.installId]).toEqual([null, null, null]);
  });
});
