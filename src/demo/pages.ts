/**
 * Northline's "Our story", a Landing page its owner made on the dashboard and
 * switched live: what the shop's own read (`_pages/`) would answer for it
 * while a Landing pages add-on is attached, as the kit's served page
 * document. In the Landing blocks a page in the shop may hold: no form, and
 * no picture (the demo carries none). Its facts are the About text's: a
 * small outdoor-gear shop in Portland, Oregon, on NW Kearney Street, made-up
 * words of the made-up shop. "Winter guide" is a draft: its address is the
 * shop's own 404, as any page that isn't live.
 *
 * Served only when the demo is opened with `?pages=1` (the address it opened
 * with, read once; the website's demo): the demo as an install with no
 * Landing pages add-on is the default, so the shop looks as it always did.
 *
 * DEMO BUILD ONLY: nothing in a real build imports it.
 */
import type { PageEntry, ServedPage } from "../shop/pages-read.ts";

/** The address as the page opened: `?pages=1` must outlive anything that rewrites it. */
const OPENED_WITH = typeof window === "undefined" ? "" : window.location.search;

let asked = new URLSearchParams(OPENED_WITH).get("pages") === "1";

/** Whether the demo serves its Landing pages (`?pages=1`). */
export const pagesAsked = (): boolean => asked;

/** Tests: the demo serves its Landing pages from now on (or not). */
export function servePages(on = true): void {
  asked = on;
}

/** The live page's address. */
export const STORY_ADDRESS = "our-story";
/** A draft's address: never served, so the shop's 404. */
export const DRAFT_ADDRESS = "winter-guide";

const STORY: ServedPage = {
  v: 1,
  title: "Our story",
  description: "How a small gear shop on NW Kearney Street came to pack and send shells, boots and camp kit from Portland.",
  language: "en-US",
  blocks: [
    {
      id: "hero",
      kind: "hero",
      heading: "Our story",
      text: "A small outdoor-gear shop in Portland, Oregon, run by people who walk the same wet trails as you.",
    },
    { id: "start", kind: "heading", text: "Gear we use ourselves" },
    {
      id: "start-text",
      kind: "text",
      text: "Northline started with a shelf of rain shells we had tested on a November trail, when nothing else we owned stayed dry.\n\nWe still carry only what we have taken out ourselves: shells, packs, boots and camp kit for days that start wet and end muddy.",
    },
    {
      id: "how",
      kind: "features",
      title: "How we work",
      items: [
        { icon: "truck", heading: "Sent from Portland", text: "Every order is packed in our shop on NW Kearney Street and ships within one business day." },
        { icon: "mail", heading: "Real answers", text: "We answer every e-mail ourselves, usually the same day." },
        { icon: "check", heading: "30 days to decide", text: "Wear it on a walk round the block. If it isn't right, send it back within 30 days." },
      ],
    },
    { id: "said", kind: "quote", text: "The shell got me through a whole week on the coast without a damp sleeve.", who: "Maya, who bought one in March" },
    {
      id: "asked",
      kind: "questions",
      title: "Questions people ask",
      items: [
        { question: "How fast does an order leave?", answer: "Orders in by 2 p.m. Portland time leave the same business day; later ones the next." },
        { question: "How do I find my size?", answer: "Every product has its own size guide on its page, measured on the gear itself." },
      ],
    },
  ],
};

/** The demo's live pages: none unless `?pages=1`. */
export function demoPageList(): PageEntry[] {
  return asked ? [{ address: STORY_ADDRESS, title: STORY.title, language: STORY.language ?? "" }] : [];
}

/** A live page by its address, as the read answers it: null for any other (the draft among them), and with no `?pages=1`. */
export function demoPage(address: string): ServedPage | null {
  return asked && address === STORY_ADDRESS ? structuredClone(STORY) : null;
}
