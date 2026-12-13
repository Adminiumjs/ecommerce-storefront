// SPDX-License-Identifier: AGPL-3.0-only
/**
 * WRITES THE REVIEWS MODULE'S `HASHES` (plan 91): one line per file, its SHA-256 and its name, sorted.
 *
 *   node scripts/reviews-module-hash.mjs           write src/reviews-module/HASHES
 *   node scripts/reviews-module-hash.mjs --check   write nothing; exit 1 when a file differs from it
 *
 * Run only in the master (the Online Shop's repo), after changing the module; then copy the folder whole into
 * each app. An app's copy is the same as the master when its `HASHES` is the same file: its tests hold its copy to it.
 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = fileURLToPath(new URL('../src/reviews-module/', import.meta.url));

export function hashes(dir = DIR) {
  return readdirSync(dir)
    .filter((name) => name !== 'HASHES')
    .sort()
    .map((name) => `${createHash('sha256').update(readFileSync(join(dir, name))).digest('hex')}  ${name}`)
    .join('\n') + '\n';
}

const want = hashes();
if (process.argv.includes('--check')) {
  const have = readFileSync(join(DIR, 'HASHES'), 'utf8');
  if (have !== want) {
    console.error('src/reviews-module/ differs from its HASHES: change the master and run node scripts/reviews-module-hash.mjs');
    process.exit(1);
  }
} else {
  writeFileSync(join(DIR, 'HASHES'), want);
}
