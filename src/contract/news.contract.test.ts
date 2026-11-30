/**
 * THE FOOTER'S NEWSLETTER BOX ON A BUILT ADMINIUM, ON SQLITE, POSTGRES AND MYSQL.
 *
 * A visitor who never signed in says yes from the box: through the human
 * check and the shop's key, with no session, the yes is taken (201), and
 * Adminium finds or makes the customer for the address with the news on. No
 * sign-in code is asked first: one reaches only an address that is already a
 * customer's (owner, 2026-11-30). The same address a fourth time in a day is
 * refused (the cap on one address).
 *
 * It runs with `CONTRACT=1` where a built Adminium and a built add-ons
 * checkout are, and says why it skipped otherwise.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { ENGINES, missing, missingAddOn, PORTS_PER_ENGINE, type Engine } from "./harness.ts";
import { ADD_ONS, PREFIX, retryKey, standUp, yes, type Stand } from "./stand.ts";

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

      it("takes a visitor's yes with no session, and makes them a customer with the news on", async () => {
        const email = `walker.${engine}@northline-shoppers.dev`;
        const visitor = stand.shopper();
        const ref = `${PREFIX}news_signups_verified`;
        const said = await visitor.create(ref, { values: { email, language: "de-DE", news: true, client_key: retryKey("nw") } });
        expect(said.status, JSON.stringify(said.body).slice(0, 600)).toBe(201);
        const customer = (await stand.rows("customers")).find((c) => c["email"] === email);
        expect(customer, "a customer made for the address").toBeDefined();
        expect(yes(customer!["news"])).toBe(true);
        expect(customer!["language"]).toBe("de-DE");
        // Three a day for one address, from anyone: the fourth is refused.
        for (let i = 0; i < 2; i += 1) await visitor.create(ref, { values: { email, language: "de-DE", news: true, client_key: retryKey("nw") } });
        const fourth = await stand.shopper().create(ref, { values: { email, language: "de-DE", news: true, client_key: retryKey("nw") } });
        expect(fourth.status).toBeGreaterThanOrEqual(400);
      }, 240_000);
    });
  });
});
