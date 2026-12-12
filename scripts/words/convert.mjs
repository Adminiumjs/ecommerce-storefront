// SPDX-License-Identifier: AGPL-3.0-only
/**
 * MOVES AN APP'S WORDS INTO ITS `translations/` FOLDER, AND KEEPS IT IN ORDER.
 *
 *   node scripts/words/convert.mjs            write the folder
 *   node scripts/words/convert.mjs --check    write nothing; exit 1 when the folder is not what it would write
 *
 * The first run reads the words where the app kept them (`config.mjs` names
 * the layouts) and writes `translations/`: the screens' words in `staff`,
 * `customer` and `shared` by where each key is shown (`parts.mjs`), the
 * manifest's labels in `manifest` keyed by their English, `index.json`, and
 * the review ledger as `translations/status/<tag>.json`. Once the old modules
 * are gone the folder is its own source: a run reads it back, files each
 * screen key by where it is shown now, and writes it again, so a second run
 * changes nothing, and a key a screen starts showing on the other side moves
 * to `shared`.
 *
 * The codemods, one per layout an app has kept its words in:
 *
 *   `areas`          `src/i18n/strings/<area>.ts`, every language in one module   area-modules.mjs
 *   `per-language`   one area in a folder of modules, one module per language     per-language.mjs
 *   `sentences`      the English sentence as the key, one file per language       sentences.mjs
 *   `english-keyed`  `src/manifest/words*.ts`, labels keyed by their English        manifest-labels.mjs
 *
 * `config.screens` is one layout or a list of them (an app that kept some
 * words one way and some another); their keys never meet.
 *
 * Which part a key goes to is where it is shown (`parts.mjs`), or, when the
 * config names `areaParts`, the area it was written in (`partsByArea`). The
 * `sentences` layout files its own keys, by the files that say each sentence.
 *
 * It never decides a word: two sources giving one key two texts stop it. A `|`
 * word is written with its language's plural categories (`pipe.mjs`), each
 * given the form the app showed for it before.
 *
 * A key the old modules took from the legal kit (`config.kitLines`: key →
 * `(tag) => the kit's line`) is not written into the folder: the app reads it
 * through the kit, whose words are locked in its own languages. The run stops
 * unless every language the old modules had says the kit's words there, and
 * when the folder holds such a key.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import * as areaModules from './area-modules.mjs';
import { DIR, ENGLISH, PARTS, folderFiles, readFolder, writeFolder } from './folder.mjs';
import * as manifestLabels from './manifest-labels.mjs';
import { partsFromSource } from './parts.mjs';
import * as perLanguage from './per-language.mjs';
import { inLanguagesForms } from './pipe.mjs';
import * as sentences from './sentences.mjs';
import * as status from './status.mjs';

const SCREEN_PARTS = PARTS.filter((part) => part !== 'manifest');

const LAYOUTS = {
  screens: { areas: areaModules.read, 'per-language': perLanguage.read, sentences: sentences.read },
  manifest: { 'english-keyed': manifestLabels.read },
};

/** The screens' words from the folder, as one `{ tag: { key: text } }` (part by part, each in its own order). */
function screenWordsOf(folder) {
  const words = {};
  for (const part of SCREEN_PARTS) {
    for (const [tag, own] of Object.entries(folder?.words[part] ?? {})) Object.assign((words[tag] ??= {}), own);
  }
  return words;
}

/**
 * Each key's part by the area it was written in, for an app whose config says
 * which (`areaParts: { areas: { <area>: <part> }, other: <part> }`), instead of
 * by where it is named. Once the old modules are gone, a key stays in the part
 * the folder has it in.
 */
export function partsByArea(keys, fromModules, folder, { areas, other }) {
  const part = {};
  for (const key of keys) {
    if (fromModules !== null && key in fromModules.areaOf) {
      part[key] = areas[fromModules.areaOf[key]] ?? other;
      continue;
    }
    const held = SCREEN_PARTS.find((name) => key in (folder?.words[name]?.[ENGLISH] ?? {}));
    if (held === undefined) throw new Error(`"${key}" is in no part of translations/.`);
    part[key] = held;
  }
  for (const [key, into] of Object.entries(part)) if (!SCREEN_PARTS.includes(into)) throw new Error(`"${key}" would go to "${into}", which is not a screen part.`);
  return { part };
}

