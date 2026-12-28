/**
 * What the points contracts do all day over a stand: a customer's tab and a
 * desk through the app's own doors, somebody holding one of the shop's roles
 * alone, an order bought, paid, packed and sent, and the program as its owner
 * sets it in Offers & gift cards.
 *
 * Tests only; nothing that ships imports it.
 */
import { randomBytes } from "node:crypto";

import { createSessionTransport, loadStaffConfig } from "@adminiumjs/app-kit/staff";
import { expect } from "vitest";

import { AdminiumDesk } from "../desk/adminiumDesk.ts";
import { onStaffDocument } from "../desk/transport/staffConnection.ts";
import type { PointsAct } from "../points.ts";
import { AdminiumShop } from "../shop/door.ts";
import type { Id, OrderBody, Row as ShopRow } from "../shop/port.ts";
import { Caller, ok, until } from "./harness.ts";
import { CLOCK, customer, goodsOrder, inbox, num, retryKey, shopOf, type Row, type Shop, type Stand } from "./stand.ts";

export const TODAY = new Date(CLOCK).toISOString().slice(0, 10);

/**
 * The program as its owner sets it in Offers: what stands already (1.00 for 1)
 * is not sent again, and a new rate is a row of its own where Offers keeps the
 * rates (1.0.62), so that it knows from when it counts.
 */
export async function program(stand: Stand, values: Row): Promise<void> {
  const row = (await stand.rows("offers_settings"))[0]!;
  const stands = (column: string) => (row[column] != null && values[column] !== "" && Number(row[column]) === Number(values[column])) || row[column] === values[column];
  const news = Object.fromEntries(Object.entries(values).filter(([column]) => !stands(column)));
  const RATE = ["points_by", "points_each", "points_from"];
  if ("points_rates" in row && RATE.some((column) => column in news)) {
    await stand.create("offers_points_rate_changes", { settings_id: row["id"], ...Object.fromEntries(RATE.map((column) => [column, news[column] ?? row[column]])) });
    for (const column of RATE) delete news[column];
  }
  if (Object.keys(news).length > 0) await stand.patch("offers_settings", row["id"], news);
}

/** The shop takes bank transfers: an order a signed-in customer can place with no payment service. */
export async function takeTransfers(stand: Stand): Promise<Shop> {
  const settings = (await stand.rows("settings"))[0]!;
  await stand.patch("settings", settings["id"], { transfer_on: true });
  return shopOf(stand);
}

/** A fresh tab on the shop's served pages, by their own door. */
export async function tab(stand: Stand): Promise<AdminiumShop> {
  const doc = ok(await new Caller(stand.server.base).get<{ publishableKey: string; tables?: Record<string, string>; publicKeys?: Record<string, string>; addOns?: Record<string, { present?: boolean }> }>("/apps/ecommerce-shop/customer/surface-config.json"));
  const served = { baseUrl: stand.server.base, publishableKey: doc.publishableKey, ...(doc.tables === undefined ? {} : { tables: doc.tables }), ...(doc.publicKeys === undefined ? {} : { publicKeys: doc.publicKeys }), ...(doc.addOns === undefined ? {} : { addOns: doc.addOns }) };
  const own: typeof fetch = (input, init) => {
    const headers = new Headers(init?.headers);
    headers.set("origin", stand.server.base);
    return fetch(input, { ...init, headers });
  };
  return new AdminiumShop(served, { fetch: own });
}

