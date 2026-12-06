// SPDX-License-Identifier: AGPL-3.0-only
//
// demo-photos.mjs — draw the demo's made-up product photos.
//
// Every picture in `src/demo/photos/` is MADE BY THIS SCRIPT: each one is an
// SVG "studio shot" drawn from the shapes below (a soft backdrop, a floor
// shadow, the product's silhouette lit by SVG lighting filters, a little
// grain), rendered in Playwright's Chromium and saved as a JPEG. Nothing is
// downloaded and no image service is asked: the pictures are the project's
// own, under the repo's licence (AGPL-3.0-only, see LICENSE).
//
// They are fiction for the demo only (`src/demo/photos.ts` reads them behind
// the demo's `photos` flag); a real build never carries them.
//
//   node scripts/demo-photos.mjs              draw every picture
//   node scripts/demo-photos.mjs ember-2 hero draw only these names
//
// Deterministic: no clock, no Math.random (a seeded generator), the same
// Chromium; the same run writes the same files.
import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { chromium } from "playwright-core";

const ROOT = join(import.meta.dirname, "..");
const OUT = join(ROOT, "src", "demo", "photos");
const DATA = JSON.parse(readFileSync(join(ROOT, "src", "sample", "northline-data.json"), "utf8"));
const QUALITY = 80;

// ── colour ──────────────────────────────────────────────────────────────────

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const hexOf = (c) => `#${c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("")}`;
const mix = (a, b, t) => hexOf(rgb(a).map((v, i) => v + (rgb(b)[i] - v) * t));
const dark = (c, t) => mix(c, "#000000", t);
const light = (c, t) => mix(c, "#ffffff", t);

/** A seeded generator (mulberry32): the same numbers every run. */
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ── the studio's filters and pieces ───────────────────────────────────────

const LIGHT = `<feDistantLight azimuth="225" elevation="50"/>`;

/** A lit surface: the part's own alpha, blurred, is its height; noise in it is the cloth's grain. */
function surface(id, { blur, scale = 5, grain = 0, freq = 0.9, octaves = 2, spec = 0.25, exp = 16, kd = 1.28, seed = 3 }) {
  const noise =
    grain > 0
      ? `<feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="${octaves}" seed="${seed}" result="n"/>
         <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  ${grain} 0 0 0 0" result="na"/>
         <feComposite in="h" in2="na" operator="arithmetic" k2="1" k3="1" result="hn"/>`
      : `<feComposite in="h" in2="h" operator="arithmetic" k2="1" result="hn"/>`;
  return `<filter id="${id}" x="-15%" y="-15%" width="130%" height="130%" color-interpolation-filters="sRGB">
    <feGaussianBlur in="SourceAlpha" stdDeviation="${blur}" result="h"/>
    ${noise}
    <feDiffuseLighting in="hn" surfaceScale="${scale}" diffuseConstant="${kd}" lighting-color="#fff" result="d">${LIGHT}</feDiffuseLighting>
    <feSpecularLighting in="hn" surfaceScale="${scale}" specularConstant="${spec}" specularExponent="${exp}" lighting-color="#fff" result="s">${LIGHT}</feSpecularLighting>
    <feComposite in="SourceGraphic" in2="d" operator="arithmetic" k1="1" result="lit"/>
    <feComposite in="s" in2="SourceAlpha" operator="in" result="s2"/>
    <feComposite in="lit" in2="s2" operator="arithmetic" k2="1" k3="1" result="out"/>
    <feComposite in="out" in2="SourceAlpha" operator="in"/>
  </filter>`;
}

const blurFilter = (id, s) => `<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${s}"/></filter>`;

const DEFS = `
  ${surface("fabric", { blur: 11, scale: 5, grain: 0.07, freq: 0.85 })}
  ${surface("ripstop", { blur: 9, scale: 4, grain: 0.05, freq: 1.1, spec: 0.35, exp: 22 })}
  ${surface("fleece", { blur: 13, scale: 6, grain: 0.22, freq: 0.32, octaves: 3, spec: 0.12, seed: 9 })}
  ${surface("knit", { blur: 14, scale: 6, grain: 0.14, freq: 0.55, octaves: 3, spec: 0.1, seed: 5 })}
  ${surface("soft", { blur: 20, scale: 8, grain: 0.05, freq: 0.7, spec: 0.3, exp: 14 })}
  ${surface("suede", { blur: 8, scale: 4, grain: 0.18, freq: 0.6, octaves: 3, spec: 0.12, seed: 11 })}
  ${surface("firm", { blur: 4, scale: 3, grain: 0.04, spec: 0.2 })}
  ${surface("hard", { blur: 2.5, scale: 3, spec: 0.7, exp: 30 })}
  ${surface("gloss", { blur: 14, scale: 6, grain: 0.02, spec: 0.9, exp: 26 })}
  ${surface("coat", { blur: 6, scale: 3, grain: 0.06, freq: 1.4, spec: 0.3, exp: 18, seed: 13 })}
  <filter id="volume" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">
    <feGaussianBlur in="SourceAlpha" stdDeviation="38" result="h"/>
    <feDiffuseLighting in="h" surfaceScale="10" diffuseConstant="1.3" lighting-color="#fff" result="d">${LIGHT}</feDiffuseLighting>
    <feComposite in="SourceGraphic" in2="d" operator="arithmetic" k1="1" result="lit"/>
    <feComposite in="lit" in2="SourceAlpha" operator="in"/>
  </filter>
  ${blurFilter("b2", 2)}${blurFilter("b4", 4)}${blurFilter("b7", 7)}${blurFilter("b12", 12)}${blurFilter("b26", 26)}${blurFilter("b40", 40)}
  <filter id="grain" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed="7" stitchTiles="stitch"/>
    <feColorMatrix type="matrix" values="0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0 0 0 0 1"/>
  </filter>
  <linearGradient id="cyl" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#000" stop-opacity=".42"/>
    <stop offset=".1" stop-color="#000" stop-opacity=".16"/>
    <stop offset=".26" stop-color="#fff" stop-opacity=".16"/>
    <stop offset=".33" stop-color="#fff" stop-opacity=".38"/>
    <stop offset=".4" stop-color="#fff" stop-opacity=".1"/>
    <stop offset=".66" stop-color="#000" stop-opacity=".02"/>
    <stop offset=".86" stop-color="#000" stop-opacity=".22"/>
    <stop offset="1" stop-color="#000" stop-opacity=".46"/>
  </linearGradient>
  <linearGradient id="steel" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#5d636a"/><stop offset=".22" stop-color="#b9bec3"/><stop offset=".34" stop-color="#f1f2f3"/>
    <stop offset=".48" stop-color="#a3a9af"/><stop offset=".78" stop-color="#80868d"/><stop offset="1" stop-color="#4c5157"/>
  </linearGradient>
  <linearGradient id="brass" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#6e5524"/><stop offset=".3" stop-color="#d9b866"/><stop offset=".42" stop-color="#f4e3ab"/>
    <stop offset=".6" stop-color="#b8954a"/><stop offset="1" stop-color="#5e4720"/>
  </linearGradient>
  <radialGradient id="glass" cx=".42" cy=".38" r=".7">
    <stop offset="0" stop-color="#f6f1dc"/><stop offset=".18" stop-color="#cfc8a8"/><stop offset=".5" stop-color="#55585c"/><stop offset="1" stop-color="#1d1f22"/>
  </radialGradient>
`;

