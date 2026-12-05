/**
 * The demo's Northline, its doors, the card's words and the card's protocol
 * are in the demo build and in no other: a hosted surface (either side) and a
 * connected build carry none of them. The control is the demo build, which
 * must carry every marker — a marker it lacked would prove nothing absent.
 * The same for the demo's made-up photos (`src/demo/photos/`, dropped from
 * other builds by `demo-assets.ts`): every one in the demo build, none
 * elsewhere.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

const REPO = resolve(__dirname, "..", "..");

/** Literals only the demo's modules hold: a gift card's whole code in its world, a card label, its pay step's address, the protocol's prefix. */
const MARKERS = ["K2PX9QWAM4TD", "Back to Tuesday morning", "demo-pay:", "adminium:demo:"];

/** The made-up photos as the generator names them: one a product, one a category, the hero and the story. */
const PHOTOS = readdirSync(join(REPO, "src", "demo", "photos")).filter((f) => f.endsWith(".jpg"));

function build(env: Record<string, string>, base: string): { text: string; pictures: string[]; missing: string[] } {
  const out = mkdtempSync(join(tmpdir(), "demo-absent-"));
  execFileSync("npx", ["vite", "build", "--outDir", out, "--emptyOutDir", "--logLevel", "error", `--base=${base}`], {
    cwd: REPO,
    env: { ...process.env, NODE_ENV: "production", VITE_ADMINIUM_SURFACE_SIDE: "", VITE_ADMINIUM_API_BASE_URL: "", VITE_ADMINIUM_PUBLISHABLE_KEY: "", ...env },
    stdio: "pipe",
  });
  const assets = join(out, "assets");
  const files = readdirSync(assets);
  const text = files
    .filter((f) => f.endsWith(".js"))
    .map((f) => readFileSync(join(assets, f), "utf8"))
    .join("\n");
  const pictures = files.filter((f) => /\.jpe?g$/i.test(f));
  // Every file a chunk names is there: dropping the demo's pictures dropped nothing a page loads.
  const missing = [...new Set([...text.matchAll(/assets\/([\w.-]+\.(?:css|js|jpe?g))/g)].map((m) => m[1]!))].filter((f) => !files.includes(f));
  rmSync(out, { recursive: true, force: true });
  return { text, pictures, missing };
}

const present = (bundle: { text: string }) => MARKERS.filter((m) => bundle.text.includes(m));

let bundles: Record<string, { text: string; pictures: string[]; missing: string[] }> = {};

beforeAll(() => {
  bundles = {
    demo: build({}, "/demo/ecommerce-storefront/app/"),
    staff: build({ VITE_ADMINIUM_SURFACE_SIDE: "staff" }, "/apps/ecommerce-shop/staff/"),
    customer: build({ VITE_ADMINIUM_SURFACE_SIDE: "customer" }, "/apps/ecommerce-shop/customer/"),
    connected: build({ VITE_ADMINIUM_API_BASE_URL: "https://admin.example.com", VITE_ADMINIUM_PUBLISHABLE_KEY: "adm_pub_example" }, "/"),
  };
}, 300_000);

afterAll(() => {
  bundles = {};
});

describe("the demo is in the demo build only", () => {
  it("the demo build carries every marker", () => {
    expect(present(bundles["demo"]!)).toEqual(MARKERS);
  });

  it("no hosted or connected build carries any", () => {
    expect({ staff: present(bundles["staff"]!), customer: present(bundles["customer"]!), connected: present(bundles["connected"]!) }).toEqual({ staff: [], customer: [], connected: [] });
  });

  it("the demo build carries every made-up photo, each named by its chunk", () => {
    expect(PHOTOS.length).toBeGreaterThanOrEqual(26);
    const demo = bundles["demo"]!;
    expect(demo.pictures).toHaveLength(PHOTOS.length);
    for (const name of PHOTOS) expect(demo.pictures.some((f) => f.startsWith(name.replace(/\.jpg$/, "-"))), name).toBe(true);
    for (const f of demo.pictures) expect(demo.text.includes(f), f).toBe(true);
  });

  it("every build has each file its chunks name", () => {
    expect(Object.fromEntries(Object.entries(bundles).map(([k, b]) => [k, b.missing]))).toEqual({ demo: [], staff: [], customer: [], connected: [] });
  });

  it("no hosted or connected build carries any photo", () => {
    expect({ staff: bundles["staff"]!.pictures, customer: bundles["customer"]!.pictures, connected: bundles["connected"]!.pictures }).toEqual({ staff: [], customer: [], connected: [] });
  });
});
