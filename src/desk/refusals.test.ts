/**
 * AN ADD-ON SWITCHED OFF, OR ONE THAT CANNOT ANSWER, on the desk: said in the
 * reader's words by Adminium's reason, never in the English sentence it sends.
 */
import { describe, expect, it } from "vitest";

import { refusalWords } from "./env.tsx";
import { ApiError } from "./wire.ts";

const t = ((key: string, params?: Record<string, unknown>) => (params === undefined ? key : `${key} ${JSON.stringify(params)}`)) as unknown as Parameters<typeof refusalWords>[0];
const refused = (details: Record<string, unknown>) => refusalWords(t, new ApiError(409, "POSTING_REFUSED", "The add-on behind this is switched off right now, so no code or card can be used here.", details));

describe("a refusal for an add-on's sake", () => {
  it("tells one switched off from one that cannot be asked, and names the one that holds the order", () => {
    expect(refused({ reason: "add-on-off", ledger: "value" })).toEqual({ text: "desk.err.addOnOff", tone: "warn" });
    expect(refused({ reason: "add-on-keeps" })).toEqual({ text: "desk.err.addOnKeeps", tone: "warn" });
    expect(refused({ reason: "add-on-unavailable" })).toEqual({ text: "desk.err.addOnAway", tone: "warn" });
    expect(refused({ reason: "add-on-holds", name: "Deliveries", cause: "off" })).toEqual({ text: 'desk.err.addOnHolds {"name":"Deliveries"}', tone: "warn" });
    expect(refused({ reason: "add-on-holds" })).toEqual({ text: "desk.err.addOnAway", tone: "warn" });
  });

  it("still says a spent gift card is spent", () => {
    expect(refusalWords(t, new ApiError(409, "POSTING_REFUSED", "The card is spent.", { reason: "used-up" })).text).toBe("desk.err.cardSpent");
  });
});