/** One piece of a product: its shape, its colour, lit by a surface. */
const part = (d, fill, f = "fabric", extra = "") => `<path d="${d}" fill="${fill}" filter="url(#${f})" ${extra}/>`;
/** The soft shadow a raised piece drops on what lies under it. */
const cast = (d, op = 0.3, dx = 4, dy = 7, b = "b7") => `<path d="${d}" fill="#000" opacity="${op}" transform="translate(${dx} ${dy})" filter="url(#${b})"/>`;
const stitch = (d, col, w = 2, op = 0.5) => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-dasharray="7 6" stroke-linecap="round" opacity="${op}"/>`;
const seam = (d, col, w = 2.5, op = 0.45) => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" opacity="${op}"/>`;
const band = (d, col, w, f = "firm", extra = "") => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" filter="url(#${f})" ${extra}/>`;
/** A zip: its tape, its teeth, a shadow under it. */
const zip = (d, tape = "#25282d") =>
  `<path d="${d}" fill="none" stroke="#000" stroke-width="9" opacity=".18" transform="translate(1 3)" filter="url(#b2)"/>` +
  `<path d="${d}" fill="none" stroke="${tape}" stroke-width="8" stroke-linecap="round"/>` +
  `<path d="${d}" fill="none" stroke="#6b7077" stroke-width="5" stroke-dasharray="2 2.4"/>`;
/** A zip's pull hanging from a point. */
const pull = (x, y, a = 0) =>
  `<g transform="translate(${x} ${y}) rotate(${a})">${cast("M-6 0 h12 v26 q0 6 -6 6 q-6 0 -6 -6z", 0.3, 2, 4, "b2")}` +
  `<path d="M-6 0 h12 v26 q0 6 -6 6 q-6 0 -6 -6z" fill="#2a2d32" filter="url(#hard)"/><path d="M0 32 q-5 16 0 24 q5 -8 0 -24" fill="none" stroke="#1d2024" stroke-width="3"/></g>`;
const rr = (x, y, w, h, r) => `M${x + r} ${y} H${x + w - r} Q${x + w} ${y} ${x + w} ${y + r} V${y + h - r} Q${x + w} ${y + h} ${x + w - r} ${y + h} H${x + r} Q${x} ${y + h} ${x} ${y + h - r} V${y + r} Q${x} ${y} ${x + r} ${y} Z`;
const buckle = (x, y, w = 30, h = 34) => cast(rr(x, y, w, h, 6), 0.35, 2, 4, "b4") + part(rr(x, y, w, h, 6), "#26292e", "hard") + seam(`M${x + 6} ${y + h / 2} h${w - 12}`, "#4a4f56", 3, 0.8);
/** The shop's little mountain, as a logo on a product. */
const mark = (x, y, s = 1, col = "#eceae4", op = 0.85) => `<path d="M${x - 14 * s} ${y + 8 * s} L${x - 3 * s} ${y - 9 * s} L${x + 3 * s} ${y - 1 * s} L${x + 7 * s} ${y - 6 * s} L${x + 15 * s} ${y + 8 * s} Z" fill="${col}" opacity="${op}"/>`;
/** A path drawn the other way round (x → 800 − x), so a mirrored piece keeps the light where it was: a negative scale would turn the lighting filters black. */
function mirrorD(d) {
  const tokens = d.match(/[A-Za-z]|-?\d*\.?\d+/g) ?? [];
  let out = "";
  let cmd = "";
  let i = 0;
  for (const t of tokens) {
    if (/[A-Za-z]/.test(t)) {
      cmd = t;
      i = 0;
      out += ` ${t}`;
      continue;
    }
    const v = Number(t);
    let x;
    if (cmd === "H") x = true;
    else if (cmd === "h") x = "rel";
    else if (cmd === "V" || cmd === "v") x = false;
    else x = i % 2 === 0 ? (cmd === cmd.toUpperCase() ? true : "rel") : false;
    out += ` ${x === true ? 800 - v : x === "rel" ? -v : v}`;
    i++;
  }
  return out.trim();
}
const mirrorX = (inner) => inner.replace(/ d="([^"]*)"/g, (_, d) => ` d="${mirrorD(d)}"`);

/** The floor's shadows under a thing that stands: a wide soft one and a tight one where it touches. */
const floor = (cx, y, rx, op = 1) =>
  `<ellipse cx="${cx + 26}" cy="${y + 8}" rx="${rx * 1.08}" ry="${rx * 0.14}" fill="#000" opacity="${0.26 * op}" filter="url(#b26)"/>` +
  `<ellipse cx="${cx + 6}" cy="${y + 2}" rx="${rx * 0.92}" ry="${Math.max(6, rx * 0.04)}" fill="#000" opacity="${0.42 * op}" filter="url(#b7)"/>`;
/** A thing that hangs or lies flat: its shadow falls behind it, offset from the light. */
const behind = (d, op = 0.3) => `<path d="${d}" fill="#000" opacity="${op}" transform="translate(18 22)" filter="url(#b26)"/>`;

// ── the products, each drawn in an 800×1000 frame ──────────────────────────

const GARMENT = {
  sleeveL: "M300 330 C262 336 236 352 226 384 C212 470 198 590 190 712 L250 726 C258 620 270 520 292 444 Z",
  cuffL: "M190 706 L250 720 L246 752 L186 740 Z",
  body: "M300 328 C330 318 360 336 400 338 C440 336 470 318 500 328 C520 340 532 380 528 440 C526 560 530 680 536 772 C480 788 320 788 264 772 C270 680 274 560 272 440 C268 380 280 340 300 328 Z",
  outline: "M300 328 C262 336 236 352 226 384 C212 470 198 590 186 740 L246 752 L276 520 L264 772 C320 788 480 788 536 772 L524 520 L554 752 L614 740 C602 590 588 470 574 384 C564 352 538 336 500 328 C470 318 440 336 400 338 C360 336 330 318 300 328 Z",
};

/** A top on an unseen form: two sleeves, a body, its neck drawn by the caller. */
function garment(c, f, { cuff = dark(c, 0.12), neck = "", over = "", seams = true, slim = 1 } = {}) {
  const sleeves = cast(GARMENT.sleeveL, 0.25) + part(GARMENT.sleeveL, dark(c, 0.04), f) + part(GARMENT.cuffL, cuff, f);
  const inner =
    behind(GARMENT.outline, 0.22) +
    sleeves +
    mirrorX(sleeves) +
    cast(GARMENT.body, 0.28, 0, 4) +
    part(GARMENT.body, c, f) +
    (seams ? seam("M300 330 C296 380 292 410 280 440", dark(c, 0.4)) + seam("M500 330 C504 380 508 410 520 440", dark(c, 0.4)) : "") +
    stitch("M268 760 C330 774 470 774 532 760", light(c, 0.35), 2, 0.4) +
    neck +
    over;
  return `<g transform="translate(400 0) scale(${slim} 1) translate(-400 0)"><g filter="url(#volume)">${inner}</g></g>`;
}

