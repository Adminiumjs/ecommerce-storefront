/**
 * The manifest validator is the one of this app's floor: `@adminiumjs/manifest` pinned exactly to
 * `compatibility.minAdminiumVersion`, and that version installed. The suite is the kit's.
 */
import { fileURLToPath } from "node:url";

import { manifestFloorTests } from "@adminiumjs/app-kit/testing";
import { describe, expect, it } from "vitest";

const root = fileURLToPath(new URL("..", import.meta.url));

manifestFloorTests({ vitest: { describe, expect, it }, root });
