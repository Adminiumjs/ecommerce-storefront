/**
 * The outbox and its templates, as the plan and the comp ask (N3):
 *
 *   - every kind has a template in every language, and something that sends it;
 *   - only the newsletter welcome is marketing; the shop's own mail has no class
 *     and goes to the shop's e-mail in Settings (R5), never carrying a code;
 *   - every private link opens the order by the code in its fragment, and says
 *     right under it that it is just for the reader (ACC-5, N3-F15);
 *   - a payment's e-mail is dropped once paid or cancelled, the clock's cancel
 *     says the right words for the way it was to be paid;
 *   - each template stays inside what Adminium sends: 1–40 blocks, a subject
 *     and preheader of at most 200 characters, a footer of at most 1000, no
 *     HTML block, the same lists in every language.
 */
import { describe, expect, it } from "vitest";

import { buildManifest } from "./build.ts";
import { emailTemplates, ORDER_LINK, templateOf } from "./emails.ts";
import { LOCALES } from "./labels.ts";
import { KINDS, MARKETING, OUTBOX, TO_SHOP, type Kind } from "./outbox.ts";
import { EMAIL_KINDS, TABLES } from "./tables.ts";

type Producer = { kind: string; link: string; recipient?: unknown; dropWhen?: { column: string }[]; onCreate?: unknown; onChange?: { where?: unknown } };
const producers = OUTBOX.producers as Producer[];
const json = (value: unknown) => JSON.stringify(value);

describe("the outbox", () => {
  it("names every kind the messages table offers, and sends each one", () => {
    expect(Object.keys(EMAIL_KINDS)).toEqual([...KINDS]);
    expect([...new Set(producers.map((p) => p.kind))].sort()).toEqual([...KINDS].sort());
    expect(Object.keys(OUTBOX.kinds).sort()).toEqual([...KINDS].sort());
  });

  it("links only the messages table's own nullable keys", () => {
    const messages = TABLES.find((t) => t.ref === "messages")!;
    for (const column of Object.values(OUTBOX.links)) {
      const found = messages.columns.find((c) => c.ref === column);
      expect(found?.references, column).toBeDefined();
      expect(found?.nullable, column).toBe(true);
    }
  });

  it("marks the welcome alone as marketing, and the shop's own mail with no class", () => {
    expect(Object.entries(OUTBOX.classes).filter(([, c]) => c === "marketing").map(([k]) => k)).toEqual([...MARKETING]);
    for (const kind of TO_SHOP) {
      expect(OUTBOX.classes).not.toHaveProperty(kind);
      expect(producers.filter((p) => p.kind === kind).every((p) => json(p.recipient) === json({ setting: { table: "settings", column: "email" } }))).toBe(true);
    }
  });

  it("answers replies at the shop's own address", () => {
    expect(OUTBOX.settings.replyTo).toBe("email");
  });

  it("drops the transfer reminder once the order is paid or cancelled", () => {
    const reminder = producers.find((p) => p.kind === "transfer-reminder")!;
    expect(reminder.dropWhen?.map((d) => d.column)).toEqual(["due", "status"]);
  });

  it("tells a clock's cancel apart by the way the order was to be paid", () => {
    const online = producers.find((p) => p.kind === "order-cancelled-unpaid")!;
    const transfer = producers.find((p) => p.kind === "transfer-cancelled")!;
    // Cash is told as an order paid online is, never that a transfer did not come.
    expect(online.dropWhen).toEqual([{ column: "pay_method", in: ["transfer"], reason: "no-longer-needed" }]);
    expect(transfer.dropWhen).toEqual([{ column: "pay_method", in: ["online", "cash"], reason: "no-longer-needed" }]);
  });

  it("e-mails a back-in-stock request once, when the rule stamps it", () => {
    const back = producers.find((p) => p.kind === "back-in-stock")!;
    expect(back.onChange).toMatchObject({ table: "restock_requests", columns: ["notified_at"], changed: true });
    expect(back).not.toHaveProperty("repeat");
  });
});

