import { describe, expect, it } from "vitest";

import { isMark } from "./logo.ts";

describe("a logo's shape", () => {
  it("is a mark up to one and a half times as wide as it is high, and carries the name past that", () => {
    expect(isMark(376, 384)).toBe(true);
    expect(isMark(150, 100)).toBe(true);
    expect(isMark(151, 100)).toBe(false);
    expect(isMark(600, 120)).toBe(false);
  });
});
