// SPDX-License-Identifier: AGPL-3.0-only
/**
 * CODEMOD (LAYOUT `per-language`): ONE MODULE PER LANGUAGE.
 *
 * An app that keeps one area's words in a folder of modules, one per
 * language, each exporting one object of words:
 *
 *   src/i18n/strings/desk/en.ts      export const deskEn = { "desk.save": "Save", … };
 *   src/i18n/strings/desk/de-DE.ts   export const deskDe: Record<keyof typeof deskEn, string> = { … };
 *
 * A file's name is not always its tag (`en.ts`, `zh-cn.ts`, `de.ts`), so the
 * config names each file's language (`files: { "en.ts": "en-US", … }`). This
 * reads them and returns the words by language, key by key in the order the
 * English names them, as `area-modules.mjs` does; `area` names them for a
 * config that files keys by the area they were written in (`areaParts`).
 *
 * It never decides a word. These stop it:
 *   - a file in the folder the map does not name (a language nobody would
 *     read), or one it names that is not there;
 *   - no English file, or two files for one language;
 *   - a module exporting other than one object of words;
 *   - a word that is not a string, or a key a language has and the English
 *     has not.
 *
 * A key a language leaves out is simply absent there, so the folder lists that
 * language as partial.
 */
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { ENGLISH } from './folder.mjs';

const MODULE = /\.(?:ts|mts|js|mjs)$/;
const TEST = /\.(?:test|spec)\.[cm]?[jt]sx?$/;

/** The one object of words a module exports, or an error naming the file. */
function wordsOf(module, where) {
  const found = Object.values(module).filter((value) => value !== null && typeof value === 'object' && !Array.isArray(value));
  if (found.length !== 1) throw new Error(`${where} exports ${String(found.length)} objects, and this reads exactly one: the language's words.`);
  return found[0];
}

/**
 * The words of the folder's modules, as `{ tag: { key: text } }` in the
 * English's order, and each key's area (`area`, or the folder's name). Null
 * when the folder is gone (the words are in `translations/` already).
 */
export async function read(appDir, { dir, files, area }) {
  const root = join(appDir, dir);
  if (!existsSync(root)) return null;
  if (files === null || typeof files !== 'object' || Object.keys(files).length === 0) throw new Error(`${dir}: the config names no file's language ("files").`);
  const present = readdirSync(root).filter((name) => MODULE.test(name) && !TEST.test(name) && !name.endsWith('.d.ts'));
  const unnamed = present.filter((name) => !(name in files));
  if (unnamed.length > 0) throw new Error(`${dir}: no language is named for ${unnamed.join(', ')} ("files" in the config).`);
  const tags = Object.values(files);
  const twice = tags.filter((tag, at) => tags.indexOf(tag) !== at);
  if (twice.length > 0) throw new Error(`${dir}: two files are named ${twice[0]}.`);
  const englishFile = Object.keys(files).find((name) => files[name] === ENGLISH);
  if (englishFile === undefined) throw new Error(`${dir}: no file is named ${ENGLISH}, and every other language translates it.`);

  const byTag = {};
  for (const [name, tag] of Object.entries(files)) {
    const file = join(root, name);
    if (!existsSync(file)) throw new Error(`${dir}/${name} is named ${tag} in the config, and there is no such file.`);
    const own = wordsOf(await import(pathToFileURL(file).href), `${dir}/${name}`);
    for (const [key, text] of Object.entries(own)) if (typeof text !== 'string') throw new Error(`${dir}/${name}: "${key}" is not a string.`);
    byTag[tag] = own;
  }

  const english = byTag[ENGLISH];
  const order = Object.keys(english);
  const words = { [ENGLISH]: { ...english } };
  const areaOf = Object.fromEntries(order.map((key) => [key, area ?? dir.split('/').at(-1)]));
  for (const [name, tag] of Object.entries(files)) {
    if (tag === ENGLISH) continue;
    const own = byTag[tag];
    const extra = Object.keys(own).filter((key) => !(key in english));
    if (extra.length > 0) throw new Error(`${dir}/${name}: "${extra[0]}" (${tag}) is not in ${englishFile}.`);
    words[tag] = Object.fromEntries(order.filter((key) => key in own).map((key) => [key, own[key]]));
  }
  return { words, areaOf };
}
