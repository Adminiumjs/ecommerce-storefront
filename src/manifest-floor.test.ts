/**
 * The manifest validator is the one of this app's floor.
 *
 * `@adminiumjs/manifest` is the validator of the oldest engine this app
 * installs on, so its version and `compatibility.minAdminiumVersion` in
 * `manifest.json` move together, in the commit that raises the floor (with
 * the engine ref of `.github/workflows/contract.yml`). The pin is exact: a
 * range would let npm pick a newer validator than the floor's.
 *
 * SYNCED FILE — edit it in `workplan/tools/manifest-gate/` and re-run the
 * rollout. A per-repo edit drifts and nothing will notice.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const json = (...parts: string[]): Record<string, unknown> =>
  JSON.parse(readFileSync(join(ROOT, ...parts), "utf8")) as Record<string, unknown>;

describe("the manifest validator is the one of this app's floor", () => {
  const compatibility = json("manifest.json")["compatibility"] as { minAdminiumVersion?: unknown } | undefined;
  const floor = compatibility?.minAdminiumVersion;
  const devDependencies = (json("package.json")["devDependencies"] ?? {}) as Record<string, string>;
  const pin = devDependencies["@adminiumjs/manifest"];

  it("names a floor", () => {
    expect(floor, "manifest.json has no compatibility.minAdminiumVersion").toBeTypeOf("string");
  });

  it("pins @adminiumjs/manifest exactly, with no range", () => {
    expect(pin, "package.json has no @adminiumjs/manifest devDependency").toBeTypeOf("string");
    expect(pin).toMatch(/^\d+\.\d+\.\d+(-[0-9A-Za-z.]+)?$/);
  });

  it("pins the floor's version", () => {
    expect(pin).toBe(floor);
  });

  it("has that version installed", () => {
    const installed = json("node_modules", "@adminiumjs", "manifest", "package.json")["version"];
    expect(installed, "node_modules is stale: run npm install").toBe(floor);
  });
});