const DRAW = {
  "ridgeline-28": (c) => {
    const body = "M268 776 C262 640 256 470 266 380 C276 300 330 258 400 256 C470 258 524 300 534 380 C544 470 538 640 532 776 Q532 792 512 792 L288 792 Q268 792 268 776 Z";
    const strap = "M268 330 C238 382 236 470 248 566 L272 562 C262 470 266 392 290 340 Z";
    const pocket = "M300 540 C300 516 314 506 340 506 L460 506 C486 506 500 516 500 540 L504 712 Q504 728 488 728 L312 728 Q296 728 296 712 Z";
    const base = "M269 734 L531 734 L532 776 Q532 792 512 792 L288 792 Q268 792 268 776 Z";
    const side = (y) => part(`M262 ${y} L304 ${y + 2} L304 ${y + 22} L261 ${y + 20} Z`, dark(c, 0.45), "firm") + buckle(298, y - 5, 26, 32);
    return (
      floor(400, 792, 150) +
      `<g filter="url(#volume)">` +
      part(strap, dark(c, 0.4), "firm") +
      mirrorX(part(strap, dark(c, 0.4), "firm")) +
      part(body, c) +
      part(base, dark(c, 0.32), "firm") +
      stitch("M276 380 C290 312 340 276 400 274 C460 276 510 312 524 380", light(c, 0.3)) +
      zip("M286 410 C304 336 496 336 514 410") +
      band("M372 262 C372 230 428 230 428 262", dark(c, 0.45), 12) +
      cast(pocket, 0.32) +
      part(pocket, dark(c, 0.06)) +
      stitch(rr(306, 514, 188, 206, 22), light(c, 0.3), 2, 0.4) +
      zip("M312 544 C360 532 440 532 488 544") +
      side(600) +
      mirrorX(side(600)) +
      mark(400, 640, 1.2) +
      `</g>` +
      pull(500, 400, -18) +
      pull(486, 546, -8)
    );
  },

  "cascade-45": (c) => {
    const body = "M292 790 C286 650 284 470 296 360 C300 330 320 322 340 322 L460 322 C480 322 500 330 504 360 C516 470 514 650 508 790 Q508 804 490 804 L310 804 Q292 804 292 790 Z";
    const lid = "M284 332 C280 280 320 240 400 238 C480 240 520 280 516 332 C516 352 500 360 480 358 L320 358 C300 360 284 352 284 332 Z";
    const mesh = "M318 520 L482 520 L492 762 Q492 776 478 776 L322 776 Q308 776 308 762 Z";
    const wing = "M300 660 C252 660 222 676 212 704 C208 724 226 734 248 730 L304 716 Z";
    const strap = "M268 300 C240 360 238 470 250 560 L274 556 C264 470 268 380 292 316 Z";
    const lidStrap = (x) => part(`M${x - 12} 300 L${x + 12} 300 L${x + 13} 430 L${x - 11} 430 Z`, dark(c, 0.42), "firm") + buckle(x - 15, 404, 30, 34);
    return (
      floor(400, 804, 150) +
      `<g filter="url(#volume)">` +
      part(strap, dark(c, 0.4), "firm") +
      mirrorX(part(strap, dark(c, 0.4), "firm")) +
      part(wing, dark(c, 0.3), "fabric") +
      mirrorX(part(wing, dark(c, 0.3), "fabric")) +
      part(body, c) +
      part("M506 600 C534 604 544 650 538 726 L510 730 Z", dark(c, 0.2)) +
      seam("M296 470 C360 462 440 462 504 470", dark(c, 0.35)) +
      cast(mesh, 0.3) +
      part(mesh, dark(c, 0.3)) +
      `<path d="${mesh}" fill="url(#mesh)" opacity=".55"/>` +
      band("M310 524 L490 524", dark(c, 0.5), 10) +
      cast(lid, 0.4, 0, 9) +
      part(lid, dark(c, 0.05)) +
      zip("M306 322 C330 270 470 270 494 322") +
      lidStrap(350) +
      lidStrap(450) +
      mark(400, 470, 1.1) +
      `</g>` +
      pull(494, 318, -24)
    );
  },

  "trailhead-hip": (c) => {
    const body = "M226 600 C226 540 300 500 400 498 C500 500 574 540 574 600 C574 650 520 678 400 680 C280 678 226 650 226 600 Z";
    const pocket = "M262 612 C300 598 500 598 538 612 C532 652 480 670 400 670 C320 670 268 652 262 612 Z";
    const belt = "M232 598 C180 608 132 640 110 676 L128 690 C152 660 192 638 238 630 Z";
    return (
      floor(400, 688, 260, 0.9) +
      `<g filter="url(#volume)">` +
      part(belt, dark(c, 0.48), "firm") +
      mirrorX(part(belt, dark(c, 0.48), "firm")) +
      `<g transform="translate(680 684) rotate(32)">${buckle(-16, -18, 32, 36)}</g>` +
      `<g transform="translate(120 684) rotate(-32)">${buckle(-16, -18, 32, 36)}</g>` +
      part(body, c) +
      stitch("M240 596 C246 548 310 516 400 514 C490 516 554 548 560 596", light(c, 0.3)) +
      zip("M250 582 C300 532 500 532 550 582") +
      cast(pocket, 0.3) +
      part(pocket, dark(c, 0.07)) +
      zip("M274 620 C330 606 470 606 526 620") +
      mark(400, 648, 1) +
      `</g>` +
      pull(548, 578, -36) +
      pull(524, 618, -14)
    );
  },

  "drybag-20": (c) => {
    const body = "M302 440 C296 520 296 700 304 770 Q306 794 330 796 L470 796 Q494 794 496 770 C504 700 504 520 498 440 Z";
    const roll = "M290 378 C290 366 300 360 312 360 L488 360 C500 360 510 366 510 378 L510 432 C510 444 500 450 488 450 L312 450 C300 450 290 444 290 432 Z";
    const strap = "M296 404 C276 430 280 470 300 520";
    return (
      floor(400, 796, 112) +
      `<g filter="url(#volume)">` +
      part(body, c, "gloss") +
      `<path d="${body}" fill="url(#cyl)" opacity=".7"/>` +
      `<path d="M318 560 H482 V604 H318 Z" fill="#f2efe8" opacity=".9" filter="url(#ripstop)"/>` +
      mark(400, 582, 1.1, c, 1) +
      stitch("M308 772 C360 784 440 784 492 772", light(c, 0.35), 2, 0.5) +
      cast(roll, 0.35, 0, 8) +
      part(roll, dark(c, 0.05), "gloss") +
      `<path d="${roll}" fill="url(#cyl)" opacity=".6"/>` +
      seam("M292 390 C360 396 440 396 508 390", dark(c, 0.5), 3, 0.55) +
      seam("M292 410 C360 416 440 416 508 410", dark(c, 0.5), 3, 0.5) +
      seam("M292 430 C360 436 440 436 508 430", dark(c, 0.5), 3, 0.45) +
      band(strap, "#24272b", 14) +
      band("M504 404 C524 430 520 470 500 520", "#24272b", 14) +
      buckle(284, 508, 30, 36) +
      buckle(486, 508, 30, 36) +
      `</g>`
    );
  },

  "summit-duffel": (c) => {
    const body = "M178 560 C178 500 214 470 290 466 L510 466 C586 470 622 500 622 560 L622 726 C622 756 604 772 574 772 L226 772 C196 772 178 756 178 726 Z";
    const cap = "M178 560 C178 504 196 482 214 480 C232 500 236 560 236 640 C236 720 232 760 218 772 L210 772 C190 768 178 752 178 726 Z";
    const vband = (x) => cast(`M${x - 14} 470 h28 v302 h-28 z`, 0.3, 3, 4, "b4") + part(`M${x - 14} 468 h28 v304 h-28 z`, dark(c, 0.45), "firm") + stitch(`M${x - 8} 476 v290`, light(c, 0.15), 1.6, 0.5);
    const handle = band("M290 476 C290 380 510 380 510 476", dark(c, 0.48), 20);
    return (
      floor(400, 772, 230) +
      `<g filter="url(#volume)">` +
      `<path d="M290 476 C290 380 510 380 510 476" fill="none" stroke="#000" stroke-width="20" opacity=".22" transform="translate(6 10)" filter="url(#b7)"/>` +
      part(body, c) +
      part(cap, dark(c, 0.18)) +
      mirrorX(part(cap, dark(c, 0.18))) +
      stitch("M236 486 C320 474 480 474 564 486", light(c, 0.3)) +
      zip("M248 500 C330 488 470 488 552 500") +
      vband(290) +
      vband(510) +
      handle +
      cast(rr(360, 372, 80, 34, 12), 0.3, 2, 6, "b4") +
      part(rr(360, 372, 80, 34, 12), dark(c, 0.3), "fabric") +
      mark(400, 640, 1.4) +
      `</g>` +
      pull(552, 496, -12)
    );
  },

  "basalt-shell": (c) => {
    const hood = "M314 352 C298 262 338 200 400 198 C462 200 502 262 486 352 Z";
    const face = "M346 344 C340 282 364 240 400 238 C436 240 460 282 454 344 Z";
    const neck = cast(hood, 0.25, 0, 5) + part(hood, c, "ripstop") + part(face, "#2b2f35", "soft") + seam("M400 200 C398 240 400 238 400 238", dark(c, 0.35));
    const over =
      zip("M400 346 L400 778") +
      zip("M436 424 L492 474") +
      seam("M276 430 C340 408 460 408 524 430", dark(c, 0.35)) +
      `<ellipse cx="282" cy="768" rx="7" ry="10" fill="#1f2226"/><ellipse cx="518" cy="768" rx="7" ry="10" fill="#1f2226"/>` +
      mark(330, 470, 0.9, light(c, 0.55), 0.8);
    return garment(c, "ripstop", { neck, over }) + pull(400, 352, 0) + pull(492, 474, -40);
  },

  "fir-fleece": (c) => {
    const collar = "M342 336 C342 300 360 286 400 286 C440 286 458 300 458 336 C440 352 360 352 342 336 Z";
    const neck = cast(collar, 0.28, 0, 6) + part(collar, dark(c, 0.06), "fleece") + part("M356 318 C370 304 430 304 444 318 C430 326 370 326 356 318 Z", dark(c, 0.45), "soft");
    const patch = rr(300, 410, 66, 60, 10);
    const over =
      zip("M400 300 L400 480") +
      cast(patch, 0.3, 2, 4, "b4") +
      part(patch, dark(c, 0.35), "ripstop") +
      zip("M306 420 L360 420") +
      part("M266 744 C330 760 470 760 534 744 L536 772 C480 788 320 788 264 772 Z", dark(c, 0.3), "firm");
    return garment(c, "fleece", { neck, over, cuff: dark(c, 0.3), seams: false }) + pull(400, 476, 0);
  },

  "merino-crew": (c) => {
    const neck =
      part("M346 332 C354 312 446 312 454 332 C446 356 354 356 346 332 Z", dark(c, 0.35), "soft") +
      band("M344 330 C352 366 448 366 456 330", dark(c, 0.06), 12, "knit");
    const over =
      seam("M352 336 L282 436", light(c, 0.3), 2, 0.5) +
      seam("M448 336 L518 436", light(c, 0.3), 2, 0.5) +
      `<path d="${GARMENT.body}" fill="url(#wales)" opacity=".18"/>`;
    return garment(c, "knit", { neck, over, seams: false, slim: 0.94 });
  },

  "trail-shorts": (c) => {
    const body = "M270 444 C340 438 460 438 530 444 C542 540 556 640 568 722 C520 736 466 738 418 730 L400 596 L382 730 C334 738 280 736 232 722 C244 640 258 540 270 444 Z";
    const waist = "M270 404 C340 398 460 398 530 404 L532 448 C460 442 340 442 268 448 Z";
    return (
      `<g filter="url(#volume)">` +
      behind(body + waist, 0.22) +
      part(body, c) +
      part(waist, dark(c, 0.12), "firm") +
      stitch("M272 438 C340 432 460 432 528 438", dark(c, 0.3)) +
      stitch("M400 448 L400 560 C400 582 420 586 428 566", dark(c, 0.35)) +
      seam("M300 452 C306 500 312 520 262 548", dark(c, 0.35)) +
      seam("M500 452 C494 500 488 520 538 548", dark(c, 0.35)) +
      stitch("M236 708 C280 720 340 722 382 716", dark(c, 0.3)) +
      stitch("M418 716 C460 722 520 720 564 708", dark(c, 0.3)) +
      zip("M470 610 L534 604", dark(c, 0.55)) +
      band("M388 420 C380 450 376 470 372 494", "#efece4", 5, "hard") +
      band("M412 420 C420 450 424 470 428 494", "#efece4", 5, "hard") +
      `<rect x="366" y="490" width="12" height="18" rx="3" fill="#2a2d31"/><rect x="422" y="490" width="12" height="18" rx="3" fill="#2a2d31"/>` +
      mark(316, 680, 0.8, dark(c, 0.45), 0.7) +
      `</g>`
    );
  },

  "wool-beanie": (c) => {
    const dome = "M276 622 C268 470 320 362 400 358 C480 362 532 470 524 622 Z";
    const cuff = "M266 600 C330 588 470 588 534 600 L538 690 C470 706 330 706 262 690 Z";
    let ribs = "";
    for (let i = -7; i <= 7; i++) ribs += seam(`M${400 + i * 6} 372 C${400 + i * 15} 440 ${400 + i * 19} 540 ${400 + i * 18.4} 600`, dark(c, 0.35), 3, 0.35);
    let cuffRibs = "";
    for (let x = 274; x <= 528; x += 9) cuffRibs += seam(`M${x} ${598 - Math.abs(x - 400) * 0.0 + (x < 300 || x > 500 ? 3 : 0)} L${x - (x - 400) * 0.02} ${700 - Math.abs(x - 400) * 0.04 - 4}`, dark(c, 0.4), 3, 0.3);
    return (
      floor(400, 700, 150) +
      `<g filter="url(#volume)">` +
      part(dome, c, "knit") +
      ribs +
      cast(cuff, 0.35, 0, 8) +
      part(cuff, dark(c, 0.04), "knit") +
      cuffRibs +
      cast(rr(376, 628, 48, 34, 5), 0.35, 2, 3, "b2") +
      part(rr(376, 628, 48, 34, 5), "#7a5236", "suede") +
      stitch(rr(381, 633, 38, 24, 3), "#e8d9c2", 1.4, 0.7) +
      mark(400, 645, 0.6, "#e8d9c2", 0.8) +
      `</g>`
    );
  },

  "hiking-socks": () => {
    const sock = "M300 300 L400 300 L404 556 C406 600 430 620 470 624 L556 628 C598 630 616 660 612 692 C608 722 584 734 556 734 L420 732 C350 730 300 692 298 622 Z";
    const heel = "M298 600 C300 680 340 722 404 730 L420 690 C380 680 360 650 356 600 Z";
    const toe = "M556 628 C598 630 616 660 612 692 C608 722 584 734 556 734 L550 630 Z";
    const one = (c, accent, dx, dy, seed) =>
      `<g transform="translate(${dx} ${dy})"><g filter="url(#volume)">` +
      part(sock, c, "knit") +
      `<path d="${sock}" fill="url(#courses)" opacity=".2"/>` +
      part(rr(298, 300, 104, 54, 4), dark(c, 0.06), "knit") +
      Array.from({ length: 11 }, (_, i) => seam(`M${306 + i * 9} 304 v46`, dark(c, 0.35), 2.5, 0.35)).join("") +
      part(heel, accent, "knit") +
      part(toe, accent, "knit") +
      seam(`M330 ${560 + seed} L402 ${560 + seed}`, accent, 4, 0.8) +
      `</g></g>`;
    return floor(470, 736, 170) + `<g transform="translate(-60 -46)">${floor(450, 736, 150, 0.4)}</g>` + one("#8e9399", "#4b5563", -60, -46, 0) + one("#c8b48a", "#5f7a4a", 0, 0, 8);
  },

  "talus-runner": (c) => {
    const upper = "M188 648 C180 600 178 530 192 478 C196 466 210 462 222 468 C240 486 256 498 276 494 C290 470 296 448 310 440 L336 444 C360 470 420 520 480 556 C540 590 600 604 630 626 C646 638 648 654 640 664 Z";
    const mid = "M182 640 C176 668 178 692 188 702 L632 702 C644 692 648 676 642 660 C600 652 540 650 500 652 L300 648 C250 646 210 642 182 640 Z";
    const out = "M184 698 C180 718 190 732 208 734 L602 734 C628 732 644 716 642 698 Z";
    let lugs = "";
    for (let x = 200; x < 620; x += 30) lugs += `<path d="M${x} 732 h18 l-3 10 h-12 z" fill="#1d1f22"/>`;
    let laces = "";
    for (let i = 0; i < 6; i++) {
      const x = 346 + i * 30;
      const y = 456 + i * 21;
      laces += `<circle cx="${x - 8}" cy="${y + 12}" r="3.4" fill="#1d1f22"/>` + band(`M${x - 14} ${y + 16} L${x + 12} ${y - 10}`, "#c2410c", 6, "hard");
    }
    return (
      floor(412, 742, 240) +
      `<g filter="url(#volume)">` +
      part(out, "#2a2d31", "firm") +
      lugs +
      part(mid, "#ebe7de", "firm") +
      seam("M190 668 C300 674 500 676 638 676", "#b9b3a6", 2, 0.6) +
      part(upper, c, "ripstop") +
      `<path d="${upper}" fill="url(#mesh)" opacity=".28"/>` +
      part("M188 648 C182 600 184 560 196 530 L250 540 C262 580 262 620 256 652 Z", dark(c, 0.4), "firm") +
      part("M300 652 L378 502 L408 514 L338 654 Z", dark(c, 0.38), "firm") +
      part("M374 654 L438 534 L466 550 L410 655 Z", dark(c, 0.38), "firm") +
      part("M562 602 C602 608 636 626 644 654 L640 666 L560 664 C556 640 554 622 562 602 Z", "#34383e", "firm") +
      band("M198 474 C222 488 252 502 278 494", dark(c, 0.5), 10, "soft") +
      part("M300 446 C298 420 318 408 342 418 L352 452 Z", light(c, 0.15), "fabric") +
      band("M200 470 C184 448 194 430 212 440", "#c2410c", 6, "hard") +
      laces +
      mark(470, 610, 0.9, "#efece4", 0.9) +
      `</g>`
    );
  },

  "ridge-mid": () => {
    const leather = "#7a5a3e";
    const slate = "#4b5563";
    const upper = "M204 664 C198 600 198 480 214 360 C216 340 232 330 250 332 L330 340 C340 336 350 326 362 326 L384 330 C386 380 400 440 430 500 C470 560 560 590 610 612 C636 624 646 650 640 672 Z";
    const mid = "M198 656 L198 706 L640 712 C648 694 646 678 638 668 C600 662 560 662 520 664 Z";
    const out = "M196 702 C192 726 206 744 228 746 L600 746 C630 744 646 728 642 708 Z";
    let lugs = "";
    for (let x = 212; x < 620; x += 34) lugs += `<path d="M${x} 742 h22 l-4 14 h-14 z" fill="#18191b"/>`;
    let hooks = "";
    for (let i = 0; i < 6; i++) {
      const x = 376 + i * 13 + i * i * 1.8;
      const y = 352 + i * 30;
      hooks += `<circle cx="${x}" cy="${y}" r="6.5" fill="url(#steel)" stroke="#2a2c2f" stroke-width="1.5"/>`;
      if (i < 5) hooks += band(`M${x - 4} ${y + 4} L${x + 30} ${y + 24}`, "#9c4a24", 6, "hard");
    }
    return (
      floor(420, 754, 240) +
      `<g filter="url(#volume)">` +
      part(out, "#222427", "firm") +
      lugs +
      part(mid, "#3a3d42", "firm") +
      part(upper, leather, "suede") +
      part("M212 380 C214 362 230 352 250 354 L344 362 C352 390 362 420 372 446 C320 470 260 480 206 486 Z", slate, "ripstop") +
      stitch("M206 492 C262 486 322 474 376 452", "#e6d6bd", 1.6, 0.6) +
      part("M204 664 C200 620 202 580 210 550 L272 556 C282 600 284 640 278 668 Z", dark(leather, 0.25), "suede") +
      stitch("M268 562 C278 600 280 640 274 664", "#e6d6bd", 1.6, 0.55) +
      part("M556 596 C608 608 640 632 642 670 L556 670 C552 646 550 620 556 596 Z", "#2c2e31", "firm") +
      part("M214 360 C216 336 240 326 262 330 L342 338 L346 366 L220 380 Z", dark(slate, 0.35), "soft") +
      part("M362 326 C370 300 392 296 402 312 L394 342 Z", dark(leather, 0.2), "suede") +
      hooks +
      `</g>`
    );
  },

  "camp-slide": (c) => {
    const sole = "M0 -230 C70 -230 95 -160 92 -80 C90 0 80 80 78 150 C76 210 40 240 0 240 C-40 240 -76 210 -78 150 C-80 80 -90 0 -92 -80 C-95 -160 -70 -230 0 -230 Z";
    const strap = "M-104 -112 C-60 -156 60 -156 104 -112 L108 -6 C60 -30 -60 -30 -108 -6 Z";
    const one = (x, y, a) =>
      `<g transform="translate(${x} ${y}) rotate(${a}) scale(.92 .82)">` +
      `<path d="${sole}" fill="#000" opacity=".3" transform="translate(16 40)" filter="url(#b12)"/>` +
      part(sole, dark(c, 0.35), "firm", `transform="translate(0 18)"`) +
      part(sole, light(c, 0.12), "soft") +
      `<path d="M0 -200 C52 -200 70 -150 68 -80 C66 0 58 80 56 150 C54 196 30 214 0 214 C-30 214 -54 196 -56 150 C-58 80 -66 0 -68 -80 C-70 -150 -52 -200 0 -200 Z" fill="#000" opacity=".08" filter="url(#b7)"/>` +
      `<path d="${strap}" fill="#000" opacity=".35" transform="translate(8 18)" filter="url(#b7)"/>` +
      part(strap, c, "soft") +
      mark(0, -70, 1.1, dark(c, 0.3), 0.6) +
      `</g>`;
    return `<g filter="url(#volume)">${one(312, 548, -7)}${one(498, 520, 7)}</g>`;
  },

  "ember-2": (c) => {
    const fly = "M150 772 C170 640 262 470 400 430 C538 470 630 640 650 772 C560 786 240 786 150 772 Z";
    const door = "M300 776 C318 650 360 560 400 540 C440 560 482 650 500 776 Z";
    const inner = "M332 776 C346 682 376 612 400 598 C424 612 454 682 468 776 Z";
    return (
      floor(400, 778, 280) +
      seam("M232 600 L100 770", "#d9d4ca", 2, 0.8) +
      seam("M568 600 L700 770", "#d9d4ca", 2, 0.8) +
      `<rect x="96" y="762" width="6" height="16" fill="#2a2c2f"/><rect x="698" y="762" width="6" height="16" fill="#2a2c2f"/>` +
      `<g filter="url(#volume)">` +
      part(fly, c, "ripstop") +
      `<path d="${fly}" fill="url(#grid)" opacity=".25"/>` +
      band("M166 770 C214 590 320 456 400 434", light(c, 0.18), 10, "ripstop") +
      band("M634 770 C586 590 480 456 400 434", light(c, 0.18), 10, "ripstop") +
      seam("M248 778 C276 640 330 536 400 486 C470 536 524 640 552 778", dark(c, 0.3), 2.5, 0.5) +
      part(door, "#33373c", "soft") +
      part(inner, "#d6d3cc", "soft") +
      `<path d="${inner}" fill="url(#grid)" opacity=".5"/>` +
      `<path d="${inner}" fill="#000" opacity=".18"/>` +
      band("M494 772 C476 650 442 570 404 546", dark(c, 0.12), 18, "fabric") +
      cast("M372 452 C380 432 420 432 428 452 Z", 0.3, 0, 4, "b4") +
      part("M368 456 C378 430 422 430 432 456 Z", dark(c, 0.15), "ripstop") +
      `</g>`
    );
  },

  "loft-20": (c) => {
    const shell = "M400 200 C470 200 520 240 528 300 C540 360 545 420 540 480 C535 600 505 720 490 800 C480 836 450 850 400 850 C350 850 320 836 310 800 C295 720 265 600 260 480 C255 420 260 360 272 300 C280 240 330 200 400 200 Z";
    const cuts = [200, 330, 400, 470, 540, 610, 680, 750, 850];
    let baffles = "";
    for (let i = 0; i < cuts.length - 1; i++) {
      const a = cuts[i];
      const b = cuts[i + 1];
      const top = i === 0 ? a - 60 : a;
      const d = `M200 ${top} C300 ${top + 18} 500 ${top + 18} 600 ${top} L600 ${b} C500 ${b + 18} 300 ${b + 18} 200 ${b} Z`;
      baffles += `<g filter="url(#soft)"><g clip-path="url(#mummy)"><path d="${d}" fill="${i % 2 ? c : light(c, 0.03)}"/></g></g>`;
    }
    return (
      `<defs><clipPath id="mummy"><path d="${shell}"/></clipPath></defs>` +
      behind(shell, 0.32) +
      `<g filter="url(#volume)">` +
      baffles +
      cast("M400 236 C442 236 472 264 472 302 C472 338 442 356 400 356 C358 356 328 338 328 302 C328 264 358 236 400 236 Z", 0.35, 0, 6) +
      part("M400 236 C442 236 472 264 472 302 C472 338 442 356 400 356 C358 356 328 338 328 302 C328 264 358 236 400 236 Z", dark(c, 0.15), "soft") +
      part("M400 268 C434 268 456 284 456 304 C456 324 434 336 400 336 C366 336 344 324 344 304 C344 284 366 268 400 268 Z", "#46504f", "soft") +
      `<ellipse cx="404" cy="306" rx="42" ry="22" fill="#000" opacity=".3" filter="url(#b12)"/>` +
      zip("M306 360 C294 460 300 600 322 760", dark(c, 0.6)) +
      band("M452 330 C462 350 466 366 462 384", "#d9d6cf", 3, "hard") +
      `<rect x="455" y="382" width="14" height="20" rx="5" fill="#1f2226"/>` +
      mark(440, 560, 1.1, light(c, 0.5), 0.8) +
      `</g>` +
      pull(306, 362, 10)
    );
  },

  "pine-mug": (c) => {
    const body = "M270 480 L270 722 C270 752 530 752 530 722 L530 480 Z";
    const rnd = seeded(42);
    let speck = "";
    for (let i = 0; i < 140; i++) speck += `<circle cx="${(272 + rnd() * 256).toFixed(1)}" cy="${(486 + rnd() * 258).toFixed(1)}" r="${(0.8 + rnd() * 1.8).toFixed(1)}" fill="#fbf7ee" opacity="${(0.35 + rnd() * 0.5).toFixed(2)}"/>`;
    return (
      floor(400, 744, 160) +
      `<defs><clipPath id="mug"><path d="${body}"/></clipPath></defs>` +
      band("M528 540 C600 540 616 580 616 616 C616 654 596 690 528 690", "#000", 26, "b12", `opacity=".25" transform="translate(8 10)"`)+
      band("M528 540 C600 540 616 580 616 616 C616 654 596 690 528 690", c, 22, "hard") +
      `<path d="M528 540 C600 540 616 580 616 616 C616 654 596 690 528 690" fill="none" stroke="#fff" stroke-width="4" opacity=".35" transform="translate(-2 -6)" filter="url(#b2)"/>` +
      part(body, c, "gloss") +
      `<g clip-path="url(#mug)">${speck}</g>` +
      `<path d="${body}" fill="url(#cyl)"/>` +
      `<path d="M270 724 C270 752 530 752 530 724" fill="none" stroke="url(#steel)" stroke-width="6"/>` +
      `<ellipse cx="400" cy="480" rx="130" ry="30" fill="#efe9dc"/>` +
      `<ellipse cx="400" cy="486" rx="122" ry="24" fill="#000" opacity=".22" filter="url(#b7)"/>` +
      `<ellipse cx="400" cy="480" rx="130" ry="30" fill="none" stroke="url(#steel)" stroke-width="8"/>`
    );
  },

  "trail-stove": () => {
    const can = "M290 610 C290 578 340 560 400 560 C460 560 510 578 510 610 L510 750 C510 778 290 778 290 750 Z";
    const arm = (a) =>
      `<g transform="rotate(${a} 400 470)">` +
      band("M400 470 L300 432", "url(#steel)", 8, "hard") +
      band("M300 432 L292 418", "#7d838a", 7, "hard") +
      `</g>`;
    return (
      floor(400, 772, 130) +
      `<defs><clipPath id="can"><path d="${can}"/></clipPath></defs>` +
      part(can, "#3c4652", "coat") +
      `<g clip-path="url(#can)"><rect x="280" y="648" width="240" height="66" fill="#c2410c"/>${mark(400, 682, 1.3, "#f3eee6", 0.95)}</g>` +
      `<path d="${can}" fill="url(#cyl)"/>` +
      `<path d="M290 752 C290 780 510 780 510 752" fill="none" stroke="url(#steel)" stroke-width="7"/>` +
      `<path d="M330 572 C360 562 440 562 470 572" fill="none" stroke="#fff" stroke-width="3" opacity=".35" filter="url(#b2)"/>` +
      `<rect x="382" y="532" width="36" height="34" fill="url(#steel)"/>` +
      cast("M366 498 h68 v36 h-68 z", 0.35, 2, 6, "b4") +
      `<rect x="366" y="498" width="68" height="36" rx="4" fill="url(#brass)"/>` +
      band("M434 516 C470 520 488 534 492 552", "url(#steel)", 5, "hard") +
      `<circle cx="494" cy="556" r="9" fill="#2a2d31"/>` +
      `<path d="M352 472 L448 472 L430 502 L370 502 Z" fill="url(#steel)"/>` +
      arm(0) +
      arm(180) +
      `<g transform="translate(0 0)">${band("M404 470 L420 418", "url(#steel)", 8, "hard")}</g>` +
      `<rect x="338" y="452" width="124" height="24" rx="8" fill="url(#steel)"/>` +
      Array.from({ length: 9 }, (_, i) => `<circle cx="${352 + i * 12}" cy="464" r="2.6" fill="#33373c"/>`).join("")
    );
  },

  "headlamp-400": (c) => {
    const lamp = "M330 640 Q330 610 360 610 L440 610 Q470 610 470 640 L470 712 Q470 740 440 740 L360 740 Q330 740 330 712 Z";
    return (
      floor(400, 742, 220, 0.8) +
      `<ellipse cx="420" cy="640" rx="240" ry="96" fill="#000" opacity=".22" filter="url(#b26)"/>` +
      band("M168 600 C168 520 632 520 632 600", dark(c, 0.35), 34) +
      `<path d="M178 600 C178 532 622 532 622 600" fill="none" stroke="#d8d6d0" stroke-width="3" stroke-dasharray="10 12" opacity=".35"/>` +
      band("M168 600 C168 690 632 690 632 600", c, 34) +
      `<path d="M168 600 C168 690 632 690 632 600" fill="none" stroke="#e9e6df" stroke-width="3" stroke-dasharray="12 10" opacity=".55"/>` +
      cast(lamp, 0.4, 4, 10, "b7") +
      part(lamp, "#33373d", "hard") +
      `<rect x="378" y="598" width="44" height="14" rx="5" fill="#c2410c" filter="url(#hard)"/>` +
      `<circle cx="400" cy="676" r="44" fill="url(#steel)"/>` +
      `<circle cx="400" cy="676" r="36" fill="url(#glass)"/>` +
      `<circle cx="400" cy="676" r="9" fill="#fff8de" opacity=".85"/>` +
      `<path d="M372 656 A34 34 0 0 1 410 644" fill="none" stroke="#fff" stroke-width="4" opacity=".75" stroke-linecap="round"/>` +
      `<circle cx="452" cy="724" r="5" fill="#8f2a12"/>`
    );
  },

  "insulated-750": (c) => {
    const body = "M320 420 C320 372 356 350 362 322 L438 322 C444 350 480 372 480 420 L480 770 C480 792 320 792 320 770 Z";
    const cap = "M356 302 L356 232 Q356 216 372 216 L428 216 Q444 216 444 232 L444 302 Z";
    return (
      floor(400, 784, 110) +
      part(body, c, "coat") +
      `<path d="${body}" fill="url(#cyl)"/>` +
      mark(400, 560, 1.4, "#f4f1ea", 0.9) +
      `<rect x="360" y="298" width="80" height="26" fill="url(#steel)"/>` +
      band("M378 220 C378 176 422 176 422 220", "#24272b", 14, "hard") +
      part(cap, "#2c3036", "hard") +
      `<path d="${cap}" fill="url(#cyl)"/>` +
      Array.from({ length: 9 }, (_, i) => seam(`M${364 + i * 9} 262 v36`, "#000", 2, 0.35)).join("")
    );
  },
};

