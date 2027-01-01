/** The locked line on pieces made with the buyer's words is the kit's own in each language: until 0.2.48 the Danish mails carried the Czech one, and the Czech mails the Danish. */
import { NO_WITHDRAWAL } from "@adminiumjs/legal-kit";
import { describe, expect, it } from "vitest";

import { LETTERING_EMAIL_WORDS } from "./emails-lettering.ts";
import { LOCALES } from "./labels.ts";

describe("the line that made-to-order pieces can't be withdrawn from", () => {
  it.each([...LOCALES])("is in the reader's own language: %s", (tag) => {
    expect(LETTERING_EMAIL_WORDS[tag].noWithdrawal).toBe(NO_WITHDRAWAL[tag].madeToDesign);
  });
});
