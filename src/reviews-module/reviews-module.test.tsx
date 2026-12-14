// @vitest-environment jsdom
/**
 * The reviews module, the same in every app: its files are the master's (`HASHES`), and what it draws.
 */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";

import {
  deleteReview,
  modeOf,
  promiseOf,
  readHolds,
  ReviewForm,
  reviewLinkFromHash,
  ReviewsBlock,
  ReviewsPage,
  reviewsSource,
  RV_KEYS,
  RV_STAFF_KEYS,
  RvDeleteButton,
  RvDeleteForm,
  RvHeldNote,
  RvModeChoice,
  RvModeNote,
  tagOf,
  takenOf,
  type RvKey,
  type RvSource,
  type RvStaffKey,
  type RvStaffWords,
  type RvTotals,
  type RvWords,
} from "./index.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** Every app keeps its copy at `src/reviews-module/`, and runs its tests from its root. */
const DIR = join(process.cwd(), "src", "reviews-module");

/** Words that say their key and their values, so a test reads what was asked for. */
const words: RvWords = (key: RvKey, vars = {}, count) => `${key}${Object.entries(vars).map(([k, v]) => ` ${k}=${String(v)}`).join("")}${count === undefined ? "" : ` #${String(count)}`}`;

const say: RvStaffWords = (key: RvStaffKey, vars = {}, count) => `${key}${Object.entries(vars).map(([k, v]) => ` ${k}=${String(v)}`).join("")}${count === undefined ? "" : ` #${String(count)}`}`;
/** A name or an address as the module sets it apart in a sentence. */
const iso = (value: string) => `\u2068${value}\u2069`;
/** A name a promise names: isolated, its spaces no-break. */
const whole = (value: string) => iso(value.replace(/ /g, "\u00A0"));

const totals = (bars: [number, number, number, number, number]): RvTotals => ({ count: bars.reduce((a, b) => a + b, 0), sum: bars.reduce((a, n, i) => a + n * (5 - i), 0), bars });

function fakeSource(app: RvTotals | null, things: Record<string, RvTotals> = {}, n = 0): RvSource & { asked: unknown[] } {
  const asked: unknown[] = [];
  return {
    asked,
    totals: async (about) => (about === null ? app : (things[about] ?? null)),
    things: async () => new Map(Object.entries(things)),
    page: async (query) => {
      asked.push(query);
      const by = query.after !== undefined && query.after !== null;
      const from = (by && query.after !== "" ? Number(query.after) : 0) + query.offset;
      const list = Array.from({ length: Math.max(0, Math.min(query.limit, n - from)) }, (_, i) => ({ id: String(from + i + 1), stars: 5, title: null, body: `words ${String(i)}`, name: i === 0 ? null : "Ava R.", at: "2026-12-01T10:00:00.000Z", about: "1", reply: i === 1 ? "Thank you" : null }));
      return { list, count: null, next: by && from + query.limit < n ? String(from + query.limit) : null };
    },
  };
}

let root: Root | null = null;
let host: HTMLDivElement;
async function draw(node: React.ReactNode): Promise<HTMLDivElement> {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => {
    root!.render(node);
  });
  for (let i = 0; i < 5; i += 1) await act(async () => new Promise((r) => setTimeout(r, 0)));
  return host;
}
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  host?.remove();
});

