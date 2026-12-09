/**
 * Northline's "Our story", a Landing page its owner made on the dashboard and
 * switched live: what the shop's own read (`_pages/`) would answer for it
 * while a Landing pages add-on is attached, in the site page format as a
 * server with sites serves it (`?v=2`): a one-page site document, its words
 * in the page's one language. In the Landing blocks a page in the shop may
 * hold: no form, and no picture (the demo carries none). Its facts are the About text's: a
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
import { shopPageHead } from "@adminiumjs/skin-kit";

import type { PageEntry, ServedPage, ServedSitePage } from "../shop/pages-read.ts";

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

const STORY: ServedSitePage = {
  v: 2,
  rev: 0,
  defaultLanguage: "en-US",
  languages: ["en-US"],
  pages: [
    {
      id: "page",
      title: "page.title",
      description: "page.description",
      sections: [
        {
          id: "hero",
          kind: "section",
          children: [
            { id: "hero-1", kind: "text", as: "heading", level: 1, text: "b.hero.heading" },
            { id: "hero-2", kind: "text", as: "paragraph", text: "b.hero.text" },
          ],
          style: { padding: "xl" },
        },
        {
          id: "start",
          kind: "section",
          children: [{ id: "start-1", kind: "text", as: "heading", level: 2, text: "b.start.text" }],
        },
        {
          id: "start-text",
          kind: "section",
          children: [{ id: "start-text-1", kind: "text", as: "paragraph", text: "b.start-text.text" }],
        },
        {
          id: "how",
          kind: "section",
          children: [
            { id: "how-1", kind: "text", as: "heading", level: 2, text: "b.how.title" },
            {
              id: "how-2",
              kind: "grid",
              style: { columns: 3, gap: "l" },
              tablet: { columns: 2 },
              phone: { columns: 1 },
              children: [
                {
                  id: "how-6",
                  kind: "stack",
                  style: { gap: "s" },
                  children: [
                    { id: "how-3", kind: "icon", icon: "truck" },
                    { id: "how-4", kind: "text", as: "heading", level: 3, text: "b.how.items.0.heading" },
                    { id: "how-5", kind: "text", as: "paragraph", text: "b.how.items.0.text" },
                  ],
                },
                {
                  id: "how-10",
                  kind: "stack",
                  style: { gap: "s" },
                  children: [
                    { id: "how-7", kind: "icon", icon: "mail" },
                    { id: "how-8", kind: "text", as: "heading", level: 3, text: "b.how.items.1.heading" },
                    { id: "how-9", kind: "text", as: "paragraph", text: "b.how.items.1.text" },
                  ],
                },
                {
                  id: "how-14",
                  kind: "stack",
                  style: { gap: "s" },
                  children: [
                    { id: "how-11", kind: "icon", icon: "check" },
                    { id: "how-12", kind: "text", as: "heading", level: 3, text: "b.how.items.2.heading" },
                    { id: "how-13", kind: "text", as: "paragraph", text: "b.how.items.2.text" },
                  ],
                },
              ],
            },
          ],
          style: { background: "surface" },
        },
        {
          id: "said",
          kind: "section",
          children: [{ id: "said-1", kind: "quote", text: "b.said.text", who: "b.said.who" }],
        },
        {
          id: "asked",
          kind: "section",
          children: [
            { id: "asked-1", kind: "text", as: "heading", level: 2, text: "b.asked.title" },
            {
              id: "asked-2",
              kind: "disclosure",
              summary: "b.asked.items.0.question",
              children: [{ id: "asked-3", kind: "text", as: "paragraph", text: "b.asked.items.0.answer" }],
            },
            {
              id: "asked-4",
              kind: "disclosure",
              summary: "b.asked.items.1.question",
              children: [{ id: "asked-5", kind: "text", as: "paragraph", text: "b.asked.items.1.answer" }],
            },
          ],
        },
      ],
    },
  ],
  words: {
    "en-US": {
      "b.hero.heading": "Our story",
      "b.hero.text": "A small outdoor-gear shop in Portland, Oregon, run by people who walk the same wet trails as you.",
      "b.start.text": "Gear we use ourselves",
      "b.start-text.text": "Northline started with a shelf of rain shells we had tested on a November trail, when nothing else we owned stayed dry.\n\nWe still carry only what we have taken out ourselves: shells, packs, boots and camp kit for days that start wet and end muddy.",
      "b.how.title": "How we work",
      "b.how.items.0.heading": "Sent from Portland",
      "b.how.items.0.text": "Every order is packed in our shop on NW Kearney Street and ships within one business day.",
      "b.how.items.1.heading": "Real answers",
      "b.how.items.1.text": "We answer every e-mail ourselves, usually the same day.",
      "b.how.items.2.heading": "30 days to decide",
      "b.how.items.2.text": "Wear it on a walk round the block. If it isn't right, send it back within 30 days.",
      "b.said.text": "The shell got me through a whole week on the coast without a damp sleeve.",
      "b.said.who": "Maya, who bought one in March",
      "b.asked.title": "Questions people ask",
      "b.asked.items.0.question": "How fast does an order leave?",
      "b.asked.items.0.answer": "Orders in by 2 p.m. Portland time leave the same business day; later ones the next.",
      "b.asked.items.1.question": "How do I find my size?",
      "b.asked.items.1.answer": "Every product has its own size guide on its page, measured on the gear itself.",
      "page.title": "Our story",
      "page.description": "How a small gear shop on NW Kearney Street came to pack and send shells, boots and camp kit from Portland.",
    },
  },
};

/** The demo's live pages: none unless `?pages=1`. */
export function demoPageList(): PageEntry[] {
  return asked ? [{ address: STORY_ADDRESS, title: shopPageHead(STORY)?.title ?? "", language: STORY.defaultLanguage }] : [];
}

/** A live page by its address, as the read answers it: null for any other (the draft among them), and with no `?pages=1`. */
export function demoPage(address: string): ServedPage | null {
  return asked && address === STORY_ADDRESS ? structuredClone(STORY) : null;
}
