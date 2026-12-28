/**
 * A PRODUCT'S PICTURES FROM THE DESK, AGAINST A BUILT ADMINIUM, AS THE MANAGER.
 *
 * The manager's role opens the desk alone: no console to look after a
 * product's pictures in. Northline installed as in the desk's own contract,
 * and two staff sessions, an owner's and a manager's, through the desk's own
 * door (`desk/adminiumDesk.ts`):
 *
 *   - the manager sees a picture the owner put on a product: its bytes read
 *     with the manager's own session;
 *   - the manager adds a picture (uploaded for the pictures column, then its
 *     row), replaces its file, says what it shows, gives it a colour and a
 *     place, and takes it away;
 *   - a file the column does not take is refused by Adminium too.
 *
 * It runs with `CONTRACT=1` where a built Adminium and a built add-ons
 * checkout are, and says why it skipped otherwise.
 */
import { randomBytes } from "node:crypto";
import { rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { AdminiumDesk, fileIdOf } from "../desk/adminiumDesk.ts";
import { createSessionTransport, loadStaffConfig } from "@adminiumjs/app-kit/staff";

import { onStaffDocument } from "../desk/transport/staffConnection.ts";
import type { Row } from "../desk/wire.ts";
import { addOnBundle, addSample, appBundle, boot, Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, type Engine, type Server } from "./harness.ts";
import { MANIFEST_TEXT } from "./release.ts";

const NEEDED = ["inventory", "offers", "invoices", "forms"] as const;
const why = missing() ?? NEEDED.map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? null;
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the pictures contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5700);
const ADMIN = { email: process.env["E2E_ADMIN_EMAIL"] ?? "e2e@adminium.local", password: process.env["E2E_ADMIN_PASSWORD"] ?? "adminium-e2e-password" };
const CLOCK = Date.parse("2026-08-18T18:40:00Z");

/** A 1×1 PNG, red or blue: Adminium judges an upload by its bytes. */
const PNG = (blue: boolean): File =>
  new File(
    [
      Buffer.from(
        blue
          ? "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNgYPgPAAEDAQAIicLsAAAAAElFTkSuQmCC"
          : "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC",
        "base64",
      ),
    ],
    blue ? "blue.png" : "red.png",
    { type: "image/png" },
  );

function manifestWithSample(): string {
  const manifest = JSON.parse(MANIFEST_TEXT) as Record<string, unknown>;
  manifest["sampleData"] ??= { file: "seeds/ecommerce-shop.sample.json", addOns: { inventory: { file: "seeds/ecommerce-shop.inventory.sample.json" } } };
  return `${JSON.stringify(manifest, null, 2)}\n`;
}

