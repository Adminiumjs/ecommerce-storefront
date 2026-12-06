/** Test helpers for the built-in skins. */
import { TABLES } from "../../manifest/tables.ts";

/** The settings row's `skin` choice labels, as the manifest writes them (English). */
export function SKIN_TABLE_LABELS(): Record<string, string> {
  const settings = TABLES.find((t) => t.ref === "settings")!;
  const column = settings.columns.find((c) => c.ref === "skin") as { rules?: { enumLabels?: { labels?: Record<string, { "en-US"?: string } | string> } } };
  const labels = column.rules?.enumLabels?.labels ?? {};
  return Object.fromEntries(Object.entries(labels).map(([k, v]) => [k, typeof v === "string" ? v : (v["en-US"] ?? "")]));
}
