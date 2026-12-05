/**
 * POSTER, DRAWN IN A REAL BROWSER: the reduced table (`skin-table.ts`), with
 * the skin worn by the demo's address. Every shot is swept by axe with colour
 * contrast and target size on.
 */
import { skinTable } from "./skin-table.ts";

skinTable("poster", {
  allowed: [
    {
      rule: "region",
      target: /data-slot="announcement"/,
      states: ["announcement"],
      why: "the shop's own: the announcement's slot point sits outside every landmark, and Outfitter's announcement is refused the same on 59a25f7; the fix is the shop's (`AnnouncementSlot`), not a skin's",
    },
  ],
});