/** The colour a product with no colour of its own is drawn in. */
const OWN_COLOUR = {
  "hiking-socks": "#8e9399",
  "talus-runner": "#5d8597",
  "ridge-mid": "#7a5a3e",
  "ember-2": "#c2410c",
  "loft-20": "#2f5d50",
  "trail-stove": "#3c4652",
  "headlamp-400": "#4b5563",
};

// ── scenes ──────────────────────────────────────────────────────────────────

/** A studio's seamless paper: lit from above and to the left, a touch of the product's colour in it. */
function studio(w, h, tint) {
  const paper = mix("#e6e3dd", tint, 0.07);
  return (
    `<rect width="${w}" height="${h}" fill="${dark(paper, 0.08)}"/>` +
    `<radialGradient id="spot" cx=".44" cy=".38" r=".75"><stop offset="0" stop-color="${light(paper, 0.35)}"/><stop offset=".55" stop-color="${paper}"/><stop offset="1" stop-color="${dark(paper, 0.12)}"/></radialGradient>` +
    `<rect width="${w}" height="${h}" fill="url(#spot)"/>` +
    `<linearGradient id="sweep" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".05"/><stop offset=".62" stop-color="#000" stop-opacity="0"/><stop offset=".8" stop-color="#fff" stop-opacity=".06"/><stop offset="1" stop-color="#000" stop-opacity=".04"/></linearGradient>` +
    `<rect width="${w}" height="${h}" fill="url(#sweep)"/>`
  );
}

