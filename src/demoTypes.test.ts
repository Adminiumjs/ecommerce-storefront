/**
 * The demo contract (`demo-types.ts`, which the website hashes) is the kit's, byte for byte. The checks in it are the
 * kit's, and tested there.
 */
import { demoTypesMatch } from "@adminiumjs/app-kit/testing";
import { describe, expect, it } from "vitest";

describe("the demo contract", () => {
  it("is the kit's demo-types.app.ts, byte for byte", () => {
    expect(demoTypesMatch(new URL("./demo-types.ts", import.meta.url))).toBe(true);
  });
});
