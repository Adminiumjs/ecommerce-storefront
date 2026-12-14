/**
 * The manifest the contract installs, and the Adminium it needs.
 *
 * The contract installs the manifest that ships, so it runs on its floor
 * (`MIN_ADMINIUM`) or a later Adminium; when the contract is asked for, an
 * older checkout is refused here by name rather than by an install that
 * fails half way.
 *
 * Tests only; nothing that ships imports it.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { engineRelease } from "@adminiumjs/app-kit/testing";

import { MIN_ADMINIUM } from "../manifest/build.ts";

const REPO = fileURLToPath(new URL("../..", import.meta.url));

/**
 * The Adminium under test (`ADMINIUM_REPO`), as its server's own package says it, or as the release a checkout built
 * before its version was moved becomes (`CONTRACT_ENGINE_RELEASE`; never set in CI, which runs a released Adminium).
 * When the contract is asked for, an older one than the app's floor is refused here by name.
 */
const ENGINE = engineRelease({
  adminiumRepo: process.env["ADMINIUM_REPO"],
  becomes: process.env["CONTRACT_ENGINE_RELEASE"],
  floor: MIN_ADMINIUM,
  asked: process.env["CONTRACT"] === "1" || process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1",
});

/** Whether the Adminium under test is release `release` or later. */
export const engineAtLeast = (release: string): boolean => ENGINE.atLeast(release);

/** The manifest that ships. */
export const MANIFEST_TEXT: string = readFileSync(join(REPO, "manifest.json"), "utf8");
