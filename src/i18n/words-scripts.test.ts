/**
 * THE SCRIPTS THAT MOVE AN APP'S WORDS INTO ITS `translations/` FOLDER.
 *
 * `scripts/words/` reads each way an app has kept its words (area modules,
 * one module per language, the English sentence as the key, manifest labels
 * keyed by English) and writes the folder. What they must never
 * do is decide a word: two sources disagreeing stops them, a `|` word shows
 * the same form for every number it showed before, and a second run changes
 * nothing, before and after the old modules are gone. Each is held here on a
 * small app written for the test, so the scripts are trusted before they touch
 * a real one.
 */
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, describe, expect, it } from "vitest";

// @ts-expect-error — build scripts, plain JavaScript with no types of their own.
import { drift, plan, write } from "../../scripts/words/convert.mjs";
// @ts-expect-error — as above.
import { inLanguageForms, pipeForms } from "../../scripts/words/pipe.mjs";
// @ts-expect-error — as above.
import { keyStarts, partsOf, sideOf } from "../../scripts/words/parts.mjs";
// @ts-expect-error — as above.
import { read as readStatus, statusFiles } from "../../scripts/words/status.mjs";
// @ts-expect-error — as above.
import { read as readAreas } from "../../scripts/words/area-modules.mjs";
// @ts-expect-error — as above.
import { read as readLabels } from "../../scripts/words/manifest-labels.mjs";
// @ts-expect-error — as above.
import { read as readPerLanguage } from "../../scripts/words/per-language.mjs";
// @ts-expect-error — as above.
import { hashOf, keyOf, partOf, slugOf } from "../../scripts/words/sentences.mjs";

const scratch = mkdtempSync(join(tmpdir(), "words-scripts-"));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

function app(name: string, files: Record<string, string>): string {
  const dir = join(scratch, name);
  for (const [path, text] of Object.entries(files)) {
    const file = join(dir, path);
    mkdirSync(join(file, ".."), { recursive: true });
    writeFileSync(file, text);
  }
  return dir;
}

const SIDES = { customer: ["src/diner/"], staff: ["src/kitchen/"] };

const CONFIG = {
  plural: "pipe",
  pluralOrder: { "en-US": ["one", "other"], "fr-FR": ["one", "other"], "cs-CZ": ["one", "few", "other"] },
  screens: { layout: "areas", dir: "src/i18n/strings", areas: ["shell", "shop"] },
  manifest: { layout: "english-keyed", modules: [{ file: "src/manifest/words.ts", name: "WORDS" }] },
  scan: { root: "src", skip: ["src/i18n", "src/manifest"] },
  sides: SIDES,
  status: { from: "src/i18n/review-status.json", what: { screens: "translations/ — the screens" } },
  locked: [],
  sensitive: [],
  accessibleNames: [],
};

const SHOP = {
  "src/i18n/strings/shell.ts": `export const shell = {
  "en-US": { "shell.title": "Shop", "shell.home": "Home" },
  "fr-FR": { "shell.title": "Boutique", "shell.home": "Accueil" },
  "cs-CZ": { "shell.home": "Domů", "shell.title": "Obchod" },
};\n`,
  "src/i18n/strings/shop.ts": `const EN = { "cart.items": "{count} item|{count} items", "cart.left": "{count} left|{count} left", "board.col.new": "New", "board.col.done": "Done", "unused.word": "Nobody" };
export const shop = {
  "en-US": EN,
  "fr-FR": { "cart.items": "{count} article|{count} articles", "cart.left": "Plus que {count}", "board.col.new": "Nouveau", "board.col.done": "Fait", "unused.word": "Personne" },
  "cs-CZ": { "cart.items": "{count} položka|{count} položky|{count} položek", "cart.left": "Zbývá {count}", "board.col.new": "Nové", "board.col.done": "Hotovo" },
};\n`,
  "src/manifest/words.ts": `export const WORDS = { "Orders": { "fr-FR": "Commandes", "cs-CZ": "Objednávky" } };\n`,
  "src/i18n/review-status.json": JSON.stringify({ note: "Drafts.", surfaces: { screens: "old place", emails: "emails.ts" }, languages: { "fr-FR": { screens: { reviewed: true, by: "Anne" }, emails: { reviewed: false, by: null } }, "cs-CZ": { screens: { reviewed: false, by: null }, emails: { reviewed: false, by: null } } } }),
  "src/diner/Cart.tsx": `t("cart.items"); t("cart.left"); t("shell.home");\n`,
  "src/kitchen/Board.tsx": 't(`board.col.${column}`); t("shell.home");\n',
  "src/app/Shell.tsx": `t("shell.title");\n`,
  "src/diner/Cart.test.tsx": `t("board.col.new");\n`,
};

