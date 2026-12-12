/**
 * `manifest.json` is written from `src/manifest/` and the words in
 * `translations/manifest/` (`npm run manifest`, which every build runs first),
 * and this is what keeps the three from drifting: an edit to a module or a word
 * that was not written out, or a hand edit to the file, fails here with the fix
 * named. The labels still in English alone are the list
 * `untranslated-labels.json` keeps, so a new label cannot slip in untranslated.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { buildManifest, manifestText } from "./build.ts";
import { untranslated } from "./labels.ts";

const HERE = import.meta.dirname;

describe("manifest.json is what src/manifest/ and translations/ write", () => {
  it("is byte for byte their output — run `npm run manifest` after changing either", () => {
    expect(readFileSync(join(HERE, "..", "..", "manifest.json"), "utf8") === manifestText()).toBe(true);
  });

  it("leaves in English alone only the labels `untranslated-labels.json` lists", () => {
    buildManifest();
    expect(untranslated()).toEqual(JSON.parse(readFileSync(join(HERE, "untranslated-labels.json"), "utf8")));
  });
});
