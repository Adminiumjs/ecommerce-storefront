/**
 * THE OWNER'S THEME OVER THE SHOP, SET IN THE DESK'S SKIN PANE, ON A BUILT
 * ADMINIUM, AS THE ROLES THAT USE IT (plan 84 §1c, A4).
 *
 * Signed in as the shop's own people (never the operator):
 *
 *   - Adminium offers the desk's Skin row in its sidebar to whoever may write
 *     the settings row's `skin` (the row names
 *     `column:@settings.skin:update`, Adminium 0.3.91): the manager, never
 *     the packer, while both are offered the desk itself (each beside the
 *     built-in Viewer, which opens the dashboard and writes nothing);
 *   - the owner's desk reads the settings row with every column of the pane,
 *     and its "Make it live" (the pane's own `saveOf`, through the desk's
 *     `saveSettings`) writes only what changed; the shop's public read then
 *     serves it, and the shop reads it as the pane meant: colours held over
 *     the chosen skin, faces from its list, the home page's sections in the
 *     owner's order, the announcement with its link and words, the footer's
 *     own lines, and a link that is no `https:` address never shown;
 *   - a packer's write of the same columns is refused, whatever the screen
 *     shows; the desk's Landing pages read answers the owner.
 *
 * It runs with `CONTRACT=1` where a built Adminium is, and after
 * `npm run build:surface`.
 */
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { AdminiumDesk } from "../desk/adminiumDesk.ts";
import { draftOf, PANE_COLUMNS, saveOf, takes, withSkin } from "../desk/skinDraft.ts";
import { createSessionTransport, loadStaffConfig } from "@adminiumjs/app-kit/staff";

import { onStaffDocument } from "../desk/transport/staffConnection.ts";
import type { Row } from "../desk/wire.ts";
import { brandCss } from "../shop/brand.ts";
import { settingsOf } from "../shop/door.ts";
import { LOOKS } from "../shop/looks/data.ts";
import { ownerLookOf } from "../shop/owner-look.ts";
import { HOME_SECTIONS } from "../shop/theme.ts";
import { Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, type Engine } from "./harness.ts";
import { ADD_ONS, PREFIX, standUp, type Stand } from "./stand.ts";