describe("the parts: a key goes where it is shown", () => {
  it("tells a side's files by their paths, and any other file is both sides'", () => {
    expect(sideOf("src/diner/Cart.tsx", SIDES)).toBe("customer");
    expect(sideOf("src/kitchen/Board.tsx", SIDES)).toBe("staff");
    expect(sideOf("src/app/App.tsx", SIDES)).toBe("both");
  });

  it("reads the starts of keys a screen builds", () => {
    expect([...keyStarts('t(`track.step.${s}`); t("kitchen.col." + c); t(`plain`)')].sort()).toEqual(["kitchen.col.", "track.step."]);
  });

  it("files one side's keys there, both sides' and the unnamed in shared", () => {
    const keys = ["cart.items", "board.col.new", "shell.home", "shell.title", "unused.word"];
    const { part } = partsOf(keys, [
      { path: "src/diner/Cart.tsx", text: 't("cart.items"); t("shell.home")' },
      { path: "src/kitchen/Board.tsx", text: 't(`board.col.${c}`); t("shell.home")' },
      { path: "src/app/Shell.tsx", text: 't("shell.title")' },
    ], SIDES);
    expect(part).toEqual({ "cart.items": "customer", "board.col.new": "staff", "shell.home": "shared", "shell.title": "shared", "unused.word": "shared" });
  });
});

describe("plural forms: the language's own categories, each showing what it showed", () => {
  it("names the categories as Intl does", () => {
    expect(pipeForms("fr-FR")).toEqual(["one", "many", "other"]);
    expect(pipeForms("cs-CZ")).toEqual(["one", "few", "many", "other"]);
    expect(pipeForms("zh-CN")).toEqual(["other"]);
    expect(pipeForms("not a tag")).toEqual(["other"]);
  });

  it("gives a category the old table lacked the last form, and every category the one form a word had", () => {
    expect(inLanguageForms("{count} article|{count} articles", "{count} item|{count} items", "fr-FR", ["one", "other"])).toBe("{count} article|{count} articles|{count} articles");
    expect(inLanguageForms("Plus que {count}", "{count} left|{count} left", "fr-FR", ["one", "other"])).toBe("Plus que {count}|Plus que {count}|Plus que {count}");
    expect(inLanguageForms("a|b|c", "x|y", "cs-CZ", ["one", "few", "other"])).toBe("a|b|c|c");
    expect(inLanguageForms("Plain", "Plain", "cs-CZ", ["one", "few", "other"])).toBe("Plain");
    // Already in the language's forms: unchanged.
    expect(inLanguageForms("a|b|c|d", "x|y", "cs-CZ", pipeForms("cs-CZ"))).toBe("a|b|c|d");
  });
});

describe("the codemods never decide a word", () => {
  it("refuses two areas giving one key two texts", async () => {
    const dir = app("clash", {
      "src/i18n/strings/a.ts": `export const a = { "en-US": { "x.y": "One" } };\n`,
      "src/i18n/strings/b.ts": `export const b = { "en-US": { "x.y": "Two" } };\n`,
    });
    await expect(readAreas(dir, { dir: "src/i18n/strings", areas: ["a", "b"] })).rejects.toThrow('"x.y" is "One" in a, and "Two" here');
  });

  it("refuses a translated key the area's English does not have", async () => {
    const dir = app("stray", { "src/i18n/strings/a.ts": `export const a = { "en-US": { "x.y": "One" }, "de-DE": { "x.z": "Eins" } };\n` });
    await expect(readAreas(dir, { dir: "src/i18n/strings", areas: ["a"] })).rejects.toThrow('"x.z" (de-DE) is not in the area\'s English');
  });

  it("refuses two label modules translating one English two ways", async () => {
    const dir = app("labels", {
      "src/manifest/a.ts": `export const A = { "Name": { "cs-CZ": "Jméno" } };\n`,
      "src/manifest/b.ts": `export const B = { "Name": { "cs-CZ": "Název" } };\n`,
    });
    await expect(readLabels(dir, { modules: [{ file: "src/manifest/a.ts", name: "A" }, { file: "src/manifest/b.ts", name: "B" }] })).rejects.toThrow('"Name" (cs-CZ) is "Jméno" in an earlier module');
  });
});

