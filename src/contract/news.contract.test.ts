/**
 * THE FOOTER'S NEWSLETTER BOX ON A BUILT ADMINIUM, ON SQLITE, POSTGRES AND MYSQL.
 *
 * A visitor who never signed in says yes from the box: through the human
 * check and the shop's key, with no session, the yes is taken (201), and
 * Adminium finds or makes the customer for the address. No sign-in code is
 * asked first: one reaches only an address that is already a customer's
 * (owner, 2026-11-30). The same address a fourth time in a day is refused
 * (the cap on one address).
 *
 * Where the yes counts depends on the shop's country (`confirm: "by-country"`):
 *
 *   - outside the EU and the EEA (the stand's database keeps Portland's time
 *     zone) it counts at once: the customer's news is on, the answer says so,
 *     and the welcome goes;
 *   - in it (the time zone moved to Berlin) it waits for the click: the
 *     answer says the news is off, nothing is on and no welcome goes until
 *     the visitor presses Confirm on the page Adminium's mail links to; then
 *     both are on and the welcome goes, once. A signed-in customer's yes,
 *     sent after an order as the checkout sends it, is held the same way.
 *
 * It runs with `CONTRACT=1` where a built Adminium and a built add-ons
 * checkout are, and says why it skipped otherwise.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, until, type Engine } from "./harness.ts";
import { ADD_ONS, inbox, PREFIX, retryKey, standUp, yes, type Row, type Stand } from "./stand.ts";

const why = missing() ?? ADD_ONS.map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? null;
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the newsletter contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 4960);

describe.skipIf(why !== null)(`the newsletter box on a built Adminium${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let stand: Stand;

      beforeAll(async () => {
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, "news");
      }, 600_000);

      afterAll(async () => {
        await stand?.server.stop();
      });

      const ref = `${PREFIX}news_signups_verified`;
      const customerOf = async (email: string) => (await stand.rows("customers")).find((c) => c["email"] === email);
      const signupOf = async (id: unknown) => stand.row("news_signups", id);
      /** The welcome e-mails queued for one sign-up. */
      const welcomes = async (signupId: unknown) => (await stand.rows("messages")).filter((m) => m["kind"] === "news-welcome" && String(m["signup_id"]) === String(signupId));
      /** The confirm link in the mail Adminium sent the address, once it is there. */
      const confirmLink = (email: string) =>
        until(async () => {
          const found = (await inbox(stand.server)).find((m) => m.to.includes(email) && /\/m\/s\//.test(m.html + m.text));
          return found === undefined ? undefined : /\/m\/s\/([A-Za-z0-9_-]+~[A-Za-z0-9_-]+)/.exec(found.html + found.text)![1]!;
        }, `the confirm mail to ${email}`, 90_000);
      /** The confirm page, opened on this server (the test gives the stand a public https address first). */
      const page = async (method: "GET" | "POST", token: string) =>
        fetch(`${stand.server.base}/m/s/${token}`, method === "GET" ? {} : { method, headers: { "content-type": "application/x-www-form-urlencoded" }, body: "act=confirm" });

      it("takes a visitor's yes with no session at once outside the EU, makes them a customer with the news on, and welcomes them", async () => {
        const email = `walker.${engine}@northline-shoppers.dev`;
        const visitor = stand.shopper();
        const said = await visitor.create(ref, { values: { email, language: "de-DE", news: true, client_key: retryKey("nw") } });
        expect(said.status, JSON.stringify(said.body).slice(0, 600)).toBe(201);
        // The answer says the yes counted: the box says only "You're on the list".
        expect(yes(said.body.data["news"])).toBe(true);
        const customer = await customerOf(email);
        expect(customer, "a customer made for the address").toBeDefined();
        expect(yes(customer!["news"])).toBe(true);
        expect(customer!["language"]).toBe("de-DE");
        await until(async () => ((await welcomes(said.body.data["id"])).length === 1 ? true : undefined), "the welcome queued", 60_000);
        // Three a day for one address, from anyone: the fourth is refused.
        for (let i = 0; i < 2; i += 1) await visitor.create(ref, { values: { email, language: "de-DE", news: true, client_key: retryKey("nw") } });
        const fourth = await stand.shopper().create(ref, { values: { email, language: "de-DE", news: true, client_key: retryKey("nw") } });
        expect(fourth.status).toBeGreaterThanOrEqual(400);
      }, 240_000);

      it("holds a visitor's yes in the EU until they confirm it from the mail, and welcomes them only then", async () => {
        // A shop whose database keeps Berlin's time zone (no country set on the pay page): a yes waits for the click.
        ok(await stand.staff.patch(`/api/v1/connections/${stand.connectionId}`, { timezone: "Europe/Berlin" }));
        // Adminium sends a confirmation only while its page can open: where the outside reaches the server (a public
        // https address, from 0.3.83). For the whole case the stand's address is a public one, as a live shop's is.
        ok(await stand.staff.put("/api/v1/settings/email", { publicOrigin: "https://shop.northline-shoppers.dev" }));
        try {
          const email = `ines.${engine}@northline-shoppers.dev`;
          const said = await stand.shopper().create(ref, { values: { email, language: "de-DE", news: true, client_key: retryKey("nw") } });
          expect(said.status, JSON.stringify(said.body).slice(0, 600)).toBe(201);
          // The same answer for any address: the news is off until the click, and the box says to check the inbox.
          expect(yes(said.body.data["news"])).toBe(false);
          const signupId = said.body.data["id"];
          const customer = (await customerOf(email))!;
          expect([yes(customer["news"]), yes((await signupOf(signupId))["news"])]).toEqual([false, false]);

          const token = await confirmLink(email);
          // Opening the link changes nothing; no welcome has gone.
          const shown = await page("GET", token);
          const said$ = await shown.text();
          expect(shown.status, said$.replace(/<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 600)).toBe(200);
          expect(said$).toContain(email);
          expect(yes((await customerOf(email))!["news"])).toBe(false);
          expect(await welcomes(signupId)).toEqual([]);

          // Confirm: the yes is in, both columns on, and the welcome goes, once.
          expect((await page("POST", token)).status).toBe(200);
          await until(async () => (yes((await customerOf(email))!["news"]) ? true : undefined), "the customer's news on", 60_000);
          expect(yes((await signupOf(signupId))["news"])).toBe(true);
          const welcome = await until(async () => {
            const queued = await welcomes(signupId);
            return queued.length > 0 ? queued : undefined;
          }, "the welcome queued after the click", 60_000);
          expect(welcome.map((m: Row) => m["kind"])).toEqual(["news-welcome"]);
          // Pressed again: nothing more.
          expect((await page("POST", token)).status).toBe(200);
          expect(await welcomes(signupId)).toHaveLength(1);

          // A signed-in customer's yes ticked at checkout goes through the same door after the order: held alike, and
          // the answer says so, which the order's confirmation reads ("Check your inbox to confirm …").
          const priya = `priya.${engine}@northline-shoppers.dev`;
          await stand.create("customers", { name: "Priya Raman", email: priya, language: "en-US" });
          const tab = stand.shopper();
          await tab.signIn(stand.server, priya);
          const ticked = await tab.create(ref, { values: { email: priya, language: "en-US", news: true, client_key: retryKey("nw") } });
          expect(ticked.status, JSON.stringify(ticked.body).slice(0, 600)).toBe(201);
          expect(yes(ticked.body.data["news"])).toBe(false);
          expect(yes((await customerOf(priya))!["news"])).toBe(false);
          await confirmLink(priya);
        } finally {
          ok(await stand.staff.patch(`/api/v1/connections/${stand.connectionId}`, { timezone: "America/Los_Angeles" }));
          ok(await stand.staff.put("/api/v1/settings/email", { publicOrigin: stand.server.base }));
        }
      }, 300_000);
    });
  });
});
