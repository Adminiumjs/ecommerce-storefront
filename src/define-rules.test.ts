/**
 * Every build-time flag folds: each flag a shipped source reads is defined (by the kit's plugin, whose list is read
 * from its own build, and the shop's order-link key it names), read with dot access, and wrapped in no call that keeps
 * a branch alive. The suite is the kit's.
 */
import { fileURLToPath } from "node:url";

import { defineRulesTests } from "@adminiumjs/app-kit/testing";
import { describe, expect, it } from "vitest";

const root = fileURLToPath(new URL("..", import.meta.url));

/*
 * The kit's plugin defines the flags, so its build is named beside the config: read alone, `vite.config.ts` lists
 * only the shop's own flag, since it calls `adminiumApp()`.
 */
defineRulesTests({ vitest: { describe, expect, it }, root, config: ["vite.config.ts", "node_modules/@adminiumjs/app-kit/dist/vite/index.js"] });