describe("the review ledger, a file per language", () => {
  it("keeps the note, each surface's place, who read it, under `surfaces` (no part is called that)", () => {
    const files = statusFiles({ note: "Drafts.", surfaces: { screens: "old", legal: "texts.ts" }, languages: { "de-DE": { screens: { reviewed: true, by: "Jo" }, legal: { reviewed: false, by: null } } } }, { what: { screens: "translations/" } });
    expect(JSON.parse(files["translations/status/de-DE.json"])).toEqual({ note: "Drafts.", surfaces: { screens: { what: "translations/", reviewed: true, by: "Jo" }, legal: { what: "texts.ts", reviewed: false, by: null } } });
  });

  it("refuses a language that says nothing of a surface", () => {
    expect(() => statusFiles({ surfaces: { screens: "s", legal: "l" }, languages: { "de-DE": { screens: { reviewed: false, by: null } } } })).toThrow("nothing of de-DE's legal");
  });

  it("writes none for an app that kept no ledger (no `status` in its config)", () => {
    expect(readStatus("/nowhere", undefined)).toBeNull();
  });
});

describe("a whole app, converted", () => {
  const dir = app("shop", SHOP);

  it("writes the folder: the parts by side, the manifest by English, the plural forms, the partial language, the ledger", async () => {
    const { files } = (await plan(dir, CONFIG)) as { files: Record<string, string> };
    write(dir, files);
    const read = (path: string) => JSON.parse(files[`translations/${path}`]!) as Record<string, unknown>;
    expect(read("index.json")).toMatchObject({ languages: ["en-US", "fr-FR", "cs-CZ"], partial: ["cs-CZ"], parts: ["staff", "customer", "shared", "manifest"], plural: "pipe" });
    expect(read("customer/en-US.json")).toEqual({ "cart.items": "{count} item|{count} items", "cart.left": "{count} left|{count} left" });
    expect(read("staff/en-US.json")).toEqual({ "board.col.new": "New", "board.col.done": "Done" });
    expect(read("shared/en-US.json")).toEqual({ "shell.title": "Shop", "shell.home": "Home", "unused.word": "Nobody" });
    // The English's order, whatever order a language's module wrote.
    expect(Object.keys(read("shared/cs-CZ.json"))).toEqual(["shell.title", "shell.home"]);
    expect(read("customer/fr-FR.json")).toEqual({ "cart.items": "{count} article|{count} articles|{count} articles", "cart.left": "Plus que {count}|Plus que {count}|Plus que {count}" });
    expect(read("customer/cs-CZ.json")["cart.items"]).toBe("{count} položka|{count} položky|{count} položek|{count} položek");
    expect(read("manifest/en-US.json")).toEqual({ Orders: "Orders" });
    expect(read("manifest/fr-FR.json")).toEqual({ Orders: "Commandes" });
    expect(read("status/fr-FR.json")).toEqual({ note: "Drafts.", surfaces: { screens: { what: "translations/ — the screens", reviewed: true, by: "Anne" }, emails: { what: "emails.ts", reviewed: false, by: null } } });
  });

  it("changes nothing on a second run", async () => {
    const { files } = (await plan(dir, CONFIG)) as { files: Record<string, string> };
    expect(drift(dir, files)).toEqual([]);
  });

  it("is its own source once the old modules are gone, and still changes nothing", async () => {
    for (const path of ["src/i18n/strings", "src/manifest/words.ts", "src/i18n/review-status.json"]) rmSync(join(dir, path), { recursive: true });
    const { files, fromModules } = (await plan(dir, CONFIG)) as { files: Record<string, string>; fromModules: boolean };
    expect(fromModules).toBe(false);
    expect(drift(dir, files)).toEqual([]);
  });

  it("moves a key to shared when the other side starts showing it", async () => {
    writeFileSync(join(dir, "src/kitchen/Board.tsx"), 't(`board.col.${column}`); t("shell.home"); t("cart.items");\n');
    const { files } = (await plan(dir, CONFIG)) as { files: Record<string, string> };
    expect(drift(dir, files)).toEqual(["translations/customer/cs-CZ.json", "translations/customer/en-US.json", "translations/customer/fr-FR.json", "translations/shared/cs-CZ.json", "translations/shared/en-US.json", "translations/shared/fr-FR.json"]);
    expect(Object.keys(JSON.parse(files["translations/shared/en-US.json"]!) as object)).toContain("cart.items");
  });
});

