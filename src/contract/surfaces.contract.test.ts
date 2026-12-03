/**
 * THE LEGAL PAGES AND "CANCEL A CONTRACT" ON EVERY CUSTOMER SURFACE, ON A
 * BUILT ADMINIUM (plan 84, W1 and W2; Adminium 0.3.83).
 *
 * The app is installed as an operator installs it, with the manifest that
 * ships, whose settings (they carry the legal texts) and "Cancel a contract"
 * are marked `everySurface`. The owner adds a surface beside the shop's own,
 * "Members", open only to the customers the shop invited, on a domain of its
 * own. Then, as a browser on that domain asks:
 *
 * - a stranger is refused the catalogue with `401 SURFACE_SIGN_IN_REQUIRED`
 *   (the surface really is closed to them), and still reads the legal notice,
 *   the terms, the privacy text and the withdrawal information;
 * - the stranger sends "Cancel a contract" there, behind the human check, and
 *   gets the reference and the time back: § 356a BGB asks for no sign-in
 *   (product research, not legal advice);
 * - an order number with more than eight digits, or "which items" with more
 *   than six, is refused on its column and nothing is stored: the receipt
 *   quotes what was typed to any address, so it never carries a phone number;
 * - through the shop's own door, as its pages ask: the config names the
 *   surface; the stranger's first page is refused and heard as the sign-in
 *   gate, and what every surface keeps open still reads; an address not on
 *   the list signs in by the e-mailed code and is heard as not invited; an
 *   invited one signs in the same way and the shop opens;
 * - a surface the owner switched off, on its own domain, is still served to
 *   the shop (it keeps something open everywhere): its config says closed,
 *   its first page is refused `SURFACE_CLOSED`, and its legal texts read.
 *
 * It runs with `CONTRACT=1` where a built Adminium is, and says why it skipped
 * otherwise. Its ports start at `CONTRACT_PORT_BASE` (5560), three an engine.
 */
import { request } from "node:http";
import { rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { createPublicClient, newClientKey, PublicApiError, type PublicClient } from "@adminiumjs/public-client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { AdminiumShop } from "../shop/door.ts";
import type { SurfaceGate } from "../shop/port.ts";
import { readShop } from "../shop/served.ts";
import { appBundle, boot, Caller, ENGINES, missing, ok, PORTS_PER_ENGINE, until, type Engine, type Server } from "./harness.ts";
import { sinkMail } from "./mail.ts";
import { MANIFEST_TEXT } from "./release.ts";

const why = missing();
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the surfaces contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5560);
const DB = "p84_surfaces";
const ADMIN = { email: process.env["E2E_ADMIN_EMAIL"] ?? "e2e@adminium.local", password: process.env["E2E_ADMIN_PASSWORD"] ?? "adminium-e2e-password" };
/** Tuesday 18 August 2026, 11:40 in Portland. */
const CLOCK = Date.parse("2026-08-18T18:40:00Z");
/** The members' shop's own domain: a made-up one, never resolved (the request names it as its `Host`). */
const MEMBERS = "members.northline-shop.dev";
/** A surface the owner switched off, on a domain of its own. */
const SHUT = "closed.northline-shop.dev";
/** Made-up addresses on a domain not kept for examples: the mail goes to the sink. */
const MEMBER = "ana.member@northline-shoppers.dev";
const OUTSIDER = "olu.walkin@northline-shoppers.dev";
const TEXTS = {
  legal_notice: "Northline Outdoor LLC, 1400 NW Kearney St, Portland",
  terms: "Our terms of sale, as the shop wrote them.",
  privacy: "What we keep about you, and why.",
  withdrawal_info: "How to withdraw, in the shop's own words.",
};

type Row = Record<string, unknown>;

/**
 * A browser on one of the shop's domains: Node's fetch always says the address it dials as the `Host`, so this one
 * dials the server and says the domain, as a request that came through the domain's DNS does.
 */