const PATTERNS = `
  <pattern id="mesh" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0 H10 M0 0 V10" stroke="#000" stroke-width="2"/></pattern>
  <pattern id="grid" width="9" height="9" patternUnits="userSpaceOnUse"><path d="M0 0 H9 M0 0 V9" stroke="#000" stroke-width=".8" opacity=".5"/></pattern>
  <pattern id="wales" width="5" height="6" patternUnits="userSpaceOnUse"><path d="M2.5 0 V6" stroke="#000" stroke-width="1.4"/></pattern>
  <pattern id="courses" width="8" height="5" patternUnits="userSpaceOnUse"><path d="M0 2.5 H8" stroke="#000" stroke-width="1.2"/></pattern>
`;

const grain = (w, h, op = 0.045) => `<rect width="${w}" height="${h}" filter="url(#grain)" opacity="${op}"/>`;
const svg = (w, h, inner) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${DEFS}${PATTERNS}</defs>${inner}</svg>`;

function productShot(slug, colour) {
  return svg(800, 1000, studio(800, 1000, colour) + `<g transform="translate(400 530) scale(1.1) translate(-400 -524)">${DRAW[slug](colour)}</g>` + grain(800, 1000));
}

/** Where each product meets the floor in its own frame, so a tile can stand several on one floor. */
const GROUND = {
  "ridgeline-28": 792, "cascade-45": 804, "trailhead-hip": 690, "drybag-20": 796, "summit-duffel": 772,
  "basalt-shell": 784, "fir-fleece": 784, "merino-crew": 784, "trail-shorts": 736, "wool-beanie": 700, "hiking-socks": 736,
  "talus-runner": 742, "ridge-mid": 754, "camp-slide": 760,
  "ember-2": 778, "loft-20": 850, "pine-mug": 744, "trail-stove": 772, "headlamp-400": 742, "insulated-750": 784,
};

/** A category's tile, 4:3: a few of its products standing together on the paper, the back ones first. */
const CATEGORY = {
  packs: { tint: "#5f7a4a", floor: 770, items: [["cascade-45", "#5f7a4a", 360, 0.8], ["ridgeline-28", "#c2410c", 820, 0.74], ["drybag-20", "#7fa7b8", 598, 0.62, 30]] },
  clothing: { tint: "#c8b48a", floor: 780, items: [["basalt-shell", "#c2410c", 360, 0.86], ["wool-beanie", "#5f7a4a", 730, 0.7], ["hiking-socks", null, 960, 0.6, 6]] },
  footwear: { tint: "#7a5a3e", floor: 740, items: [["ridge-mid", null, 340, 0.88], ["talus-runner", null, 850, 0.84, 30]] },
  camp: { tint: "#c2410c", floor: 740, items: [["ember-2", "#c2410c", 380, 0.86], ["insulated-750", "#7fa7b8", 800, 0.6], ["pine-mug", "#5f7a4a", 950, 0.52, 24], ["headlamp-400", "#4b5563", 660, 0.5, 60]] },
};

function categoryShot(slug) {
  const cat = CATEGORY[slug];
  const items = cat.items
    .map(([p, colour, x, s, dy = 0]) => `<g transform="translate(${x - 400 * s} ${cat.floor + dy - GROUND[p] * s}) scale(${s})">${DRAW[p](colour ?? OWN_COLOUR[p])}</g>`)
    .join("");
  return svg(1200, 900, studio(1200, 900, cat.tint) + items + grain(1200, 900));
}

/** A ridge line across the frame by midpoint displacement, seeded. */
function ridge(rnd, w, y, rough, steps = 7) {
  let pts = [y + (rnd() - 0.5) * rough, y + (rnd() - 0.5) * rough];
  let amp = rough;
  for (let s = 0; s < steps; s++) {
    const next = [];
    for (let i = 0; i < pts.length - 1; i++) next.push(pts[i], (pts[i] + pts[i + 1]) / 2 + (rnd() - 0.5) * amp);
    next.push(pts[pts.length - 1]);
    pts = next;
    amp *= 0.55;
  }
  return pts.map((v, i) => [(i / (pts.length - 1)) * w, v]);
}
const ridgePath = (pts, w, h) => `M0 ${h} ` + pts.map(([x, y]) => `L${x.toFixed(1)} ${y.toFixed(1)}`).join(" ") + ` L${w} ${h} Z`;

/** A pine, as dark as the ground it stands on. */
function pine(x, y, hgt, col) {
  const w = hgt * 0.34;
  let d = `M${x - 1.5} ${y} h3 v${-hgt * 0.12} h-3 z`;
  for (let k = 0; k < 4; k++) {
    const top = y - hgt * (0.3 + k * 0.23);
    const base = y - hgt * (0.08 + k * 0.2);
    const ww = w * (1 - k * 0.22);
    d += ` M${x} ${top - hgt * 0.12} L${x + ww / 2} ${base} L${x - ww / 2} ${base} Z`;
  }
  return `<path d="${d}" fill="${col}"/>`;
}

function landscape(w, h, { seed, sky, sun, layers, lake = null, trees, tent = null }) {
  const rnd = seeded(seed);
  let out = `<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">${sky.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join("")}</linearGradient><rect width="${w}" height="${h}" fill="url(#sky)"/>`;
  out += `<radialGradient id="sun" cx="${sun[0] / w}" cy="${sun[1] / h}" r=".5" gradientUnits="objectBoundingBox"><stop offset="0" stop-color="#fff6e0" stop-opacity=".95"/><stop offset=".08" stop-color="#ffe9c2" stop-opacity=".7"/><stop offset=".4" stop-color="#ffd9a8" stop-opacity=".18"/><stop offset="1" stop-color="#ffd9a8" stop-opacity="0"/></radialGradient><rect width="${w}" height="${h}" fill="url(#sun)"/>`;
  const drawn = [];
  layers.forEach(([y, rough, col, mist], i) => {
    const pts = ridge(rnd, w, y, rough);
    drawn.push(pts);
    out += `<path d="${ridgePath(pts, w, h)}" fill="${col}"/>`;
    if (mist) out += `<rect x="-50" y="${y + rough * 0.1}" width="${w + 100}" height="${h * 0.08}" fill="#fff" opacity="${mist}" filter="url(#b40)"/>`;
    if (i === layers.length - 1 && trees) {
      for (let k = 0; k < trees.count; k++) {
        const idx = Math.floor(rnd() * pts.length);
        const [x, yy] = pts[idx];
        if (trees.avoid && Math.abs(x - trees.avoid[0]) < trees.avoid[1]) continue;
        out += pine(x, yy + 6, trees.min + rnd() * (trees.max - trees.min), col);
      }
    }
  });
  if (lake) {
    const [ly, lcol] = lake;
    out += `<clipPath id="lake"><rect x="0" y="${ly}" width="${w}" height="${h - ly}"/></clipPath>`;
    out += `<g clip-path="url(#lake)"><g transform="translate(0 ${2 * ly}) scale(1 -1)" filter="url(#b4)"><rect width="${w}" height="${h}" fill="url(#sky)"/><rect width="${w}" height="${h}" fill="url(#sun)"/>${layers
      .map(([, , col], i) => `<path d="${ridgePath(drawn[i], w, h)}" fill="${col}"/>`)
      .join("")}</g></g>`;
    out += `<linearGradient id="deep" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${lcol}" stop-opacity=".25"/><stop offset="1" stop-color="${lcol}" stop-opacity=".85"/></linearGradient>`;
    out += `<rect x="0" y="${ly}" width="${w}" height="${h - ly}" fill="url(#deep)"/>`;
    for (let k = 0; k < 22; k++) out += `<rect x="${(rnd() * w).toFixed(0)}" y="${(ly + 10 + rnd() * (h - ly - 20)).toFixed(0)}" width="${(30 + rnd() * 90).toFixed(0)}" height="1.5" fill="#fff" opacity=".16"/>`;
  }
  if (tent) {
    const [tx, ty, s] = tent;
    out += `<g transform="translate(${tx} ${ty}) scale(${s})">` +
      `<ellipse cx="0" cy="0" rx="200" ry="40" fill="#ffb560" opacity=".35" filter="url(#b26)"/>` +
      `<path d="M-120 0 C-104 -70 -50 -130 0 -140 C50 -130 104 -70 120 0 Z" fill="#e0782f"/>` +
      `<path d="M-120 0 C-104 -70 -50 -130 0 -140 C50 -130 104 -70 120 0 Z" fill="#ffcf8a" opacity=".45" filter="url(#b7)"/>` +
      `<path d="M-40 0 C-30 -50 -10 -80 0 -84 C10 -80 30 -50 40 0 Z" fill="#fff0c8"/>` +
      `<path d="M-40 0 C-30 -50 -10 -80 0 -84 C10 -80 30 -50 40 0 Z" fill="#ffd27a" opacity=".6" filter="url(#b4)"/></g>`;
  }
  return out;
}