describe("an app whose parts follow its areas (`areaParts`)", () => {
  const dir = app("by-area", { ...SHOP, "src/i18n/review-status.json": SHOP["src/i18n/review-status.json"]! });
  const BY_AREA = { ...CONFIG, areaParts: { areas: { shell: "shared" }, other: "customer" } };

  it("files each key by the area it was written in, wherever it is named", async () => {
    const { files } = (await plan(dir, BY_AREA)) as { files: Record<string, string> };
    write(dir, files);
    const read = (path: string) => JSON.parse(files[`translations/${path}`]!) as Record<string, unknown>;
    expect(Object.keys(read("shared/en-US.json"))).toEqual(["shell.title", "shell.home"]);
    expect(Object.keys(read("customer/en-US.json"))).toEqual(["cart.items", "cart.left", "board.col.new", "board.col.done", "unused.word"]);
    expect(files["translations/staff/en-US.json"]).toBeUndefined();
  });

  it("keeps each key in its part once the old modules are gone, whoever names it, and changes nothing", async () => {
    for (const path of ["src/i18n/strings", "src/manifest/words.ts"]) rmSync(join(dir, path), { recursive: true });
    writeFileSync(join(dir, "src/kitchen/Board.tsx"), 't("cart.items");\n');
    const { files, fromModules } = (await plan(dir, BY_AREA)) as { files: Record<string, string>; fromModules: boolean };
    expect(fromModules).toBe(false);
    expect(drift(dir, files)).toEqual([]);
  });

  it("refuses an area sent to a part that is not a screen part", async () => {
    const other = app("by-area-wrong", SHOP);
    await expect(plan(other, { ...CONFIG, areaParts: { areas: { shell: "manifest" }, other: "staff" } })).rejects.toThrow(/not a screen part/);
  });
});