describe.each(KINDS.map((kind) => [kind] as [Kind]))("%s", (kind) => {
  const en = templateOf(kind);
  const text = json(en);

  it("is within what Adminium sends", () => {
    for (const tag of LOCALES) {
      const t = templateOf(kind, tag);
      expect(t.blocks.length).toBeGreaterThan(0);
      expect(t.blocks.length).toBeLessThanOrEqual(40);
      expect(t.subject.length).toBeLessThanOrEqual(200);
      expect(t.preheader.length).toBeLessThanOrEqual(200);
      expect((t.footer ?? "").length).toBeLessThanOrEqual(1000);
      expect(t.blocks.map((b) => b.block)).not.toContain("email.html");
      // Every language lists the same rows: Adminium refuses a template whose `from` differs.
      expect(t.blocks.map((b) => json([b.id, b.block, b.data["from"], b.data["onlyWith"], b.data["onlyWithout"]]))).toEqual(en.blocks.map((b) => json([b.id, b.block, b.data["from"], b.data["onlyWith"], b.data["onlyWithout"]])));
    }
  });

  if (TO_SHOP.has(kind)) {
    it("carries no customer's link, and opens the desk", () => {
      expect(text).not.toContain("link_token");
      expect(text).not.toContain("manage_url");
    });
  } else if (text.includes("{{order.link_token}}")) {
    it("opens the order by its code in the fragment, and says it is just for the reader", () => {
      const buttons = en.blocks.filter((b) => b.block === "email.button" && json(b).includes("link_token"));
      expect(buttons.every((b) => b.data["url"] === ORDER_LINK)).toBe(true);
      const last = en.blocks.findIndex((b) => b.id === "just-for-you");
      expect(last).toBeGreaterThan(en.blocks.indexOf(buttons.at(-1)!));
      expect(en.blocks[last - 1]!.block).toBe("email.button");
    });
  }

  it("signs off as the comp does: help, why, and the shop's address (the welcome's address is Adminium's)", () => {
    if (TO_SHOP.has(kind)) expect(en.footer).toBe("Sent to the shop's e-mail address in Settings.");
    else if (kind === "news-welcome") expect(en.footer).not.toContain("practice.address_line1");
    else expect(en.footer).toMatch(/^Questions\?[\s\S]*\{\{practice\.address_line1\}\}/);
  });
});

describe("the private link", () => {
  it("is in every customer e-mail about an order or a return that is still the customer's to open", () => {
    const linked = KINDS.filter((kind) => json(templateOf(kind)).includes("{{order.link_token}}"));
    expect(linked).toEqual([
      "order-paid",
      "order-transfer",
      "transfer-reminder",
      "order-cancelled",
      "order-cancelled-by-us",
      "order-shipped",
      "order-new-number",
      "order-words-changed",
      "gift-sent",
      "return-asked",
      "return-approved",
      "return-received",
      "return-refunded",
      "return-declined",
    ]);
  });
});

describe("the manifest", () => {
  it("carries the outbox and a template for each kind", () => {
    const manifest = buildManifest() as { outbox: typeof OUTBOX; emailTemplates: { key: string; vars: string[] }[] };
    expect(manifest.outbox).toBe(OUTBOX);
    expect(manifest.emailTemplates.map((t) => t.key)).toEqual(Object.values(OUTBOX.kinds));
    expect(emailTemplates().length).toBeLessThanOrEqual(32);
    expect(producers.length).toBeLessThanOrEqual(32);
    for (const t of manifest.emailTemplates) expect(t.vars.length, t.key).toBeLessThanOrEqual(60);
  });
});

describe("pieces made with the buyer's words (plan 84 §1b)", () => {
  const blocks = (kind: Kind, tag = "en-US") => templateOf(kind, tag as never).blocks as { id: string; block: string; data: Record<string, unknown> }[];
  it("prints each line's words with its colour and size, never in the review's label", () => {
    const lines = blocks("order-paid").find((b) => b.id === "lines")!;
    expect(JSON.stringify(lines.data)).toContain("{{row.line_label}}");
    expect(JSON.stringify(lines.data)).not.toContain("{{row.variant_label}}");
  });
  it("says they don't come back, and (EU) no withdrawal, only on an order that holds them", () => {
    for (const kind of ["order-paid", "order-transfer"] as const) {
      const words = blocks(kind).find((b) => b.id === "words")!;
      const eu = blocks(kind).find((b) => b.id === "words-eu")!;
      expect(words.data["onlyWith"], kind).toBe("order.words_note");
      expect(eu.data["onlyWith"], kind).toBe("order.words_note_eu");
      expect(JSON.stringify(eu.data)).toContain("no right of withdrawal");
    }
    expect(blocks("order-shipped").some((b) => b.id === "words")).toBe(false);
  });
  it("tells the customer of the shop's change, with the lines as they will be printed, in every language", () => {
    for (const tag of LOCALES) {
      const changed = templateOf("order-words-changed", tag as never);
      expect(changed.subject, tag).toContain("{{order.number}}");
      expect(JSON.stringify(changed.blocks), tag).toContain("{{row.line_label}}");
    }
    expect(OUTBOX.producers.find((p) => p.kind === "order-words-changed")).toMatchObject({ onChange: { table: "orders", columns: ["words_changed_at"] } });
  });
});

