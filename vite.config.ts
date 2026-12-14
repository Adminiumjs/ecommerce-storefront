import { adminiumApp } from "@adminiumjs/app-kit/vite";
import { defineConfig, type UserConfig } from "vite";
import type { InlineConfig } from "vitest/node";
import react from "@vitejs/plugin-react";

import { demoAssetsPlugin } from "./demo-assets.ts";
import { CARD_MESSAGES, DEMO_CARD } from "./src/demo/card.ts";
import { MESSAGES } from "./src/i18n/messages/index.ts";
import { APP_KEY, APP_LABEL_KEY, SURFACE_NAV } from "./src/surface-nav.ts";

/*
 * The suite's settings sit beside the build's. Vitest carries its own Vite, so its `test` key is typed here rather
 * than through its augmentation of that copy (a `PluginOption` from one Vite is not assignable to the other's, and
 * `tsc -b`, the build's first half, would refuse the React plugin).
 */
/** The shop's own flag: the order link's key, which a hosted build reads from Adminium instead (`src/shop/served.ts`). */
const SHOP_FLAGS = ["VITE_ADMINIUM_LINK_KEY"] as const;

// https://vite.dev/config/
// `base` defaults to "/" (root deploy). The `build:demo` script overrides it
// with --base=/demo/ecommerce-storefront/app/, where the website frames the demo.
const config: UserConfig & { test: InlineConfig } = {
  plugins: [
    react(),
    /*
     * The kit's plugin: every build flag defined, the shop's order-link key among them (so `SURFACE_SIDE` and the rest
     * in `src/surface.ts` fold in every build, and a hosted build bakes no address and no key: Adminium names them at
     * run time); no dev proxy (the shop's own dev loop needs none); `surface.json` beside a surface build's index from
     * the same nav the app routes with; and `demo.json` beside the demo build only, for the website's demo card, with
     * its one line that no money moves.
     */
    adminiumApp({
      flags: SHOP_FLAGS,
      proxy: false,
      emit: {
        surface: { appKey: APP_KEY, appLabelKey: APP_LABEL_KEY, nav: SURFACE_NAV, messages: MESSAGES },
        demo: { ...DEMO_CARD, note: { labelKey: "note.demo" }, messages: CARD_MESSAGES },
      },
    }),
    // The demo's made-up photos ship in the demo build only (`demo-assets.ts`).
    demoAssetsPlugin(),
  ],
  /*
   * How long a suite may take, here rather than as a flag on the command
   * line, so `npm test` as the README gives it is the run CI makes. The
   * screens' render suites draw whole pages in jsdom and the demo's bundle
   * check builds four bundles, so vitest's 5 s default is not enough; a hung
   * test still fails the run instead of holding it. `src/sources.test.ts`
   * checks the line is still here.
   */
  test: {
    testTimeout: 60_000,
    hookTimeout: 60_000,
    /*
     * The skin kit is run through vite, not loaded as it is, so a test can hold its loader (`vi.mock`) and wear a
     * checked skin package through the kit's own start-up: jsdom adopts no stylesheet.
     */
    // Not its `testing` entry: it builds browser code for Playwright, which vite would try to resolve.
    server: { deps: { inline: [/@adminiumjs\/skin-kit\/dist\/(?!testing\.js)/] } },
  },
  build: {
    rollupOptions: {
      output: {
        /*
         * Two vendor chunks. React barely changes between releases and the icon
         * set is the biggest dependency, so splitting them keeps the app chunk
         * under Rollup's 500 kB warning and lets a browser reuse both across
         * deploys.
         */
        manualChunks(id) {
          if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return "react";
          if (id.includes("node_modules/lucide-react")) return "icons";
          return undefined;
        },
      },
    },
  },
};

export default defineConfig(config);