describe("an app whose screens write the English sentence (`sentences`)", () => {
  const SIDES_OF_SENTENCES = { staff: ["src/desk/"], customer: ["src/guest/"], either: ["src/demo/scenes.ts"] };
  const LAYOUT = { layout: "sentences", dir: "src/i18n/house", prefix: "house", scan: { paths: ["src/desk", "src/guest", "src/app", "src/demo/scenes.ts"], calls: ["tr", "key"] }, sides: SIDES_OF_SENTENCES };
  const SENTENCES_CONFIG = {
    ...CONFIG,
    screens: [{ layout: "areas", dir: "src/i18n/strings", areas: ["shell"] }, LAYOUT],
    areaParts: { areas: { shell: "shared" }, other: "shared" },
    status: undefined,
  };
  const HOUSE = {
    "src/i18n/strings/shell.ts": SHOP["src/i18n/strings/shell.ts"]!,
    "src/manifest/words.ts": SHOP["src/manifest/words.ts"]!,
    "src/i18n/house/keys.json": JSON.stringify(["{n} night|{n} nights", "Open", "Take a booking", "Your reservation"]),
    "src/i18n/house/fr-FR.json": JSON.stringify({ "{n} night|{n} nights": "{n} nuit|{n} nuits", Open: "Ouvert", "Take a booking": "Prendre une réservation", "Your reservation": "Votre réservation", "Gone sentence": "Partie" }),
    "src/i18n/house/cs-CZ.json": JSON.stringify({ "{n} night|{n} nights": "{n} noc|{n} noci|{n} nocí", Open: "Otevřeno", "Take a booking": "Přijmout rezervaci", "Your reservation": "Vaše rezervace" }),
    "src/desk/Today.tsx": 'tr("Take a booking"); tr("Open");\n',
    "src/guest/Home.tsx": 'tr("Your reservation"); tr("{n} night|{n} nights", { n });\n',
    "src/app/Frame.tsx": 'key("Open");\n',
    "src/demo/scenes.ts": 'tr("Take a booking");\n',
    "src/desk/Today.test.tsx": 'tr("Only a test says this");\n',
  };

  it("makes a key of a sentence's words, and of its hash when that is taken or there are no words", () => {
    expect(slugOf("Don’t go — 3 nights, café")).toBe("dont-go_3-nights-cafe");
    // A number after a word joins it by "_": a word, a dash and a number reads as a private citation's id.
    expect(slugOf("Digit {i} of 6")).toBe("digit-i-of_6");
    expect(slugOf("3 nights")).toBe("3-nights");
    expect(slugOf("{n} night|{n} nights")).toBe("n-night");
    expect(slugOf("a ".repeat(80)).length).toBeLessThanOrEqual(64);
    const taken = new Set<string>();
    const first = keyOf("Open", "house", taken);
    taken.add(first.toLowerCase());
    expect(first).toBe("house.open");
    // One that differs by case, or by its stops, would read as the same key: it takes its hash.
    expect(keyOf("open", "house", taken)).toBe(`house.open-${String(hashOf("open"))}`);
    expect(keyOf("Open.", "house", taken)).toBe(`house.open-${String(hashOf("Open."))}`);
    expect(keyOf("—", "house", taken)).toBe(`house.s-${String(hashOf("—"))}`);
  });

  it("files a sentence by the side whose files say it; the demo's scenes decide nothing", () => {
    expect(partOf(new Set(["src/desk/Today.tsx"]), SIDES_OF_SENTENCES)).toBe("staff");
    expect(partOf(new Set(["src/guest/Home.tsx"]), SIDES_OF_SENTENCES)).toBe("customer");
    expect(partOf(new Set(["src/desk/Today.tsx", "src/guest/Home.tsx"]), SIDES_OF_SENTENCES)).toBe("shared");
    expect(partOf(new Set(["src/desk/Today.tsx", "src/demo/scenes.ts"]), SIDES_OF_SENTENCES)).toBe("staff");
    expect(partOf(new Set(["src/demo/scenes.ts"]), SIDES_OF_SENTENCES)).toBe("shared");
    expect(partOf(new Set(["src/app/Frame.tsx"]), SIDES_OF_SENTENCES)).toBe("shared");
  });

  const dir = app("house", HOUSE);
  const read = (files: Record<string, string>, path: string) => JSON.parse(files[`translations/${path}`]!) as Record<string, string>;

  it("writes each sentence under its key, in its part, with the area modules' keys beside them", async () => {
    const { files } = (await plan(dir, SENTENCES_CONFIG)) as { files: Record<string, string> };
    write(dir, files);
    expect(read(files, "staff/en-US.json")).toEqual({ "house.take-a-booking": "Take a booking" });
    expect(read(files, "customer/en-US.json")).toEqual({ "house.n-night": "{n} night|{n} nights", "house.your-reservation": "Your reservation" });
    expect(read(files, "shared/en-US.json")).toEqual({ "shell.title": "Shop", "shell.home": "Home", "house.open": "Open" });
    // The old runtime's forms, in the language's own categories; a sentence no source says is not carried.
    expect(read(files, "customer/fr-FR.json")["house.n-night"]).toBe("{n} nuit|{n} nuits|{n} nuits");
    expect(Object.values(read(files, "staff/fr-FR.json"))).toEqual(["Prendre une réservation"]);
    expect(JSON.stringify(files)).not.toContain("Partie");
  });

  it("changes nothing on a second run, nor once the old files are gone", async () => {
    expect(drift(dir, ((await plan(dir, SENTENCES_CONFIG)) as { files: Record<string, string> }).files)).toEqual([]);
    for (const path of ["src/i18n/strings", "src/i18n/house", "src/manifest/words.ts"]) rmSync(join(dir, path), { recursive: true });
    const { files, fromModules } = (await plan(dir, SENTENCES_CONFIG)) as { files: Record<string, string>; fromModules: boolean };
    expect(fromModules).toBe(false);
    expect(drift(dir, files)).toEqual([]);
  });

  it("gives a new sentence a key, keeps every other key, and drops a sentence no source says", async () => {
    writeFileSync(join(dir, "src/desk/Today.tsx"), 'tr("Take a booking"); tr("Open"); tr("Open.");\n');
    writeFileSync(join(dir, "src/guest/Home.tsx"), 'tr("{n} night|{n} nights", { n });\n');
    const { files } = (await plan(dir, SENTENCES_CONFIG)) as { files: Record<string, string> };
    expect(read(files, "staff/en-US.json")).toEqual({ "house.take-a-booking": "Take a booking", [`house.open-${String(hashOf("Open."))}`]: "Open." });
    expect(read(files, "customer/en-US.json")).toEqual({ "house.n-night": "{n} night|{n} nights" });
    expect(read(files, "shared/fr-FR.json")["house.open"]).toBe("Ouvert");
    // Not translated yet: the languages are partial until it is.
    expect(read(files, "index.json")).toMatchObject({ partial: ["fr-FR", "cs-CZ"] });
  });
});

