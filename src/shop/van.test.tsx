/**
 * @vitest-environment jsdom
 *
 * AN ORDER WITH THE SHOP'S OWN VAN, as its customer sees it: offered at the
 * checkout while Deliveries is there, and one line on the order's own page.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { I18nProvider } from "../i18n/index.tsx";
import type { Row } from "./port.ts";
import { VanLine } from "./screens/VanLine.tsx";
import { resetShop, useShop } from "./store.ts";
import { fakePort } from "./testing.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null;
const host = document.createElement("div");

beforeEach(() => {
  resetShop(fakePort());
  useShop.setState((s) => ({ config: { ...s.config, timezone: "America/Los_Angeles" } }));
});
afterEach(() => {
  act(() => root?.unmount());
  root = null;
});
function line(more: Record<string, unknown>): string {
  const order = { id: 1, status: "packed", by_van: true, email: "ana@example.com", van_day: "2026-08-20", ...more } as Row;
  act(() => root?.unmount());
  act(() => {
    root = createRoot(host);
    root.render(
      <I18nProvider>
        <VanLine order={order} />
      </I18nProvider>,
    );
  });
  return host.textContent ?? "";
}
const WINDOW = { delivery_day: "2026-08-20", window_from: "2026-08-20T21:00:00.000Z", window_to: "2026-08-20T23:00:00.000Z" };
const ENDED = { status: "shipped", delivered_at: "2026-08-20T22:20:00.000Z" };

describe("the van on the customer's own order page", () => {
  it("is there only for an order the van takes, from the payment on", () => {
    expect(line({ by_van: false })).toBe("");
    expect(line({ by_van: null })).toBe("");
    for (const status of ["paying", "awaiting_transfer", "cancelled", "handed"]) expect(line({ status }), status).toBe("");
  });

  it("says the likely day until the office has fixed it, then the day and the window", () => {
    expect(line({ status: "paid" })).toContain("We are planning the day");
    expect(line({ status: "paid" })).toContain("Likely Thu 20 Aug");
    expect(line({ ...WINDOW, delivery_stage: 1 })).toContain("Planned");
    expect(line({ ...WINDOW, delivery_stage: 1 })).toContain("14:00–16:00");
    expect(line({ ...WINDOW, delivery_stage: 2 })).toContain("On the van");
    expect(line({ ...WINDOW, status: "shipped", delivery_stage: 3 })).toContain("On its way to you");
    expect(line({ ...WINDOW, delivery_stage: 2 })).toContain("in the mail we sent you");
    expect(line({ ...WINDOW, delivery_stage: 2, email: null })).not.toContain("mail");
  });

  it("tells a delivery apart: at the door, with a neighbour, left; and one that did not work out", () => {
    expect(line({ ...ENDED, delivery_stage: 4, delivery_how: 1 })).toContain("Delivered at 15:20Handed over at the door");
    expect(line({ ...ENDED, delivery_stage: 4, delivery_how: 2 })).toContain("A neighbour took it");
    expect(line({ ...ENDED, delivery_stage: 4, delivery_how: 3 })).toContain("Left for you at your address");
    expect(line({ ...ENDED, delivery_stage: 4, delivery_how: 6 })).toContain("Not everything was handed over. We will get back to you.");
    expect(line({ ...ENDED, delivery_stage: 5, delivery_how: 5, again_on: "2026-08-21" })).toContain("We missed you at 15:20We’ll come again on Fri 21 Aug");
    expect(line({ ...ENDED, delivery_stage: 5, delivery_how: null })).toContain("We could not deliver itWe will get back to you.");
  });

  it("unpacked, it is planned again; taken out by the office, the customer is asked to write", () => {
    expect(line({ status: "paid", delivery_stage: 0 })).toContain("We are planning the day");
    expect(line({ status: "packed", delivery_stage: 0 })).toContain("We have stopped this delivery");
  });
});