/** Signed in by the code e-mailed to them, on a tab of their own. */
export async function signedIn(stand: Stand, email: string, name = "Ama Boateng"): Promise<AdminiumShop> {
  if (!(await stand.rows("customers")).some((one) => one["email"] === email)) await customer(stand, name, email);
  const shop = await tab(stand);
  const before = (await inbox(stand.server)).length;
  await shop.after().requestCode(email, "en-US");
  const mail = await until(async () => (await inbox(stand.server)).slice(before).find((m) => m.to.includes(email) && /\/c#/.test(`${m.text} ${m.html}`)), `the sign-in e-mail to ${email}`, 120_000);
  await shop.after().verifyCode(email, /\b(\d{6})\b/.exec(mail.text)![1]!);
  if (!shop.after().signedIn()) throw new Error(`${email} is not signed in`);
  return shop;
}

export const press = (shop: AdminiumShop, act: PointsAct, key = retryKey("pt")) => shop.points().act(act, key);
export const join = (shop: AdminiumShop) => press(shop, { kind: "join", name: "Ama Boateng", language: "en-US" });
export const mine = async (shop: AdminiumShop) => {
  const read = await shop.points().program();
  if (read === null) throw new Error("the shop says it has no points program");
  return shop.points().mine(read, TODAY);
};
export const balance = async (shop: AdminiumShop) => (await mine(shop)).member?.balance ?? null;

/** A basket as the checkout sends it, to Oregon, where no tax is added. */
export function basket(shop: Shop, email: string, lines: [string, number][], codes: string[] = []): OrderBody {
  return goodsOrder(shop, { name: "Ama Boateng", email }, "OR", "standard", lines, codes.length === 0 ? {} : { codes }) as unknown as OrderBody;
}

/** Priced and placed by the shop's own door, by bank transfer. */
export async function buy(shop: AdminiumShop, body: OrderBody): Promise<ShopRow> {
  const quote = await shop.quote("goods", "transfer", body);
  return (await shop.place("goods", "transfer", body, retryKey("nl"), num(quote.order["total"]).toFixed(2))).order;
}

export const order = (stand: Stand, id: unknown): Promise<Row> => stand.row("orders", id);

/** The transfer has come, the order is packed and has gone. */
export async function send(stand: Stand, id: unknown): Promise<Row> {
  const { due, status } = await order(stand, id);
  if (num(due) > 0) await stand.create("payments", { order_id: id, method: "transfer", amount: due, paid_at: new Date(CLOCK + 60_000).toISOString() });
  if (status === "awaiting_transfer" && (await order(stand, id))["status"] === "awaiting_transfer") {
    // One a card covers whole goes to paid by itself, maybe in this very moment.
    const reply = await stand.staff.patch(`${stand.data("orders")}/${String(id)}`, { values: { status: "paid" } });
    expect(reply.status === 200 || reply.code === "STATE_UNCHANGED", JSON.stringify(reply.body).slice(0, 900)).toBe(true);
  }
  await stand.patch("orders", id, { status: "packed" });
  return stand.patch("orders", id, { status: "shipped", carrier: "USPS", tracking: "9400100000000000000009" });
}

/** Money given back on an order's one payment. */
export async function giveBack(stand: Stand, id: unknown, amount: string): Promise<void> {
  const payment = (await stand.rows("payments")).find((one) => String(one["order_id"]) === String(id))!;
  await stand.create("payment_refunds", { payment_id: payment["id"], amount, reason: "Part of it given back", client_key: retryKey("rf") });
}

/** Somebody holding one of the shop's roles and no other. */
export async function hired(stand: Stand, slug: "owner" | "manager" | "packer", name: string): Promise<Caller> {
  const { roles } = ok(await stand.staff.get<{ roles: { id: string; slug?: string }[] }>("/api/v1/roles"));
  const role = roles.find((one) => one.slug === `ecommerce-shop-${slug}`)!;
  const email = `${name.toLowerCase()}.${String(stand.server.base.split(":").at(-1))}@northline-staff.dev`;
  const invited = ok(await stand.staff.post<{ invite: { token: string } }>("/api/v1/users", { email, name, roleIds: [role.id] }), 201);
  const password = `${randomBytes(18).toString("base64url")}Aa1!`;
  ok(await new Caller(stand.server.base, { origin: stand.server.base }).post("/api/v1/auth/password/reset", { token: invited.invite.token, newPassword: password }));
  const caller = new Caller(stand.server.base, { origin: stand.server.base });
  await caller.signInToScreens(email, password);
  return caller;
}

/** The desk opened by somebody, on their own session. */
export async function deskOf(stand: Stand, caller: Caller): Promise<AdminiumDesk> {
  const cfg = await loadStaffConfig({ hosted: true, base: "/apps/ecommerce-shop/staff/", pathname: null, fetch: caller.fetchAs(), onDocument: onStaffDocument });
  if (cfg === null) throw new Error("no staff config");
  const transport = createSessionTransport({
    tableOfRef: cfg.tables,
    connectionId: cfg.connectionId ?? undefined,
    installId: cfg.installId,
    staff: { csrfToken: cfg.csrfToken, timezone: cfg.timezone, timezoneSource: cfg.timezoneSource, serverTimezone: cfg.serverTimezone, currency: cfg.currency },
    fetchImpl: caller.fetchAs(),
  });
  return new AdminiumDesk(transport, cfg, { fetchImpl: caller.fetchAs(), origin: stand.server.base });
}

export const idOf = (row: ShopRow | Row): Id => row["id"] as Id;