/**
 * The screens' words, read layout by layout (`config.screens`, one or a list), as one `{ tag: { key: text } }`, with
 * the part of each key a layout filed itself and the area of each key read from area modules. A key the folder holds
 * that no layout read, and that no layout owns, is the folder's own (its old modules are gone) and is kept.
 */
export async function screenWords(appDir, config, folder) {
  const layouts = [config.screens].flat();
  const results = [];
  for (const layout of layouts) {
    const readScreens = LAYOUTS.screens[layout.layout];
    if (readScreens === undefined) throw new Error(`No codemod reads the screens' layout "${layout.layout}".`);
    results.push(await readScreens(appDir, layout, folder));
  }
  const owners = results.filter((got) => got?.owns !== undefined).map((got) => got.owns);
  const read = new Set(results.flatMap((got) => Object.keys(got?.words[ENGLISH] ?? {})));
  // The folder's own keys (their old modules are gone), in the folder's order, where the first layout read none.
  const kept = screenWordsOf(folder);
  const keptKeys = Object.keys(kept[ENGLISH] ?? {}).filter((key) => !read.has(key) && !owners.some((owns) => owns(key)));
  const keptWords = Object.fromEntries(Object.entries(kept).map(([tag, own]) => [tag, Object.fromEntries(keptKeys.filter((key) => key in own).map((key) => [key, own[key]]))]));
  const at = results.indexOf(null);
  const sources = at === -1 ? [...results, { words: keptWords, fromModules: false }] : results.map((got, index) => (index === at ? { words: keptWords, fromModules: false } : got));

  const screens = {};
  const part = {};
  let areaOf = null;
  let fromModules = false;
  for (const got of sources) {
    if (got === null) continue;
    const isOld = got.fromModules !== false;
    fromModules ||= isOld;
    // Words read from the old modules take their language's plural forms; the folder's have them already.
    const words = isOld ? inLanguagesForms(got.words, got.words[ENGLISH] ?? {}, config.pluralOrder ?? {}) : got.words;
    for (const [tag, own] of Object.entries(words)) {
      for (const [key, text] of Object.entries(own)) {
        if (tag === ENGLISH && key in (screens[ENGLISH] ?? {})) throw new Error(`"${key}" is read by two of the screens' layouts.`);
        (screens[tag] ??= {})[key] = text;
      }
    }
    if (got.part !== undefined) Object.assign(part, got.part);
    if (got.areaOf !== undefined) areaOf = { ...(areaOf ?? {}), ...got.areaOf };
  }
  withoutKitLines(screens, config.kitLines ?? {}, fromModules);
  return { screens, part, areaOf, fromModules };
}

/**
 * Takes the legal kit's lines out of the screens' words (`config.kitLines`), in place: each must say the kit's words
 * in every language the old modules had, and the folder itself never holds one.
 */
export function withoutKitLines(screens, kitLines, fromModules) {
  for (const [key, line] of Object.entries(kitLines)) {
    if (!(key in (screens[ENGLISH] ?? {}))) continue;
    if (!fromModules) throw new Error(`"${key}" is the legal kit's line, and translations/ has it: take it out.`);
    for (const [tag, own] of Object.entries(screens)) {
      if (!(key in own)) continue;
      const kit = line(tag);
      if (own[key] !== kit) throw new Error(`"${key}" (${tag}) is "${own[key]}", and the legal kit says "${kit}": the app would say other words.`);
      delete own[key];
    }
  }
}

/**
 * What the folder should hold: `{ path: text }` under the app, the status
 * files among them, plus what was read (for a report or a test).
 */