describe("an app with one area kept as one module per language (`per-language`)", () => {
  const FILES = { "en.ts": "en-US", "fr-FR.ts": "fr-FR", "cs.ts": "cs-CZ" };
  const DESK = {
    "src/i18n/strings/shell.ts": SHOP["src/i18n/strings/shell.ts"]!,
    "src/manifest/words.ts": SHOP["src/manifest/words.ts"]!,
    "src/i18n/strings/desk/en.ts": `/** The desk's words. */\nexport const deskEn = { "desk.save": "Save", "desk.items": "{count} item|{count} items", "desk.order": "Order and pay" };\n`,
    "src/i18n/strings/desk/fr-FR.ts": `import type { deskEn } from "./en.ts";\nexport const deskFr: Record<keyof typeof deskEn, string> = { "desk.items": "{count} article|{count} articles", "desk.save": "Enregistrer", "desk.order": "Commander et payer" };\n`,
    "src/i18n/strings/desk/cs.ts": `export const deskCs = { "desk.save": "Uložit", "desk.items": "{count} kus|{count} kusy|{count} kusů", "desk.order": "Objednat a zaplatit" };\n`,
    "src/kitchen/Desk.tsx": 't("desk.save"); t("desk.items"); t("desk.order");\n',
    "src/app/Shell.tsx": 't("shell.title"); t("shell.home");\n',
  };
  // The kit's line, as an app's `kit-lines.ts` gives it.
  const ORDER_BUTTON: Record<string, string> = { "en-US": "Order and pay", "fr-FR": "Commander et payer", "cs-CZ": "Objednat a zaplatit" };
  const PER_LANGUAGE_CONFIG = {
    ...CONFIG,
    screens: [
      { layout: "areas", dir: "src/i18n/strings", areas: ["shell"] },
      { layout: "per-language", dir: "src/i18n/strings/desk", area: "desk", files: FILES },
    ],
    kitLines: { "desk.order": (tag: string) => ORDER_BUTTON[tag] },
    status: undefined,
  };

  it("reads each file in the language the config names for it, in the English's order", async () => {
    const dir = app("desk-read", DESK);
    const got = (await readPerLanguage(dir, { dir: "src/i18n/strings/desk", files: FILES })) as { words: Record<string, Record<string, string>>; areaOf: Record<string, string> };
    expect(Object.keys(got.words).sort()).toEqual(["cs-CZ", "en-US", "fr-FR"]);
    expect(Object.keys(got.words["fr-FR"]!)).toEqual(["desk.save", "desk.items", "desk.order"]);
    expect(got.areaOf["desk.save"]).toBe("desk");
    expect(await readPerLanguage(dir, { dir: "src/i18n/strings/gone", files: FILES })).toBeNull();
  });

  it("refuses a file the config names no language for, one it names that is missing, and no English", async () => {
    const extra = app("desk-extra", { ...DESK, "src/i18n/strings/desk/da.ts": `export const deskDa = { "desk.save": "Gem" };\n` });
    await expect(readPerLanguage(extra, { dir: "src/i18n/strings/desk", files: FILES })).rejects.toThrow("no language is named for da.ts");
    const dir = app("desk-missing", DESK);
    await expect(readPerLanguage(dir, { dir: "src/i18n/strings/desk", files: { ...FILES, "de.ts": "de-DE" } })).rejects.toThrow("de.ts is named de-DE in the config, and there is no such file");
    await expect(readPerLanguage(dir, { dir: "src/i18n/strings/desk", files: { "fr-FR.ts": "fr-FR", "cs.ts": "cs-CZ", "en.ts": "en-GB" } })).rejects.toThrow("no file is named en-US");
    await expect(readPerLanguage(dir, { dir: "src/i18n/strings/desk", files: { ...FILES, "cs.ts": "fr-FR" } })).rejects.toThrow("two files are named fr-FR");
  });

  it("refuses a key a language has and the English has not", async () => {
    const dir = app("desk-stray", { ...DESK, "src/i18n/strings/desk/cs.ts": `export const deskCs = { "desk.save": "Uložit", "desk.gone": "Pryč" };\n` });
    await expect(readPerLanguage(dir, { dir: "src/i18n/strings/desk", files: FILES })).rejects.toThrow('"desk.gone" (cs-CZ) is not in en.ts');
  });

  const dir = app("desk", DESK);
  const read = (files: Record<string, string>, path: string) => JSON.parse(files[`translations/${path}`]!) as Record<string, string>;

  it("writes the area modules' and the language modules' keys together, leaving the kit's lines out", async () => {
    const { files } = (await plan(dir, PER_LANGUAGE_CONFIG)) as { files: Record<string, string> };
    write(dir, files);
    expect(read(files, "staff/en-US.json")).toEqual({ "desk.save": "Save", "desk.items": "{count} item|{count} items" });
    expect(read(files, "staff/cs-CZ.json")["desk.items"]).toBe("{count} kus|{count} kusy|{count} kusů|{count} kusů");
    expect(read(files, "shared/en-US.json")).toEqual({ "shell.title": "Shop", "shell.home": "Home" });
    expect(JSON.stringify(files)).not.toContain("desk.order");
  });

  it("changes nothing on a second run, nor once the old modules are gone", async () => {
    expect(drift(dir, ((await plan(dir, PER_LANGUAGE_CONFIG)) as { files: Record<string, string> }).files)).toEqual([]);
    for (const path of ["src/i18n/strings", "src/manifest/words.ts"]) rmSync(join(dir, path), { recursive: true });
    const { files, fromModules } = (await plan(dir, PER_LANGUAGE_CONFIG)) as { files: Record<string, string>; fromModules: boolean };
    expect(fromModules).toBe(false);
    expect(drift(dir, files)).toEqual([]);
  });

  it("refuses a kit line the old modules worded otherwise, and one the folder holds", async () => {
    const other = app("desk-kit", { ...DESK, "src/i18n/strings/desk/cs.ts": `export const deskCs = { "desk.save": "Uložit", "desk.items": "{count} kus", "desk.order": "Koupit" };\n` });
    await expect(plan(other, PER_LANGUAGE_CONFIG)).rejects.toThrow('"desk.order" (cs-CZ) is "Koupit", and the legal kit says "Objednat a zaplatit"');
    writeFileSync(join(dir, "translations/staff/en-US.json"), JSON.stringify({ "desk.save": "Save", "desk.items": "{count} item|{count} items", "desk.order": "Order and pay" }));
    await expect(plan(dir, PER_LANGUAGE_CONFIG)).rejects.toThrow(`"desk.order" is the legal kit's line, and translations/ has it`);
  });
});
