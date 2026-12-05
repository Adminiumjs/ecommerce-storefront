/**
 * SOFT, IN A REAL BROWSER: the reduced table (`skin-table.ts`), worn by its
 * address (`?skin=soft`) with the demo's photos.
 */
import { skinTable } from "./skin-table.ts";

skinTable("soft", {
  allowed: [
    {
      // The owner's band sits outside every landmark, as Outfitter's does: the announcement slot is given no words to
      // name a region by. The shop's to settle (a label word, or the band inside the header's landmark).
      rule: "region",
      target: /data-slot="announcement"|sf-announce/,
      states: ["announcement"],
      why: "the announcement band is outside every landmark, in every skin",
    },
  ],
});
