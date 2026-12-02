/**
 * The desk's words for selling in person (a market stall, a club's event):
 * the person's own language and light/dark, the manager who works only on the
 * desk, gift cards made and printed in batches and sold one by one, and orders
 * taken at the counter and paid in cash. Their own area, so the other string
 * files stay as they were. English is the source; German is checked, the six
 * others are drafts until a native speaker has read them.
 */

import type { Translated } from "../untranslated.ts";

const en = {
  "desk.prefs": "Language and appearance",
  "desk.role.manager": "Manager",
};

type Words = Translated<typeof en>;

const de: Words = {
  "desk.prefs": "Sprache und Darstellung",
  "desk.role.manager": "Leitung",
};

const fr: Words = {
  "desk.prefs": "Langue et apparence",
  "desk.role.manager": "Gérant",
};

const da: Words = {
  "desk.prefs": "Sprog og udseende",
  "desk.role.manager": "Leder",
};

const cs: Words = {
  "desk.prefs": "Jazyk a vzhled",
  "desk.role.manager": "Vedoucí",
};

const ar: Words = {
  "desk.prefs": "اللغة والمظهر",
  "desk.role.manager": "المدير",
};

const zhCN: Words = {
  "desk.prefs": "语言和外观",
  "desk.role.manager": "经理",
};

const zhTW: Words = {
  "desk.prefs": "語言和外觀",
  "desk.role.manager": "經理",
};

export const counter = {
  "en-US": en,
  "de-DE": de,
  "fr-FR": fr,
  "da-DK": da,
  "cs-CZ": cs,
  "ar-EG": ar,
  "zh-CN": zhCN,
  "zh-TW": zhTW,
};