function on(base: string, host: string): typeof fetch {
  const origin = `https://${host}`;
  return ((input: RequestInfo | URL, init?: RequestInit) =>
    new Promise<Response>((resolve, reject) => {
      const url = new URL(input instanceof Request ? input.url : String(input), base);
      const headers = Object.fromEntries(new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined)).entries());
      const req = request(
        { hostname: url.hostname, port: url.port, path: `${url.pathname}${url.search}`, method: init?.method ?? "GET", headers: { ...headers, host, origin } },
        (res) => {
          const chunks: Buffer[] = [];
          res.on("data", (chunk: Buffer) => chunks.push(chunk));
          res.on("end", () => {
            const status = res.statusCode ?? 500;
            const body = status === 204 || status === 304 ? null : Buffer.concat(chunks);
            const out = new Headers();
            for (const [name, value] of Object.entries(res.headers)) if (typeof value === "string") out.set(name, value);
            resolve(new Response(body, { status, headers: out }));
          });
        },
      );
      req.on("error", reject);
      if (init?.body !== undefined && init.body !== null) req.write(typeof init.body === "string" ? init.body : Buffer.from(init.body as ArrayBuffer));
      req.end();
    })) as typeof fetch;
}

describe.skipIf(why !== null)(`the legal pages and 'Cancel a contract' on every customer surface, on a built Adminium${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let server: Server;
      let staff: Caller;
      let connectionId = "";
      let key = "";
      /** A stranger's browser on the members' domain, through the shop's own key. */
      let stranger: PublicClient;
      const table = (ref: string) => `ecommerce_shop_${ref}`;
      const create = async (ref: string, values: Row): Promise<Row> => {
        const reply = await staff.post<{ data: Row }>(`/api/v1/data/${connectionId}/${table(ref)}`, { values });
        if (reply.status !== 201 && reply.status !== 200) throw new Error(`create ${ref}: ${reply.status} ${JSON.stringify(reply.body).slice(0, 800)}`);
        return (reply.body as { data: Row }).data;
      };
      const withdrawals = async (): Promise<Row[]> => ok(await staff.get<{ data: Row[] }>(`/api/v1/data/${connectionId}/${table("withdrawals")}?limit=100`)).data;

      /** One public read on `host`, as the client sends it: the status, Adminium's code, and the rows. */
      async function readOn(host: string, ref: string): Promise<{ status: number; code: string | null; data: Row[] }> {
        const res = await on(server.base, host)(`${server.base}/api/v1/public/records/${ref}`, { headers: { authorization: `Bearer ${key}` } });
        const body = (await res.json().catch(() => null)) as { error?: { code?: string }; data?: Row[] } | null;
        return { status: res.status, code: body?.error?.code ?? null, data: body?.data ?? [] };
      }

      /** The shop as its pages open it on `host`: its config read there, its own door speaking there, every gate heard. */
      async function shopOn(host: string) {
        const fetchImpl = on(server.base, host);
        const served = await readShop({ hosted: true, base: "/", baked: {}, origin: server.base, fetchImpl });
        if (served === null || served === "closed") throw new Error(`the shop is not served on ${host}: ${String(served)}`);
        const shop = new AdminiumShop({ ...served, baseUrl: server.base }, { fetch: fetchImpl });
        const heard: SurfaceGate[] = [];
        shop.onSurfaceRefused((gate) => heard.push(gate));
        return { shop, surface: served.surface, heard };
      }

      /** Sign in through the shop's door, as its sign-in asks: the address, then the code the e-mail carries. */
      async function signIn(shop: AdminiumShop, address: string): Promise<void> {
        const before = (await sinkMail(server.sink)).length;
        await shop.after().requestCode(address, "en-US");
        const mail = await until(async () => (await sinkMail(server.sink)).slice(before).find((m) => m.to.includes(address) && /\b\d{6}\b/.test(m.text)), `the sign-in e-mail to ${address}`, 90_000);
        const code = /\b(\d{6})\b/.exec(mail.text)![1]!;
        expect(await shop.after().verifyCode(address, code)).toEqual({ ok: true });
      }

      /** "Cancel a contract" sent by the stranger on the members' domain: the reply, or the refusal. */
      async function withdraw(values: Row): Promise<Row | PublicApiError> {
        try {
          return await stranger.create<Row>(table("withdrawals"), { scope: "all", language: "en-US", client_key: newClientKey(), ...values });
        } catch (error) {
          if (error instanceof PublicApiError) return error;
          throw error;
        }
      }

      beforeAll(async () => {
        server = await boot(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, CLOCK, { database: `${DB}_${engine}${process.env["CONTRACT_DB_SUFFIX"] ?? ""}` });
        staff = new Caller(server.base, { origin: server.base });
        await staff.signIn(ADMIN.email, ADMIN.password);
        if (engine === "sqlite") {
          const file = join(tmpdir(), `${DB}-${engine}-${String(PORT_BASE)}.db`);
          rmSync(file, { force: true });
          writeFileSync(file, "");
          connectionId = ok(await staff.post<{ id: string }>("/api/v1/connections", { name: "northline", engine: "sqlite", dsn: `sqlite:${file}` }), 201).id;
        } else {
          connectionId = ok(await staff.get<{ connections: { id: string; name: string }[] }>("/api/v1/connections")).connections.find((c) => c.name === "northwind")!.id;
        }
        const app = appBundle({ manifest: MANIFEST_TEXT });
        const staged = await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer);
        if (![200, 201].includes(staged.status)) throw new Error(`upload: ${JSON.stringify(staged.body).slice(0, 1500)}`);
        const body = { key: app.key, version: app.version, connectionId };
        const plan = ok(await staff.post<{ plan: { checksum: string; installable: boolean } }>("/api/v1/apps/plan", body)).plan;
        if (!plan.installable) throw new Error(`not installable: ${JSON.stringify(plan).slice(0, 3000)}`);
        ok(await staff.post("/api/v1/apps/install", { ...body, planChecksum: plan.checksum, shippingUnticked: [], addOns: [] }));
        ok(await staff.patch(`/api/v1/connections/${connectionId}`, { timezone: "America/Los_Angeles", currency: "USD" }));
        ok(await staff.put("/api/v1/public-api", { enabled: true }));
        ok(await staff.put("/api/v1/settings/email", { publicOrigin: server.base }));

        // The shop's texts, as the desk writes them, with its EU parts on.
        await create("settings", { shop_name: "Northline", email: "desk@northline-mail.dev", address_line1: "1400 NW Kearney St, Suite 210", city: "Portland", state_code: "OR", zip: "97209", sells_eu: true, ...TEXTS });

        // The owner's members' shop beside the shop's own, on a domain of its own, one address invited.
        ok(await staff.put("/api/v1/surfaces/ecommerce-shop/customer-surfaces", { surfaces: [{ id: "main" }, { id: "members", name: "Members", audience: "group" }, { id: "shut", name: "Shut", open: false }] }));
        ok(await staff.put("/api/v1/surfaces/domains", { domains: { [MEMBERS]: { appKey: "ecommerce-shop", side: "customer", surface: "members" }, [SHUT]: { appKey: "ecommerce-shop", side: "customer", surface: "shut" } } }));
        ok(await staff.post("/api/v1/surfaces/ecommerce-shop/customer-surfaces/members/members", { email: MEMBER }));
        // Two customers the shop has on file: one invited to the members' shop, one not.
        await create("customers", { name: "Ana Member", email: MEMBER });
        await create("customers", { name: "Olu Walkin", email: OUTSIDER });

        const served = ok(await new Caller(server.base).get<{ publishableKey: string }>("/apps/ecommerce-shop/customer/surface-config.json"));
        key = served.publishableKey;
        stranger = createPublicClient({ baseUrl: server.base, publishableKey: key, humanCheck: true, fetch: on(server.base, MEMBERS) })!;
      }, 360_000);

      afterAll(async () => {
        await server?.stop();
      });

      it("installs the manifest that keeps the settings and 'Cancel a contract' on every surface", () => {
        const manifest = JSON.parse(MANIFEST_TEXT) as { publicAccess: { table: string; methods: string[]; everySurface?: true }[] };
        expect(manifest.publicAccess.filter((e) => e.everySurface === true).map((e) => `${e.methods.join()} ${e.table}`).sort()).toEqual(["GET settings", "POST withdrawals"]);
      });

      it("refuses a stranger the members' catalogue, and still lets them read every legal text", async () => {
        // The surface is closed to strangers: the gate is on.
        expect(await readOn(MEMBERS, table("products"))).toMatchObject({ status: 401, code: "SURFACE_SIGN_IN_REQUIRED" });
        // The legal pages never shut.
        const settings = await readOn(MEMBERS, table("settings"));
        expect([settings.status, settings.code]).toEqual([200, null]);
        expect(settings.data[0]).toMatchObject({ shop_name: "Northline", ...TEXTS });
        expect([1, "1", true]).toContain(settings.data[0]!["eu_on"]);
        // The shop's own address is open to all, as it always was.
        expect(await readOn("127.0.0.1", table("products"))).toMatchObject({ status: 200 });
      });

      it("takes a stranger's 'Cancel a contract' on the members' surface: the reference and the time come back, nothing else", { timeout: 120_000 }, async () => {
        const sent = await withdraw({ name: "Jana Novak", order_ref: "NL-1043", email: "jana.n@northline-shoppers.dev" });
        if (sent instanceof PublicApiError) throw new Error(`refused: ${sent.status} ${sent.code} ${JSON.stringify(sent.params)}`);
        expect(Object.keys(sent).sort()).toEqual(["id", "number", "received_at", "scope"]);
        expect(sent["number"]).toMatch(/^WD-\d+$/);
        const stored = (await withdrawals()).find((w) => String(w["id"]) === String(sent["id"]))!;
        expect(stored).toMatchObject({ name: "Jana Novak", email: "jana.n@northline-shoppers.dev", scope: "all", order_id: null });
        expect(String(stored["order_ref"])).toBe("NL-1043");
      });

      it("refuses an order number with more than eight digits on its column, and stores nothing; eight are taken", { timeout: 120_000 }, async () => {
        const before = (await withdrawals()).length;
        const phone = await withdraw({ name: "Omar Haddad", order_ref: "0170 1234 5678", email: "omar.h@northline-shoppers.dev" });
        expect(phone).toBeInstanceOf(PublicApiError);
        expect([(phone as PublicApiError).status, (phone as PublicApiError).params["column"]], `${(phone as PublicApiError).code}`).toEqual([400, "order_ref"]);
        expect((await withdrawals()).length).toBe(before);
        const eight = await withdraw({ name: "Omar Haddad", order_ref: "NL-1043 5678", email: "omar.h@northline-shoppers.dev" });
        if (eight instanceof PublicApiError) throw new Error(`eight digits refused: ${eight.status} ${eight.code} ${JSON.stringify(eight.params)}`);
        expect(eight["number"]).toMatch(/^WD-\d+$/);
      });

      it("through the shop's own door: names the surface, hears the sign-in gate, and still reads the legal texts", async () => {
        const { shop, surface, heard } = await shopOn(MEMBERS);
        expect(surface).toEqual({ id: "members", name: "Members", audience: "group", open: true, primary: MEMBERS });
        await expect(shop.base()).rejects.toThrow();
        expect(heard).toContain("sign-in");
        const open = await shop.essentials();
        expect(open.settings).toMatchObject({ name: "Northline", euOn: true, legalNotice: TEXTS.legal_notice, terms: TEXTS.terms, privacy: TEXTS.privacy, withdrawalInfo: TEXTS.withdrawal_info });
        expect(open.categories).toEqual([]);
      });

      it("signs in an address not on the list by the e-mailed code, and hears it as not invited", { timeout: 240_000 }, async () => {
        const { shop, heard } = await shopOn(MEMBERS);
        await signIn(shop, OUTSIDER);
        await expect(shop.base()).rejects.toThrow();
        expect(heard).toContain("not-member");
        expect(heard).not.toContain("sign-in");
      });

      it("signs in an invited address by the e-mailed code, and the shop opens", { timeout: 240_000 }, async () => {
        const { shop, heard } = await shopOn(MEMBERS);
        await signIn(shop, MEMBER);
        const base = await shop.base();
        expect(base.settings.name).toBe("Northline");
        expect(heard).toEqual([]);
      });

      it("serves a switched-off surface to the shop, says it is closed, and keeps its legal texts open", async () => {
        const { shop, surface, heard } = await shopOn(SHUT);
        expect(surface).toMatchObject({ id: "shut", name: "Shut", open: false });
        expect(await readOn(SHUT, table("products"))).toMatchObject({ status: 403, code: "SURFACE_CLOSED" });
        await expect(shop.base()).rejects.toThrow();
        expect(heard).toContain("closed");
        const open = await shop.essentials();
        expect(open.settings).toMatchObject({ terms: TEXTS.terms, legalNotice: TEXTS.legal_notice });
      });

      it("refuses 'which items' with more than six digits on its column", { timeout: 120_000 }, async () => {
        const before = (await withdrawals()).length;
        // An hour on: this visitor's three declarations an hour (legal-kit's cap) are behind it, so the column says no.
        await server.setClock(CLOCK + 2 * 3_600_000);
        const refused = await withdraw({ name: "Lena Ortiz", order_ref: "NL-1050", scope: "some", which: "the shell, call 0170 123", email: "lena.o@northline-shoppers.dev" });
        expect(refused).toBeInstanceOf(PublicApiError);
        expect([(refused as PublicApiError).status, (refused as PublicApiError).params["column"]], `${(refused as PublicApiError).code}`).toEqual([400, "which"]);
        expect((await withdrawals()).length).toBe(before);
      });
    });
  });
});
