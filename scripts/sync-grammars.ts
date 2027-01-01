/**
 * Writes the command grammars of all releases to `generated/`. Grammars that are not stored in
 * `data/` yet, such as that of a release from today, are generated from the official server.
 *
 *   npm run grammars:update     also stores the new grammars in `data/`
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { GrammarData } from '../src/formats/grammar/command-grammar.ts';
import { addGrammars, renderGrammars } from './lib/command-grammars.ts';
import { generateCommandTree } from './lib/data-generator.ts';
import { loadReleases } from './lib/load-releases.ts';
import { GRAMMARS_FILE, STORED_GRAMMARS_FILE } from './lib/paths.ts';

const read = (path: string) => JSON.parse(readFileSync(path, 'utf8')) as GrammarData;

let grammars = read(STORED_GRAMMARS_FILE);
if (existsSync(GRAMMARS_FILE)) {
  const generated = read(GRAMMARS_FILE);
  const isNewer = Object.keys(grammars.versions).every((version) => version in generated.versions);
  if (isNewer) grammars = generated;
}

const missing = loadReleases().filter(({ id }) => !(id in grammars.versions));
for (const { id } of missing) {
  try {
    grammars = addGrammars(grammars, new Map([[id, await generateCommandTree(id)]]));
    console.log(`Generated the command grammar of Minecraft ${id}`);
  } catch (error) {
    // Migrations still work without it, but commands for this version are not verified.
    console.warn(
      `The command grammar of Minecraft ${id} is missing. Install Java or set JAVA to generate it. ${(error as Error).message.split('\n')[0]}`,
    );
  }
}

mkdirSync(dirname(GRAMMARS_FILE), { recursive: true });
writeFileSync(GRAMMARS_FILE, renderGrammars(grammars));
if (process.argv.includes('--store')) writeFileSync(STORED_GRAMMARS_FILE, renderGrammars(grammars));