export async function plan(appDir, config) {
  const folder = readFolder(appDir);
  const readManifest = LAYOUTS.manifest[config.manifest.layout];
  if (readManifest === undefined) throw new Error(`No codemod reads the manifest's layout "${config.manifest.layout}".`);

  const { screens, part: filed, areaOf, fromModules } = await screenWords(appDir, config, folder);
  const manifest = (await readManifest(appDir, config.manifest)) ?? folder?.words.manifest ?? {};
  const keys = Object.keys(screens[ENGLISH] ?? {});
  if (keys.length === 0) throw new Error('There are no screen words: neither the old modules nor translations/ hold any.');

  // The keys no layout filed: by the area they were written in, or by where they are named.
  const rest = keys.filter((key) => !(key in filed));
  const fromAreas = areaOf === null ? null : { areaOf };
  const { part: placed } = rest.length === 0 ? { part: {} } : config.areaParts === undefined ? partsFromSource(appDir, rest, config) : partsByArea(rest, fromAreas, folder, config.areaParts);
  const part = { ...placed, ...filed };
  const words = {};
  for (const [tag, own] of Object.entries(screens)) {
    for (const [key, text] of Object.entries(own)) {
      const into = part[key];
      if (into === undefined) throw new Error(`"${key}" (${tag}) is not in the English.`);
      ((words[into] ??= {})[tag] ??= {})[key] = text;
    }
  }
  if (Object.keys(manifest[ENGLISH] ?? {}).length > 0) words.manifest = manifest;

  // What a person set in index.json stays; a first run takes the config's.
  const kept = folder?.index ?? config;
  const files = folderFiles(words, { plural: config.plural, locked: kept.locked ?? [], sensitive: kept.sensitive ?? [], accessibleNames: kept.accessibleNames ?? [] });
  const statusFiles = status.read(appDir, config.status) ?? existingStatus(appDir);
  return { files: { ...files, ...statusFiles }, words, part, fromModules };
}

/** The status files the folder has now, as they are. */
function existingStatus(appDir) {
  const dir = join(appDir, status.STATUS_DIR);
  if (!existsSync(dir)) return {};
  return Object.fromEntries(readdirSync(dir).sort().map((name) => [`${status.STATUS_DIR}/${name}`, readFileSync(join(dir, name), 'utf8')]));
}

/** Every file under `translations/` now, as `{ path: text }`. */
function filesOnDisk(appDir) {
  const out = {};
  const root = join(appDir, DIR);
  if (!existsSync(root)) return out;
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else out[relative(appDir, path).split(sep).join('/')] = readFileSync(path, 'utf8');
    }
  };
  walk(root);
  return out;
}

/** The paths that differ between what the folder should hold and what it holds: changed, missing or extra. */
export function drift(appDir, files) {
  const disk = filesOnDisk(appDir);
  const paths = [...new Set([...Object.keys(files), ...Object.keys(disk)])].sort();
  return paths.filter((path) => files[path] !== disk[path]);
}

/** Writes the folder: the parts and the index replaced, the status files written. */
export function write(appDir, files) {
  const statusPrefix = `${status.STATUS_DIR}/`;
  writeFolder(appDir, Object.fromEntries(Object.entries(files).filter(([path]) => !path.startsWith(statusPrefix))));
  for (const [path, text] of Object.entries(files)) {
    if (!path.startsWith(statusPrefix)) continue;
    const file = join(appDir, path);
    mkdirSync(join(file, '..'), { recursive: true });
    writeFileSync(file, text);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const appDir = resolve(fileURLToPath(new URL('../..', import.meta.url)));
  const { default: config } = await import('./config.mjs');
  const { files, words, fromModules } = await plan(appDir, config);
  if (process.argv.includes('--check')) {
    const behind = drift(appDir, files);
    if (behind.length > 0) {
      console.error(`translations/ is not what \`node scripts/words/convert.mjs\` writes:\n  ${behind.join('\n  ')}`);
      process.exitCode = 1;
    } else {
      console.log('translations/ is in order.');
    }
  } else {
    write(appDir, files);
    const counts = Object.entries(words).map(([part, byTag]) => `${part} ${String(Object.keys(byTag[ENGLISH] ?? {}).length)}`);
    console.log(`translations/ written from ${fromModules ? 'the old modules' : 'itself'}: ${counts.join(', ')} English word(s).`);
  }
}