describe("the module's copy", () => {
  it("is the master's, file for file (HASHES)", () => {
    const want = readdirSync(DIR)
      .filter((name) => name !== "HASHES")
      .sort()
      .map((name) => `${createHash("sha256").update(readFileSync(join(DIR, name))).digest("hex")}  ${name}`)
      .join("\n");
    expect(readFileSync(join(DIR, "HASHES"), "utf8").trim()).toBe(want);
  });

  it("imports nothing of an app", () => {
    for (const name of readdirSync(DIR).filter((n) => /\.(ts|tsx)$/.test(n))) {
      const source = readFileSync(join(DIR, name), "utf8");
      for (const [, from] of source.matchAll(/^import [^\n]* from "([^"]+)";$/gm)) expect(from === "react" || from === "react-dom/client" || from === "vitest" || from.startsWith("node:") || from.startsWith("./"), `${name}: ${from!}`).toBe(true);
    }
  });

  it("names every word it shows", () => {
    const shown = new Set<string>();
    for (const name of readdirSync(DIR).filter((n) => /\.tsx$/.test(n) && !n.endsWith(".test.tsx"))) {
      for (const [, key] of readFileSync(join(DIR, name), "utf8").matchAll(/words\("([a-zA-Z.]+)"/g)) shown.add(key!);
    }
    expect([...shown].sort()).toEqual([...RV_KEYS].sort());
    // The staff parts' words, named in their file (some through their tables).
    const staff = new Set<string>();
    for (const [, key] of readFileSync(join(DIR, "Moderation.tsx"), "utf8").matchAll(/"((?:mode|note|held|delete|reason)\.[a-zA-Z]+)"/g)) staff.add(key!);
    expect([...staff].sort()).toEqual([...RV_STAFF_KEYS].sort());
  });
});

describe("the reviews block", () => {
  it("shows nothing without a published review", async () => {
    const el = await draw(<ReviewsBlock source={fakeSource(null)} about="1" words={words} locale="en-US" howChecked="checked" fallbackName="A customer" business="Northline" allHref="/reviews" />);
    expect(el.textContent).toBe("");
  });

  it("shows the average, the bars, the newest three and the way to all of them", async () => {
    const source = fakeSource(null, { "1": totals([3, 1, 0, 0, 1]) }, 5);
    const el = await draw(<ReviewsBlock source={source} about="1" words={words} locale="en-US" howChecked="Every review is from a buyer." fallbackName="A customer" business="Northline" allHref="/reviews?about=1" />);
    expect(el.querySelector("#reviews")).not.toBeNull();
    expect(el.querySelector(".rv-avg-n")?.textContent).toBe("4.0");
    expect(el.querySelectorAll(".rv-card")).toHaveLength(3);
    expect(el.textContent).toContain("A customer");
    expect(el.textContent).toContain(`card.reply business=${iso("Northline")}`);
    expect(el.querySelector<HTMLAnchorElement>(".rv-all")?.getAttribute("href")).toBe("/reviews?about=1");
    expect(el.textContent).toContain("Every review is from a buyer.");
  });

  it("writes its figures in the page's language", async () => {
    const el = await draw(<ReviewsBlock source={fakeSource(null, { "1": totals([3, 1, 0, 0, 1]) }, 1)} about="1" words={words} locale="ar-EG" howChecked="" fallbackName="" business="" allHref="/" />);
    expect(el.querySelector(".rv-avg-n")?.textContent).toBe(new Intl.NumberFormat("ar-EG", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(4));
  });
});

describe("the full page", () => {
  it("pages from the totals, ten a page, and filters only from ten reviews", async () => {
    const few = await draw(<ReviewsPage source={fakeSource(totals([5, 2, 1, 0, 1]), {}, 9)} words={words} locale="en-US" things={[]} howChecked="" fallbackName="" business="" />);
    expect(few.querySelector(".rv-filters")).toBeNull();
    expect(few.querySelector(".rv-pager")).toBeNull();
    act(() => root?.unmount());
    const many = await draw(<ReviewsPage source={fakeSource(totals([20, 3, 0, 0, 2]), { a: totals([10, 0, 0, 0, 0]), b: totals([10, 3, 0, 0, 2]) }, 25)} words={words} locale="en-US" things={[{ key: "a", name: "Shell" }, { key: "b", name: "Boot" }]} howChecked="" fallbackName="" business="" />);
    expect(many.querySelectorAll(".rv-select")).toHaveLength(2);
    expect(many.querySelectorAll(".rv-pager-n")).toHaveLength(3);
    // A star with no review is not offered.
    const two = [...many.querySelectorAll<HTMLOptionElement>(".rv-select option")].find((o) => o.value === "2");
    expect(two?.disabled).toBe(true);
  });

  it("leaves a thing out of the filter once the catalogue has no such thing, and shows no page with no review", async () => {
    const el = await draw(<ReviewsPage source={fakeSource(totals([20, 0, 0, 0, 0]), { a: totals([10, 0, 0, 0, 0]), gone: totals([10, 0, 0, 0, 0]) }, 20)} words={words} locale="en-US" things={[{ key: "a", name: "Shell" }]} howChecked="" fallbackName="" business="" />);
    expect(el.querySelectorAll(".rv-select")).toHaveLength(1);
    act(() => root?.unmount());
    const none = await draw(<ReviewsPage source={fakeSource(null)} words={words} locale="en-US" things={[]} howChecked="" fallbackName="" business="" />);
    expect(none.textContent).toBe("");
  });
});

describe("how was it", () => {
  it("opens with the star the mail was pressed on, sends the stars and the words, and thanks", async () => {
    const sent: unknown[] = [];
    const el = await draw(
      <ReviewForm
        load={async () => ({ open: true, reviewedAt: null, shownName: "Ava R.", about: "Trail shell", detail: "Slate · M" })}
        send={async (r) => {
          sent.push(r);
        }}
        words={words}
        promise="checked"
        fallbackName="A customer"
        contactEmail="hello@example.com"
        elsewhere="https://example.com/review"
        homeHref="/"
        chosen={4}
      />,
    );
    expect(el.querySelector('[aria-checked="true"]')?.getAttribute("data-star")).toBe("4");
    expect(el.textContent).toContain(`form.promiseChecked name=${whole("Ava R.")}`);
    // The name is said once: in the promise, never again on a line of its own.
    expect(el.textContent).not.toContain("form.sentAs");
    expect(el.textContent).toContain(`form.takeDown email=${iso("hello@example.com")}`);
    const text = el.querySelector<HTMLTextAreaElement>("#rv-body")!;
    expect(text.maxLength).toBe(2000);
    await act(async () => {
      el.querySelector<HTMLFormElement>("form")!.requestSubmit();
    });
    expect(sent).toEqual([{ stars: 4, title: null, body: null }]);
    expect(el.textContent).toContain("thanks.title");
    expect(el.querySelector<HTMLAnchorElement>('a[href="https://example.com/review"]')).not.toBeNull();
  });

  it("asks for the stars, says plainly to take out an address, and reads a used or dead link", async () => {
    const el = await draw(
      <ReviewForm
        load={async () => ({ open: true, reviewedAt: null, shownName: "", about: "Trail shell", detail: null })}
        send={async () => {
          throw Object.assign(new Error("rejected"), { code: "PUBLIC_WRITE_REJECTED" });
        }}
        words={words}
        promise="private"
        fallbackName="A customer"
        contactEmail={null}
        elsewhere={null}
        homeHref="/"
      />,
    );
    expect(el.textContent).toContain("form.promisePrivate");
    // Only the team reads it: "sent as", never "shown as".
    expect(el.querySelector(".rv-strong")?.textContent).toBe("A customer");
    expect(el.textContent).toContain("form.sentAs");
    await act(async () => {
      el.querySelector<HTMLFormElement>("form")!.requestSubmit();
    });
    expect(el.textContent).toContain("form.errStars");
    await act(async () => {
      el.querySelector<HTMLButtonElement>('[data-star="5"]')!.click();
    });
    await act(async () => {
      el.querySelector<HTMLFormElement>("form")!.requestSubmit();
    });
    expect(el.textContent).toContain("form.errAddress");
    act(() => root?.unmount());
    const used = await draw(<ReviewForm load={async () => ({ open: false, reviewedAt: "2026-12-01", shownName: "", about: "", detail: null })} send={async () => {}} words={words} promise="private" fallbackName="" contactEmail={null} elsewhere={null} homeHref="/" />);
    expect(used.textContent).toContain("already.title");
    act(() => root?.unmount());
    const dead = await draw(<ReviewForm load={async () => null} send={async () => {}} words={words} promise="private" fallbackName="" contactEmail={null} elsewhere={null} homeHref="/" />);
    expect(dead.textContent).toContain("expired.title");
  });

  it("reads the token and the star from the fragment only", () => {
    const token = "a".repeat(48);
    expect(reviewLinkFromHash(`#${token}&star=3`)).toEqual({ token, star: 3 });
    expect(reviewLinkFromHash("#short")).toEqual({ token: null, star: 0 });
    expect(reviewLinkFromHash(`#${token}&star=9`)).toEqual({ token, star: 0 });
  });
});

describe("reading through the app's key", () => {
  it("asks for the stars and the thing together, newest first, and reads a list not there as none", async () => {
    const paths: string[] = [];
    const source = reviewsSource(async (path) => {
      paths.push(path);
      if (path.includes("totals")) throw Object.assign(new Error("no"), { status: 404 });
      return { data: [{ id: 1, stars: 4, about_key: "7", shown_name: "Ava R.", submitted_at: "2026-12-01", body: "Good", title: null, reply: null }], count: { rows: 1, atLeast: false } };
    }, { reviews: "forms_reviews", totals: "forms_review_totals" });
    expect(await source.totals(null)).toBeNull();
    const page = await source.page({ about: "7", stars: 4, limit: 10, offset: 0 });
    expect(page.list[0]).toMatchObject({ id: "1", stars: 4, about: "7", name: "Ava R." });
    expect(page.count).toEqual({ rows: 1, atLeast: false });
    const asked = new URL(`https://x${paths[1]!}`);
    expect(JSON.parse(asked.searchParams.get("where")!)).toEqual({ and: [{ column: "stars", op: "eq", value: 4 }, { column: "about_key", op: "eq", value: "7" }] });
    expect(asked.searchParams.get("order")).toBe("submitted_at.desc");
  });
});

describe("past the numbered pages", () => {
  it("reads on by the engine's own cursor: past the numbered pages 50 at a time, once, then from each page's next", async () => {
    const paths: string[] = [];
    const source = reviewsSource(async (path) => {
      paths.push(path);
      const asked = new URL(`https://x${path}`).searchParams;
      const at = asked.get("cursor") === "" ? 0 : Number(asked.get("cursor")!.slice(1));
      const limit = Number(asked.get("limit"));
      return { data: [{ id: at + 1, stars: 5, about_key: "7", submitted_at: "2026-12-01", body: null, title: null, shown_name: null, reply: null }], cursor: { next: `c${String(at + limit)}` } };
    }, { reviews: "forms_reviews", totals: "forms_review_totals" });
    const page = await source.page({ about: "7", stars: null, limit: 10, offset: 120, after: "" });
    const asked = paths.map((path) => new URL(`https://x${path}`).searchParams).map((q) => [q.get("cursor"), q.get("limit"), q.get("offset")]);
    // The cursor it is handed, never one written here; and no offset beside it.
    expect(asked).toEqual([["", "50", null], ["c50", "50", null], ["c100", "20", null], ["c120", "10", null]]);
    expect([page.list.map((r) => r.id), page.next]).toEqual([["121"], "c130"]);
    paths.length = 0;
    await source.page({ about: "7", stars: null, limit: 10, offset: 0, after: page.next });
    expect(paths.map((path) => new URL(`https://x${path}`).searchParams.get("cursor"))).toEqual(["c130"]);
  });

  it("goes on past page 100 from the last review shown, and back", async () => {
    const source = fakeSource(totals([1200, 0, 0, 0, 0]), {}, 1200);
    const el = await draw(<ReviewsPage source={source} words={words} locale="en-US" things={[]} howChecked="" fallbackName="" business="" />);
    const button = (label: string) => [...el.querySelectorAll<HTMLButtonElement>(".rv-pager-n")].find((b) => b.textContent === label);
    const step = (i: number) => el.querySelectorAll<HTMLButtonElement>(".rv-pager-step")[i]!;
    // The numbered pages stop at 100.
    expect(el.querySelectorAll(".rv-pager-n")).toHaveLength(5);
    for (let n = 0; n < 60 && button("100")?.getAttribute("aria-current") !== "page"; n += 1) {
      const last = [...el.querySelectorAll<HTMLButtonElement>(".rv-pager-n")].at(-1)!;
      await act(async () => last.click());
    }
    expect(button("100")?.getAttribute("aria-current")).toBe("page");
    expect(step(1).disabled).toBe(false);
    await act(async () => step(1).click());
    for (let i = 0; i < 3; i += 1) await act(async () => new Promise((r) => setTimeout(r, 0)));
    expect(source.asked.at(-1)).toMatchObject({ after: "", offset: 1000 });
    expect(el.querySelector(".rv-card")?.textContent).toContain("words 0");
    // On again, from that page's own cursor.
    await act(async () => step(1).click());
    for (let i = 0; i < 3; i += 1) await act(async () => new Promise((r) => setTimeout(r, 0)));
    expect(source.asked.at(-1)).toMatchObject({ after: "1010", offset: 0 });
    await act(async () => step(0).click());
    for (let i = 0; i < 3; i += 1) await act(async () => new Promise((r) => setTimeout(r, 0)));
    expect(source.asked.at(-1)).toMatchObject({ after: "", offset: 1000 });
    expect(el.querySelector('.rv-pager-n[aria-current="page"]')).toBeNull();
    await act(async () => step(0).click());
    for (let i = 0; i < 3; i += 1) await act(async () => new Promise((r) => setTimeout(r, 0)));
    expect(source.asked.at(-1)).toMatchObject({ offset: 990, after: null });
  });
});

describe("step 2: what the customer is told", () => {
  const link = async () => ({ open: true, reviewedAt: null, shownName: "Ava R.", about: "Trail shell", detail: null });
  const submit = async (el: HTMLElement) => {
    await act(async () => {
      el.querySelector<HTMLFormElement>("form")!.requestSubmit();
    });
  };

  it("promises it goes up now, and thanks with what the engine did: on the site, or waiting", async () => {
    const el = await draw(<ReviewForm load={link} send={async () => ({ state: "published" })} words={words} promise="now" fallbackName="A customer" contactEmail={null} elsewhere={null} homeHref="/" chosen={5} />);
    expect(el.textContent).toContain(`form.promiseNow name=${whole("Ava R.")}`);
    await submit(el);
    expect(el.textContent).toContain("thanks.published");
    expect(el.textContent).not.toContain("thanks.waiting");
    act(() => root?.unmount());
    const held = await draw(<ReviewForm load={link} send={async () => ({ state: "waiting" })} words={words} promise="now" fallbackName="A customer" contactEmail={null} elsewhere={null} homeHref="/" chosen={2} />);
    await submit(held);
    expect(held.textContent).toContain("thanks.waiting");
    expect(held.textContent).not.toContain("thanks.published");
  });

  it("says nothing of where it went when the engine did not say, or when it stays with the team", async () => {
    const old = await draw(<ReviewForm load={link} send={async () => {}} words={words} promise="checked" fallbackName="" contactEmail={null} elsewhere={null} homeHref="/" chosen={3} />);
    await submit(old);
    expect(old.textContent).toContain("thanks.title");
    expect(old.textContent).not.toMatch(/thanks\.(published|waiting)/);
    act(() => root?.unmount());
    const kept = await draw(<ReviewForm load={link} send={async () => ({ state: "waiting" })} words={words} promise="private" fallbackName="" contactEmail={null} elsewhere={null} homeHref="/" chosen={3} />);
    await submit(kept);
    expect(kept.textContent).not.toContain("thanks.waiting");
  });

  it("asks a patient themselves: unticked, private; ticked, the app's word unless they pick their own name", async () => {
    const sent: unknown[] = [];
    const el = await draw(
      <ReviewForm
        load={link}
        send={async (r) => {
          sent.push(r);
          return { state: "waiting" };
        }}
        words={words}
        promise="checked"
        consent={{ business: "Elm Clinic" }}
        fallbackName="A patient"
        contactEmail={null}
        elsewhere={null}
        homeHref="/"
        chosen={4}
      />,
    );
    const box = el.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
    expect(box.checked).toBe(false);
    expect(el.textContent).toContain(`form.mayShow business=${iso("Elm Clinic")}`);
    expect(el.textContent).toContain("form.notTicked");
    expect(el.textContent).toContain("form.promisePrivate");
    expect(el.querySelector(".rv-names")).toBeNull();
    await act(async () => box.click());
    expect(el.textContent).toContain(`form.promiseChecked name=${whole("A patient")}`);
    const names = el.querySelectorAll<HTMLInputElement>('.rv-names input[type="radio"]');
    expect([...names].map((n) => n.checked)).toEqual([true, false]);
    await act(async () => names[1]!.click());
    expect(el.textContent).toContain(`form.promiseChecked name=${whole("Ava R.")}`);
    await submit(el);
    expect(sent).toEqual([{ stars: 4, title: null, body: null, mayShow: true, showName: true }]);
    expect(el.textContent).toContain("thanks.waiting");
  });

  it("sends no tick as private, and says no 'we'll check it'", async () => {
    const sent: unknown[] = [];
    const el = await draw(
      <ReviewForm
        load={link}
        send={async (r) => {
          sent.push(r);
          return { state: "waiting" };
        }}
        words={words}
        promise="now"
        consent={{ business: "Elm Clinic" }}
        fallbackName="A patient"
        contactEmail={null}
        elsewhere={null}
        homeHref="/"
        chosen={5}
      />,
    );
    await submit(el);
    expect(sent).toEqual([{ stars: 5, title: null, body: null, mayShow: false, showName: false }]);
    expect(el.textContent).not.toContain("thanks.waiting");
  });

  it("reads the promise from the settings, and the engine's reply", () => {
    expect([promiseOf(false, "open"), promiseOf(true, "check"), promiseOf(true, null), promiseOf(true, "hold"), promiseOf(true, "open")]).toEqual(["private", "checked", "checked", "now", "now"]);
    expect([modeOf("hold"), modeOf("nope"), modeOf(undefined)]).toEqual(["hold", "check", "check"]);
    expect([takenOf({ data: { state: "published" } }), takenOf({ data: { reviewedAt: "x" } }), takenOf(null)]).toEqual([{ state: "published" }, { state: null }, { state: null }]);
  });
});

describe("step 2: the screens' small fixes", () => {
  it("formats in the app's numbering system when it keeps one", async () => {
    expect(tagOf("ar-EG", "latn")).toBe("ar-EG-u-nu-latn");
    expect(tagOf("ar-EG-u-nu-arab", "latn")).toBe("ar-EG-u-nu-arab");
    expect(tagOf("en-US")).toBe("en-US");
    const el = await draw(<ReviewsBlock source={fakeSource(null, { "1": totals([3, 1, 0, 0, 1]) }, 1)} about="1" words={words} locale="ar-EG" numbering="latn" howChecked="" fallbackName="" business="" allHref="/" />);
    expect(el.querySelector(".rv-avg-n")?.textContent).toBe(new Intl.NumberFormat("ar-EG-u-nu-latn", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(4));
    expect(el.querySelector(".rv-avg-n")?.textContent).toMatch(/^4/);
  });

  it("says the count once with no filter, and what a filter leaves", async () => {
    const el = await draw(<ReviewsPage source={fakeSource(totals([20, 3, 0, 0, 2]), { a: totals([10, 0, 0, 0, 0]), b: totals([10, 3, 0, 0, 2]) }, 25)} words={words} locale="en-US" things={[{ key: "a", name: "Shell" }, { key: "b", name: "Boot" }]} howChecked="" fallbackName="" business="" />);
    expect(el.textContent).not.toContain("page.shown");
    const stars = el.querySelector<HTMLSelectElement>(".rv-select")!;
    await act(async () => {
      stars.value = "5";
      stars.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(el.querySelector('[role="status"]')?.textContent).toBe("page.shown n=20 #20");
  });

  it("offers the way back to all reviews when one thing is chosen with no filter on screen", async () => {
    const source = fakeSource(totals([4, 0, 0, 0, 0]), { a: totals([2, 0, 0, 0, 0]), b: totals([2, 0, 0, 0, 0]) }, 4);
    const el = await draw(<ReviewsPage source={source} words={words} locale="en-US" things={[{ key: "a", name: "Shell" }, { key: "b", name: "Boot" }]} howChecked="" fallbackName="" business="" about="a" />);
    expect(el.querySelector(".rv-filters")).toBeNull();
    const clear = el.querySelector<HTMLButtonElement>(".rv-clear")!;
    expect(clear.textContent).toBe("page.allThings");
    await act(async () => clear.click());
    for (let i = 0; i < 3; i += 1) await act(async () => new Promise((r) => setTimeout(r, 0)));
    expect(el.querySelector(".rv-clear")).toBeNull();
    expect(source.asked.at(-1)).toMatchObject({ about: null });
  });

  it("lets a long card title wrap, and draws every control's edge at 3:1", () => {
    const css = readFileSync(join(DIR, "reviews.css"), "utf8");
    expect(/\.rv-card-title \{[^}]*overflow-wrap: anywhere/.test(css)).toBe(true);
    expect(/\.rv-input \{[^}]*border: 1px solid var\(--border-control/.test(css)).toBe(true);
    expect(/\.rv-pager-step \{[^}]*border: 1px solid var\(--border-control/.test(css)).toBe(true);
    // The "How was it?" page keeps its own gutters and width.
    expect(/\.rv-review \{[^}]*padding-inline: 1rem/.test(css)).toBe(true);
  });
});

describe("step 2: the staff parts", () => {
  const parts = { button: "x-btn", primary: "x-primary", danger: "x-danger", note: "x-note", warn: "x-warn", check: "x-check" };

  it("offers the three modes, each saying what it does, and that a change applies to reviews after it", async () => {
    const chose: string[] = [];
    const el = await draw(<RvModeChoice value="check" onChange={(m) => chose.push(m)} say={say} parts={parts} />);
    const radios = [...el.querySelectorAll<HTMLInputElement>('input[type="radio"]')];
    expect(radios.map((r) => [r.value, r.checked])).toEqual([["check", true], ["hold", false], ["open", false]]);
    expect(el.textContent).toContain("mode.holdHint");
    expect(el.textContent).toContain("mode.applies");
    expect(el.querySelector("label")?.className).toBe("rv-st-mode x-check");
    await act(async () => radios[1]!.click());
    expect(chose).toEqual(["hold"]);
  });

  it("asks an updated install once: publish at once, or keep checking", async () => {
    const chose: string[] = [];
    const el = await draw(<RvModeNote say={say} parts={parts} onChoose={(m) => chose.push(m)} />);
    expect(el.querySelector('[role="note"]')?.className).toBe("rv-st-note x-note");
    const [on, keep] = [...el.querySelectorAll<HTMLButtonElement>("button")];
    expect(on!.className).toBe("x-btn x-primary");
    await act(async () => on!.click());
    await act(async () => keep!.click());
    expect(chose).toEqual(["hold", "check"]);
  });

  it("says why a review waits: the hold, or advice, and a private one never goes up", async () => {
    const el = await draw(<RvHeldNote hold={{ id: "1", reasons: ["phone", "shouting"], private: null, mode: "hold", held: true }} say={say} locale="en-US" parts={parts} />);
    expect(el.textContent).toBe("held.held what=held.phone and held.shouting");
    expect(el.firstElementChild?.className).toBe("rv-st-held x-warn");
    act(() => root?.unmount());
    const advice = await draw(<RvHeldNote hold={{ id: "1", reasons: ["abuse"], private: "site-off", mode: "check", held: false }} say={say} locale="en-US" parts={parts} />);
    expect([...advice.querySelectorAll("p")].map((p) => p.textContent)).toEqual(["held.siteOff", "held.advice what=held.abuse"]);
    act(() => root?.unmount());
    const clean = await draw(<RvHeldNote hold={{ id: "1", reasons: [], private: null, mode: "open", held: false }} say={say} locale="en-US" />);
    expect(clean.textContent).toBe("");
  });

  it("deletes only with a reason from the fixed list, says it can't be undone, and cancels on Escape", async () => {
    const deleted: string[] = [];
    let cancelled = 0;
    const el = await draw(
      <RvDeleteForm
        say={say}
        parts={parts}
        onDelete={(r) => {
          deleted.push(r);
        }}
        onCancel={() => (cancelled += 1)}
      />,
    );
    expect([...el.querySelectorAll<HTMLInputElement>('input[type="radio"]')].map((r) => r.value)).toEqual(["abusive", "names-someone", "not-about-us", "looks-fake", "author-asked"]);
    expect(el.textContent).toContain("delete.cantUndo");
    expect(document.activeElement).toBe(el.querySelector('input[value="abusive"]'));
    const confirm = el.querySelector<HTMLButtonElement>("button.x-danger")!;
    await act(async () => confirm.click());
    expect(deleted).toEqual([]);
    expect(el.querySelector('[role="alert"]')?.textContent).toBe("delete.err");
    await act(async () => el.querySelector<HTMLInputElement>('input[value="looks-fake"]')!.click());
    await act(async () => confirm.click());
    expect(deleted).toEqual(["looks-fake"]);
    await act(async () => {
      el.querySelector("input")!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(cancelled).toBe(1);
    act(() => root?.unmount());
    let opened = 0;
    const button = await draw(<RvDeleteButton say={say} parts={parts} onClick={() => (opened += 1)} />);
    await act(async () => button.querySelector("button")!.click());
    expect([button.textContent, opened]).toEqual(["delete.open", 1]);
  });

  it("reads the holds a hundred at a time, and an engine without them as none; deletes by the engine's verb", async () => {
    const paths: string[] = [];
    const holds = await readHolds(
      async (path) => {
        paths.push(path);
        const ids = new URL(`https://x${path}`).searchParams.get("ids")!.split(",");
        return { data: ids.map((id) => ({ id, reasons: ["phone", "unknown-code"], private: null, mode: "hold", held: true })) };
      },
      "c 1",
      "forms_reviews",
      Array.from({ length: 150 }, (_, i) => String(i + 1)),
    );
    expect(paths).toHaveLength(2);
    expect(paths[0]!.startsWith("/api/v1/reviews/c%201/forms_reviews/holds?ids=1,2,")).toBe(true);
    expect(holds.size).toBe(150);
    expect(holds.get("7")).toEqual({ id: "7", reasons: ["phone"], private: null, mode: "hold", held: true });
    const none = await readHolds(async () => {
      throw Object.assign(new Error("no"), { status: 404 });
    }, "c", "t", ["1"]);
    expect(none.size).toBe(0);
    await expect(readHolds(async () => {
      throw Object.assign(new Error("down"), { status: 500 });
    }, "c", "t", ["1"])).rejects.toThrow("down");
    const posted: unknown[] = [];
    await deleteReview(async (path, body) => posted.push([path, body]), "c", "forms_reviews", "12", "author-asked");
    expect(posted).toEqual([["/api/v1/reviews/c/forms_reviews/12/delete", { reason: "author-asked" }]]);
  });
});
