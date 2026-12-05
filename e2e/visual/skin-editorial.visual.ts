/**
 * EDITORIAL, IN A REAL BROWSER: the reduced table (`skin-table.ts`), each
 * shot swept by axe with colour contrast and target size on.
 *
 *   npm run build:demo && npx playwright test -c e2e/visual/playwright.config.ts -g "skin-editorial"
 */
import { skinTable } from "./skin-table.ts";

skinTable("editorial");