const REPO = fileURLToPath(new URL("../..", import.meta.url));
const built = existsSync(join(REPO, "dist-surface", "ecommerce-shop", "staff", "surface.json"));
const why = missing() ?? ADD_ONS.map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? (built ? null : "no built desk (npm run build:surface)");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the look contract must run here, and cannot: ${why}`);
/** Its own block of ports: three an engine. */
const PORT_BASE = Number(process.env["CONTRACT_LOOK_PORT_BASE"] ?? Number(process.env["CONTRACT_PORT_BASE"] ?? 4960) + 300);

/** Every object in a reply that is a sidebar row of the given id and path. */
function rowsNamed(doc: unknown, id: string, path: string): unknown[] {
  const found: unknown[] = [];
  const walk = (v: unknown) => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v !== null && typeof v === "object") {
      const o = v as Record<string, unknown>;
      if (o["id"] === id && o["path"] === path) found.push(o);
      Object.values(o).forEach(walk);
    }
  };
  walk(doc);
  return found;
}

describe.skipIf(why !== null)(`the owner's theme over the shop, as the shop's roles set it${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let stand: Stand;
      const people: Record<"owner" | "packer" | "deskManager" | "deskPacker", Caller> = {} as never;

      /** Somebody holding one of the shop's roles, signed in to the desk; with `dashboard`, also Adminium's Viewer. */
      async function person(slug: "owner" | "manager" | "packer", name: string, dashboard = false): Promise<Caller> {
        const roles = ok(await stand.staff.get<{ roles: { id: string; name: string; slug?: string }[] }>("/api/v1/roles")).roles;
        const role = roles.find((r) => r.slug === `ecommerce-shop-${slug}`)!;
        const viewer = roles.find((r) => r.name === "Viewer")!;
        expect([role, dashboard ? viewer : true], slug).not.toContain(undefined);
        const email = `${name.toLowerCase()}.${engine}@northline-staff.dev`;
        const invited = ok(await stand.staff.post<{ invite: { token: string } }>("/api/v1/users", { email, name, roleIds: dashboard ? [role.id, viewer.id] : [role.id] }), 201);
        const password = `${randomBytes(18).toString("base64url")}Aa1!`;
        ok(await new Caller(stand.server.base, { origin: stand.server.base }).post("/api/v1/auth/password/reset", { token: invited.invite.token, newPassword: password }));
        const caller = new Caller(stand.server.base, { origin: stand.server.base });
        if (dashboard) await caller.signIn(email, password);
        else await caller.signInToScreens(email, password);
        return caller;
      }

      /** The desk's own door, as the staff build boots it for this person. */
      async function doorOf(caller: Caller): Promise<AdminiumDesk> {
        const cfg = (await loadStaffConfig({ hosted: true, base: "/apps/ecommerce-shop/staff/", pathname: null, fetch: caller.fetchAs(), onDocument: onStaffDocument }))!;
        const transport = createSessionTransport({
          tableOfRef: cfg.tables,
          connectionId: cfg.connectionId ?? undefined,
          installId: cfg.installId,
          staff: { csrfToken: cfg.csrfToken, timezone: cfg.timezone, timezoneSource: cfg.timezoneSource, serverTimezone: cfg.serverTimezone, currency: cfg.currency },
          fetchImpl: caller.fetchAs(),
        });
        return new AdminiumDesk(transport, cfg, { fetchImpl: caller.fetchAs(), origin: stand.server.base });
      }

      beforeAll(async () => {
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, "look", { built: true });
        people.owner = await person("owner", "Robin");
        people.packer = await person("packer", "Casey");
        people.deskManager = await person("manager", "Jo", true);
        people.deskPacker = await person("packer", "Sam", true);
      }, 600_000);

      afterAll(async () => {
        await stand?.server.stop();
      });

      it("offers the Skin row in Adminium's sidebar to the manager, never to the packer, the desk to both", async () => {
        const bootOf = async (caller: Caller) => ok(await caller.get<unknown>("/api/v1/bootstrap"));
        const manager = await bootOf(people.deskManager);
        const packer = await bootOf(people.deskPacker);
        expect(rowsNamed(manager, "today", "").length, "the manager's desk").toBeGreaterThan(0);
        expect(rowsNamed(packer, "today", "").length, "the packer's desk").toBeGreaterThan(0);
        expect(rowsNamed(manager, "skin", "skin").length, "the manager's Skin row").toBeGreaterThan(0);
        expect(rowsNamed(packer, "skin", "skin"), "the packer's Skin row").toEqual([]);
        const surface = ok(await stand.staff.get<{ nav: { id: string; requires?: string }[] }>("/apps/ecommerce-shop/staff/surface.json"));
        expect(surface.nav.find((n) => n.id === "skin")?.requires).toBe("column:@settings.skin:update");
      });

      it("lets the owner's pane make the theme live, only what changed, and the shop reads it held", async () => {
        const door = await doorOf(people.owner);
        const row = (await door.load()).settings!;
        const columns = takes(row);
        expect([...columns].sort()).toEqual([...PANE_COLUMNS].sort());
        const saved = draftOf(row);
        const draft = {
          ...withSkin(saved, "poster"),
          tagline: "Rain-ready gear from Portland",
          colours: { ...saved.colours, accent: { light: "#ffe14d", dark: "" }, bg: { light: "#777777", dark: "" } },
          headingFace: "bricolage",
          shape: "round",
          sections: [...saved.sections].reverse().map((s) => (s.section === "benefits" ? { ...s, shown: false } : s)),
          annOn: true,
          annText: "Autumn shells are in",
          annLinkKind: "category:clothing",
          annLabel: "See the shells",
          contact: ["1400 NW Kearney St, Portland"],
          links: [{ network: "Instagram", url: "https://instagram.com/northline" }],
        };
        const values = saveOf(draft, saved, columns);
        expect(Object.keys(values).sort()).toEqual(["accent", "announcement_link", "announcement_link_label", "announcement_on", "announcement_text", "footer_contact", "footer_links", "heading_face", "home_sections", "page_bg", "shape", "skin", "tagline"]);
        await door.saveSettings(row, values);
        // A link the pane would refuse, written past it on the dashboard: the shop never shows it.
        await stand.patch("settings", row.id, { footer_links: "Instagram https://instagram.com/northline\nFacebook javascript:alert(1)" });

        const served = (await stand.shopper().list(`${PREFIX}settings`))[0]!;
        const settings = settingsOf(served);
        const look = ownerLookOf(settings, null);
        expect([look.skin, look.tagline, look.theme.accent, look.theme.bg, look.theme.headingFace, look.theme.shape]).toEqual(["poster", "Rain-ready gear from Portland", "#ffe14d", "#777777", "bricolage", "round"]);
        expect(look.sections).toEqual([...HOME_SECTIONS].reverse().filter((s) => s !== "benefits"));
        expect(look.announcement).toEqual({ text: "Autumn shells are in", link: { label: "See the shells", to: "category:clothing" } });
        expect(look.contact).toEqual([{ text: "1400 NW Kearney St, Portland", to: null }]);
        expect(look.links).toEqual([{ label: "Instagram", to: "https://instagram.com/northline" }]);
        // Held over Poster before a shopper sees it: the yellow and the grey page are moved, never drawn as typed.
        const css = brandCss(look.theme, LOOKS.poster)!;
        const light = css.split("\n").filter((r) => r.startsWith("@media not") || r.includes('[data-theme="light"] {')).join("");
        expect(light).not.toContain("#ffe14d;");
        expect(light).not.toContain("#777777;");
        expect(css).toContain('"Bricolage Grotesque"');

        // Read again with nothing changed: nothing is written.
        const again = (await door.load()).settings!;
        expect(saveOf(draftOf(again), draftOf(again), takes(again))).toEqual({});
        // The Landing pages read answers the owner (no Landing pages add-on here: none).
        expect(await door.landingPages()).toEqual({ addOns: [], pages: [] });
      });

      it("refuses a packer's write of the shop's look, whatever a screen shows", async () => {
        const door = await doorOf(people.packer);
        // The desk loads before it can write anything (the transport takes the CSRF token there).
        expect((await door.load()).settings, "the packer reads the settings").toBeTruthy();
        const before = (await stand.rows("settings"))[0] as Row;
        const refused = await door.saveSettings(before, { skin: "soft", tagline: "Free gear" }).then(
          () => null,
          (error: unknown) => error as { status?: number },
        );
        expect(refused, "a packer's save of the look").not.toBeNull();
        expect(refused!.status).toBe(403);
        const after = (await stand.rows("settings"))[0] as Row;
        expect([after["skin"], after["tagline"]]).toEqual([before["skin"], before["tagline"]]);
      });
    });
  });
});