function heroShot() {
  const w = 1600;
  const h = 900;
  const inner = landscape(w, h, {
    seed: 1984,
    sky: [[0, "#8fa6b6"], [0.45, "#d9d3c6"], [0.62, "#f1dcbc"], [1, "#e9cfa8"]],
    sun: [1110, 430],
    layers: [
      [420, 190, "#a9b4bb", 0.35],
      [500, 170, "#8a9aa2", 0.3],
      [580, 140, "#6c7f86", 0.25],
      [660, 110, "#4b6066", 0.2],
      [790, 60, "#26363a", 0],
    ],
    trees: { count: 160, min: 26, max: 70, avoid: null },
  });
  return svg(w, h, inner + grain(w, h, 0.05));
}

function storyShot() {
  const w = 800;
  const h = 1000;
  const inner = landscape(w, h, {
    seed: 2026,
    sky: [[0, "#34445e"], [0.3, "#7c7a92"], [0.5, "#d39f7e"], [0.62, "#efbd84"]],
    sun: [520, 560],
    layers: [
      [450, 170, "#7d7488", 0.25],
      [530, 120, "#585a6e", 0.2],
      [610, 60, "#2c3638", 0],
    ],
    lake: [636, "#2f3648"],
    trees: { count: 70, min: 30, max: 90, avoid: [250, 60] },
    tent: [250, 640, 0.42],
  });
  return svg(w, h, inner + grain(w, h, 0.05));
}

