/**
 * The staff config this page's install is served (`surface-config.json`), read with the kit. `null` is a complete
 * answer: outside a hosted staff build, from an older Adminium, or where none answers; the desk then says so plainly.
 */
import { loadStaffConfig as loadServed, type StaffConfig } from "@adminiumjs/app-kit/staff";

import { setServedWords } from "../../i18n/served.ts";
import { HOSTED, SURFACE_SIDE } from "../../surface.ts";

export { withInstall } from "@adminiumjs/app-kit/staff";
export type { StaffAccess, StaffAddOn, StaffConfig, StaffKit, StaffPayments, TableAction, ThemePreference } from "@adminiumjs/app-kit/staff";

/** What the document says beside the config: where the words people changed are read, and the server's languages. */
export function onStaffDocument(doc: Record<string, unknown>): void {
  setServedWords(doc, "staff");
}

/** The staff config, asked at this install's own mount (`pathname`), so a later install never reads the first one's. */
export function loadStaffConfig(): Promise<StaffConfig | null> {
  return loadServed({ hosted: HOSTED && SURFACE_SIDE === "staff", base: import.meta.env.BASE_URL, pathname: location.pathname, onDocument: onStaffDocument });
}