describe.skipIf(why !== null)(`a product's pictures from the desk on a built Adminium${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let server: Server;
      let admin: Caller;
      let connectionId = "";
      const callers: Record<"owner" | "manager", Caller> = {} as Record<"owner" | "manager", Caller>;
      const doors: Record<"owner" | "manager", AdminiumDesk> = {} as Record<"owner" | "manager", AdminiumDesk>;

      const doorFor = async (caller: Caller): Promise<AdminiumDesk> => {
        const cfg = await loadStaffConfig({ hosted: true, base: "/apps/ecommerce-shop/staff/", pathname: null, fetch: caller.fetchAs(), onDocument: onStaffDocument });
        if (cfg === null) throw new Error("no staff config");
        const transport = createSessionTransport({
          tableOfRef: cfg.tables,
          connectionId: cfg.connectionId ?? undefined,
          installId: cfg.installId,
          staff: { csrfToken: cfg.csrfToken, timezone: cfg.timezone, timezoneSource: cfg.timezoneSource, serverTimezone: cfg.serverTimezone, currency: cfg.currency },
          fetchImpl: caller.fetchAs(),
        });
        return new AdminiumDesk(transport, cfg, { fetchImpl: caller.fetchAs(), origin: server.base });
      };

      const personWith = async (slug: "owner" | "manager", name: string): Promise<Caller> => {
        const roles = ok(await admin.get<{ roles: { id: string; name: string; slug?: string }[] }>("/api/v1/roles")).roles;
        const role = roles.find((r) => r.slug === `ecommerce-shop-${slug}`);
        if (role === undefined) throw new Error(`no ${slug} role among ${roles.map((r) => r.slug ?? r.name).join(", ")}`);
        const email = `${slug}.pictures.${engine}@northline-staff.dev`;
        const invited = ok(await admin.post<{ invite: { token: string } }>("/api/v1/users", { email, name, roleIds: [role.id] }), 201);
        const password = `${randomBytes(18).toString("base64url")}Aa1!`;
        ok(await new Caller(server.base).post("/api/v1/auth/password/reset", { token: invited.invite.token, newPassword: password }));
        const caller = new Caller(server.base);
        await caller.signInToScreens(email, password);
        return caller;
      };

      beforeAll(async () => {
        server = await boot(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, CLOCK, { database: `p88_pictures_${engine}` });
        admin = new Caller(server.base, { origin: server.base });
        await admin.signIn(ADMIN.email, ADMIN.password);
        if (engine === "sqlite") {
          const file = join(tmpdir(), `p88-pictures-${engine}-${String(PORT_BASE)}.db`);
          rmSync(file, { force: true });
          writeFileSync(file, "");
          connectionId = ok(await admin.post<{ id: string }>("/api/v1/connections", { name: "northline", engine: "sqlite", dsn: `sqlite:${file}` }), 201).id;
        } else {
          connectionId = ok(await admin.get<{ connections: { id: string; name: string }[] }>("/api/v1/connections")).connections.find((c) => c.name === "northwind")!.id;
        }
        const addOns = NEEDED.map((key) => addOnBundle(key));
        for (const addOn of addOns) {
          const staged = await admin.post(`/api/v1/add-ons/upload?expectedSha512=${encodeURIComponent(addOn.integrity)}`, addOn.buffer);
          if (![200, 201].includes(staged.status)) throw new Error(`${addOn.key} upload: ${JSON.stringify(staged.body).slice(0, 600)}`);
        }
        const app = appBundle({ manifest: manifestWithSample() });
        const staged = await admin.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer);
        if (![200, 201].includes(staged.status)) throw new Error(`upload: ${JSON.stringify(staged.body).slice(0, 1500)}`);
        const body = { key: app.key, version: app.version, connectionId };
        const plan = ok(await admin.post<{ plan: { checksum: string; installable: boolean } }>("/api/v1/apps/plan", { ...body, addOns: addOns.map((a) => a.key) })).plan;
        if (!plan.installable) throw new Error(`not installable: ${JSON.stringify(plan).slice(0, 3000)}`);
        ok(await admin.post("/api/v1/apps/install", { ...body, planChecksum: plan.checksum, shippingUnticked: [], addOns: addOns.map((a) => ({ key: a.key, version: a.version })) }));
        ok(await admin.patch(`/api/v1/connections/${connectionId}`, { timezone: "America/Los_Angeles", currency: "USD" }));
        await server.setClock(CLOCK, true);
        await addSample(admin);
        await server.setClock(CLOCK);
        callers.owner = await personWith("owner", "Robin Ash");
        callers.manager = await personWith("manager", "Jo Fenn");
        doors.owner = await doorFor(callers.owner);
        doors.manager = await doorFor(callers.manager);
        // As the desk boots: its first read sets up the session its writes carry.
        await doors.owner.load();
        await doors.manager.load();
      }, 600_000);

      afterAll(async () => {
        await server?.stop();
      });

      /** The bytes a picture column's value names, read as this person. */
      const bytesAs = async (caller: Caller, value: unknown): Promise<{ status: number; bytes: number }> => {
        const id = fileIdOf(String(value));
        if (id === null) throw new Error(`no file in ${String(value)}`);
        const res = await caller.fetchAs()(`${server.base}/api/v1/files/${id}/content`, { credentials: "same-origin" });
        return { status: res.status, bytes: res.ok ? (await res.arrayBuffer()).byteLength : 0 };
      };
      const productOf = async (): Promise<Row> => {
        const data = await doors.manager.load();
        const product = data.products.find((p) => p["status"] === "draft") ?? data.products[0];
        if (product === undefined) throw new Error("no product");
        return product;
      };
      let ownersPicture: Row;

      it("shows the manager a picture the owner put on a product", async () => {
        const product = await productOf();
        const up = await doors.owner.uploadProductPicture(PNG(false));
        ownersPicture = await doors.owner.createPicture({ product_id: product.id, picture: up.ref, alt: "From the front", position: 1 });
        const seen = (await doors.manager.load()).pictures.find((p) => String(p.id) === String(ownersPicture.id));
        expect(seen?.["picture"]).toBe(ownersPicture["picture"]);
        expect(await bytesAs(callers.manager, seen?.["picture"])).toEqual({ status: 200, bytes: PNG(false).size });
        expect(await doors.manager.pictureSrc(String(seen?.["picture"]))).toMatch(/^blob:/);
      });

      it("lets the manager add, replace, describe, place and take away a picture", async () => {
        const product = await productOf();
        const its = async (): Promise<string[]> => (await doors.manager.load()).pictures.filter((p) => String(p["product_id"]) === String(product.id)).map((p) => String(p.id)).sort();
        // The sample's own photographs, and the owner's picture from the test before.
        const before = await its();
        expect(before).toContain(String(ownersPicture.id));
        const up = await doors.manager.uploadProductPicture(PNG(true));
        const made = await doors.manager.createPicture({ product_id: product.id, colour_id: null, picture: up.ref, alt: "Side", position: 2 });
        expect(await bytesAs(callers.manager, made["picture"])).toEqual({ status: 200, bytes: PNG(true).size });

        const again = await doors.manager.uploadProductPicture(PNG(false));
        const replaced = await doors.manager.savePicture(made, { picture: again.ref });
        expect(replaced["picture"]).not.toBe(made["picture"]);
        expect(await bytesAs(callers.manager, replaced["picture"])).toEqual({ status: 200, bytes: PNG(false).size });

        const colour = (await doors.manager.load()).optionValues.find((o) => String(o["product_id"]) === String(product.id) && o["kind"] === "colour");
        const described = await doors.manager.savePicture(made, { alt: "From the side", position: 1, ...(colour === undefined ? {} : { colour_id: colour.id }) });
        expect(described["alt"]).toBe("From the side");
        expect(Number(described["position"])).toBe(1);
        await doors.manager.savePicture(ownersPicture, { position: 2 });

        await doors.manager.removePicture(made);
        expect(await its()).toEqual(before);
      });

      it("refuses a file the pictures column does not take", async () => {
        const gif = new File([Buffer.from("R0lGODlhAQABAAAAACw=", "base64")], "a.gif", { type: "image/gif" });
        await expect(doors.manager.uploadProductPicture(gif)).rejects.toMatchObject({ status: expect.any(Number) });
      });
    });
  });
});
