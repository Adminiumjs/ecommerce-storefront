// SPDX-License-Identifier: AGPL-3.0-only
/**
 * CODEMOD (LAYOUT `sentences`): THE ENGLISH SENTENCE AS THE KEY.
 *
 * An app whose screens write their sentence in English and look it up by that
 * English (`tr("Take a booking")`), with each other language in one file keyed
 * by the English:
 *
 *   <dir>/de-DE.json    { "Take a booking": "Buchung aufnehmen", … }
 *
 * The folder keys a screen word by dotted words, so each sentence is given a
 * key made from it (`house.take-a-booking`), and the English file of its part
 * says which sentence each key is (`{ "house.take-a-booking": "Take a booking" }`).
 * The app's runtime reads that file the other way, English to key, so a screen
 * still writes the English and nothing else.
 *
 * Which sentences there are is what the sources say: every `tr("…")` (the calls
 * the config names) in the files it names. Each goes to the part of the side
 * whose files say it (`sides`): only customer files, `customer`; only staff
 * files, `staff`; anything else, `shared`. Files in `sides.either` (a demo's
 * scenes, which draw both sides) do not decide a side, and a sentence only they
 * say is `shared`.
 *
 * The first run reads the old files. After that the folder is the source: a
 * sentence keeps the key it was given, a new one is given a key, and a
 * sentence no source says any more leaves the folder with its translations.
 * A sentence whose English changed is a new sentence: the old one leaves, as
 * the old files had it (a translation was keyed by the English).
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

import { ENGLISH, PARTS } from './folder.mjs';

const SCREEN_PARTS = PARTS.filter((part) => part !== 'manifest');
const SOURCE = /\.(?:ts|tsx|js|jsx|mjs)$/;
const TEST = /\.(?:test|spec)\.[cm]?[jt]sx?$/;
/** The longest slug a key is made of, before its prefix and any `-<hash>`: well inside the store's 120. */
export const SLUG_MAX = 64;

/**
 * `Don't go — 3 nights` → `dont-go-3-nights`: lower-case ASCII words joined by `-`, cut at a word to `SLUG_MAX`. A
 * number after a word is joined by `_` (`digit-i-of_6`, `after_22_00`): a word, a dash and a number is how the
 * fleet's private-citation sweep reads an id, in any case.
 */
export function slugOf(sentence) {
  const words = sentence
    .split('|')[0]
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((word) => word !== '');
  let slug = '';
  for (const word of words) {
    const next = slug === '' ? word : `${slug}${/^\d+$/.test(word) ? '_' : '-'}${word}`;
    if (next.length > SLUG_MAX) break;
    slug = next;
  }
  return slug === '' && words.length > 0 ? words[0].slice(0, SLUG_MAX) : slug;
}

/** Six hex characters of the sentence's hash: what tells two sentences of one slug apart. */
export const hashOf = (sentence) => createHash('sha256').update(sentence, 'utf8').digest('hex').slice(0, 6);

/**
 * A new key for a sentence: `<prefix>.<slug>`, or `<prefix>.<slug>-<hash>` when that is taken (by another sentence,
 * in any case) or the sentence has no letter or digit to make a slug of. `taken` holds the keys given, lower-cased.
 */
export function keyOf(sentence, prefix, taken) {
  const slug = slugOf(sentence);
  const plain = `${prefix}.${slug}`;
  if (slug !== '' && !taken.has(plain.toLowerCase())) return plain;
  const hashed = `${prefix}.${slug === '' ? 's' : slug}-${hashOf(sentence)}`;
  if (taken.has(hashed.toLowerCase())) throw new Error(`"${sentence}" makes the key ${hashed}, and another sentence has it.`);
  return hashed;
}

function filesUnder(appDir, path) {
  const abs = join(appDir, path);
  if (!existsSync(abs)) throw new Error(`${path} is in the sentences' scan, and there is no such file or folder.`);
  if (statSync(abs).isFile()) return [abs];
  return readdirSync(abs).flatMap((name) => filesUnder(appDir, join(path, name)));
}

/**
 * Every sentence the sources say, with the files that say it (relative to the app, `/`-separated). `scan` is
 * `{ paths, calls }`: the files and folders to read, and the names of the calls whose first argument is a sentence.
 */
export function collect(appDir, { paths, calls }) {
  const call = new RegExp(`\\b(?:${calls.join('|')})\\(\\s*"((?:[^"\\\\]|\\\\.)*)"`, 'g');
  const where = new Map();
  for (const file of paths.flatMap((path) => filesUnder(appDir, path))) {
    if (!SOURCE.test(file) || TEST.test(file)) continue;
    const rel = relative(appDir, file).split(sep).join('/');
    for (const match of readFileSync(file, 'utf8').matchAll(call)) {
      const sentence = JSON.parse(`"${match[1]}"`);
      if (!where.has(sentence)) where.set(sentence, new Set());
      where.get(sentence).add(rel);
    }
  }
  return where;
}