// ── what to draw ────────────────────────────────────────────────────────────

const jobs = [];
for (const p of DATA.PRODUCTS) {
  if (DRAW[p.id] === undefined) throw new Error(`no drawing for the demo product ${p.id}`);
  const colourOption = p.options.find((o) => o.key === "colour");
  const colour = colourOption?.values[0]?.hex ?? OWN_COLOUR[p.id];
  if (colour === undefined) throw new Error(`no colour for ${p.id}`);
  jobs.push({ name: p.id, w: 800, h: 1000, svg: () => productShot(p.id, colour) });
}
for (const c of DATA.CATEGORIES) {
  if (CATEGORY[c.id] === undefined) throw new Error(`no tile for the demo category ${c.id}`);
  jobs.push({ name: `category-${c.id}`, w: 1200, h: 900, svg: () => categoryShot(c.id) });
}
jobs.push({ name: "hero", w: 1600, h: 900, svg: heroShot });
jobs.push({ name: "story", w: 800, h: 1000, svg: storyShot });

const only = process.argv.slice(2);
const chosen = only.length === 0 ? jobs : jobs.filter((j) => only.includes(j.name));
if (chosen.length === 0) throw new Error(`nothing called ${only.join(", ")}`);

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  let total = 0;
  for (const job of chosen) {
    await page.setViewportSize({ width: job.w, height: job.h });
    await page.setContent(`<!doctype html><html><body style="margin:0;background:#fff">${job.svg()}</body></html>`);
    const jpg = await page.screenshot({ type: "jpeg", quality: QUALITY, clip: { x: 0, y: 0, width: job.w, height: job.h } });
    const file = join(OUT, `${job.name}.jpg`);
    writeFileSync(file, jpg);
    const size = statSync(file).size;
    total += size;
    console.info(`[demo-photos] ${job.name}.jpg ${job.w}×${job.h} ${(size / 1024).toFixed(1)} KB`);
  }
  console.info(`[demo-photos] ${chosen.length} pictures, ${(total / 1024).toFixed(0)} KB`);
} finally {
  await browser.close();
}