describe("the review request and its reminder (plan 91)", () => {
  const mails = ["review-request", "review-reminder"] as const;
  const review = producers.filter((p) => (mails as readonly string[]).includes(p.kind)) as (Producer & { due?: { date: string; days: number; at: string }; gate?: unknown; supersede?: string })[];

  it("asks once a day after the order arrives (or is handed over, or the shop's van delivered it), and once more four days later, while the shop asks", () => {
    expect(review).toHaveLength(6);
    for (const p of review) {
      expect(p.gate).toEqual({ feature: "reviews", setting: { table: "settings", column: "reviews_on" } });
      expect(p.supersede).toBe("review");
      expect(p.dropWhen).toEqual([{ column: "review_ask", eq: 0, reason: "no-longer-needed" }]);
      expect(p.due?.at).toBe("10:00");
      expect(p.due?.days).toBe(p.kind === "review-request" ? 1 : 5);
      expect(["arrives_to", "handed_at", "delivered_at"]).toContain(p.due?.date);
    }
    expect(OUTBOX.purposes).toEqual({ "review-request": "surveys", "review-reminder": "surveys" });
    expect(OUTBOX.reviewLinks).toEqual({ kinds: [...mails], link: "line", page: "/review" });
    expect(OUTBOX.links.line).toBe("line_id");
  });

  it.each(mails.map((kind) => [kind]))("%s: five star links and a button into the review page, the stop link, and a line when there is none", (kind) => {
    for (const tag of LOCALES) {
      const t = templateOf(kind, tag);
      const blocks = t.blocks;
      const stars = blocks.find((b) => b.id === "stars")!;
      expect(json(stars)).toContain("{{reviewLink}}&star=1");
      expect(json(stars)).toContain("{{reviewLink}}&star=5");
      expect(blocks.find((b) => b.id === "write")?.data["url"]).toBe("{{reviewLink}}");
      const stop = blocks.find((b) => b.id === "stop")!;
      expect(stop.data["onlyWith"]).toBe("stopLink");
      expect(json(stop)).toContain("{{stopLink}}");
      const fallback = blocks.find((b) => b.id === "no-stop")!;
      expect(fallback.data["onlyWithout"]).toBe("stopLink");
      // Engine-made links are never listed as the template's own variables.
      expect(json(t)).not.toMatch(/"vars":\[[^\]]*"(reviewLink|stopLink)"/);
    }
  });

  it("names each star link in its language's own plural", () => {
    const labels = (tag: (typeof LOCALES)[number]) => ((templateOf("review-request", tag).blocks.find((b) => b.id === "stars")!.data["links"] as { label: string }[]).map((l) => l.label));
    expect(labels("en-US")).toEqual(["★ 1 star", "★★ 2 stars", "★★★ 3 stars", "★★★★ 4 stars", "★★★★★ 5 stars"]);
    expect(labels("de-DE")[1]).toBe("★★ 2 Sterne");
    expect(labels("cs-CZ")[4]).toBe("★★★★★ 5 hvězdiček");
    expect(labels("ar-EG").slice(0, 3)).toEqual(["★ ١ نجمة", "★★ ٢ نجمتان", "★★★ ٣ نجوم"]);
  });

  it("never asks the stars of the shipped mail any more (LEG-7)", () => {
    for (const tag of LOCALES) expect(json(templateOf("order-shipped", tag))).not.toMatch(/review|Bewertung|avis|anmeld|recenz|تقييم|评价|評價/i);
  });
});