const within = (file, list) => list.some((entry) => (entry.endsWith('/') ? file.startsWith(entry) : file === entry));

/** The part a sentence goes to, from the files that say it (see the head of this file). */
export function partOf(files, { customer = [], staff = [], either = [] }) {
  const deciding = [...files].filter((file) => !within(file, either));
  if (deciding.length === 0) return 'shared';
  if (deciding.every((file) => within(file, staff))) return 'staff';
  if (deciding.every((file) => within(file, customer))) return 'customer';
  return 'shared';
}

/** The sentences' words in the folder now: key → English, and each other language's key → text, under `prefix`. */
function fromFolder(folder, prefix) {
  const words = {};
  for (const part of SCREEN_PARTS) {
    for (const [tag, own] of Object.entries(folder?.words[part] ?? {})) {
      for (const [key, text] of Object.entries(own)) if (key.startsWith(`${prefix}.`)) (words[tag] ??= {})[key] = text;
    }
  }
  return words;
}

/**
 * The sentences' words as `{ tag: { key: text } }`, each key's part, and which keys this layout owns (every key under
 * its prefix: one the sources no longer say is dropped, not kept). `fromModules` says the words came from the old
 * files (their `|` forms are the old runtime's) rather than the folder.
 */
export async function read(appDir, { dir, prefix, scan, sides }, folder = null) {
  const where = collect(appDir, scan);
  const said = [...where.keys()].sort((a, b) => a.localeCompare(b, 'en'));
  const owns = (key) => key.startsWith(`${prefix}.`);
  const root = join(appDir, dir);
  const old = existsSync(root);

  // The keys sentences have now: the folder's (its English file names each key's sentence), or none before it.
  const held = old ? {} : fromFolder(folder, prefix);
  const keyOfSentence = new Map();
  const taken = new Set();
  for (const [key, english] of Object.entries(held[ENGLISH] ?? {})) {
    if (keyOfSentence.has(english)) throw new Error(`"${english}" has two keys in translations/: ${keyOfSentence.get(english)} and ${key}.`);
    if (where.has(english)) {
      keyOfSentence.set(english, key);
      taken.add(key.toLowerCase());
    }
  }
  for (const sentence of said) {
    if (keyOfSentence.has(sentence)) continue;
    const key = keyOf(sentence, prefix, taken);
    keyOfSentence.set(sentence, key);
    taken.add(key.toLowerCase());
  }

  const words = { [ENGLISH]: {} };
  const part = {};
  for (const sentence of said) {
    const key = keyOfSentence.get(sentence);
    words[ENGLISH][key] = sentence;
    part[key] = partOf(where.get(sentence), sides);
  }
  if (old) {
    for (const name of readdirSync(root).sort()) {
      const tag = name.replace(/\.json$/, '');
      if (!name.endsWith('.json') || tag === 'keys' || tag === ENGLISH) continue;
      const own = JSON.parse(readFileSync(join(root, name), 'utf8'));
      words[tag] = {};
      for (const sentence of said) if (typeof own[sentence] === 'string') words[tag][keyOfSentence.get(sentence)] = own[sentence];
    }
  } else {
    for (const [tag, own] of Object.entries(held)) {
      if (tag === ENGLISH) continue;
      words[tag] = {};
      for (const sentence of said) {
        const key = keyOfSentence.get(sentence);
        // A key the folder held for this very sentence keeps its words; a new sentence has none yet.
        if (held[ENGLISH]?.[key] === sentence && typeof own[key] === 'string') words[tag][key] = own[key];
      }
    }
  }
  return { words, part, owns, fromModules: old };
}

/** The old files' words, sentence → text per language (for `compare.mjs`); null when they are gone. */
export function readOld(appDir, { dir }) {
  const root = join(appDir, dir);
  if (!existsSync(root)) return null;
  const out = {};
  for (const name of readdirSync(root).sort()) {
    const tag = name.replace(/\.json$/, '');
    if (!name.endsWith('.json') || tag === 'keys' || tag === ENGLISH) continue;
    out[tag] = JSON.parse(readFileSync(join(root, name), 'utf8'));
  }
  out[ENGLISH] = Object.fromEntries(JSON.parse(readFileSync(join(root, 'keys.json'), 'utf8')).map((sentence) => [sentence, sentence]));
  return out;
}
