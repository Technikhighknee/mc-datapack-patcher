/**
 * Writes what the official data generator knows about all releases to `generated/`: the command
 * grammars and the registries. Versions that are not stored in `data/` yet, such as a release from
 * today, are generated from the official server.
 *
 *   npm run official-data:update     also stores the new versions in `data/`
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { GrammarData } from '../src/formats/grammar/command-grammar.ts';
import type { RegistryData } from '../src/minecraft/registry-data.ts';
import { compareVersions } from '../src/minecraft/versions.ts';
import { addGrammars, renderGrammars } from './lib/command-grammars.ts';
import { withOfficialData } from './lib/data-generator.ts';
import { loadReleases } from './lib/load-releases.ts';
import {
  GRAMMARS_FILE,
  REGISTRIES_FILE,
  STORED_GRAMMARS_FILE,
  STORED_REGISTRIES_FILE,
} from './lib/paths.ts';
import {
  addRegistries,
  findRemovedTags,
  readRegistries,
  readTags,
  renderRegistries,
} from './lib/registry-data.ts';

const read = <T>(path: string) => JSON.parse(readFileSync(path, 'utf8')) as T;

/** Prefers the generated file if it already contains versions that are not stored. */
function readLatest<T>(stored: string, generated: string, versionsOf: (data: T) => string[]): T {
  const data = read<T>(stored);
  if (!existsSync(generated)) return data;
  const latest = read<T>(generated);
  const known = new Set(versionsOf(latest));
  const isComplete = versionsOf(data).every((version) => known.has(version));
  return isComplete && known.size > versionsOf(data).length ? latest : data;
}

let grammars = readLatest<GrammarData>(STORED_GRAMMARS_FILE, GRAMMARS_FILE, ({ versions }) =>
  Object.keys(versions),
);
let registries = readLatest<RegistryData>(
  STORED_REGISTRIES_FILE,
  REGISTRIES_FILE,
  ({ versions }) => versions,
);

const missing = loadReleases().filter(
  ({ id }) => !(id in grammars.versions) || !registries.versions.includes(id),
);
for (const { id } of missing) {
  let removed: { previous: string; tags: Record<string, string[]> } | undefined;
  try {
    await withOfficialData(id, (output) => {
      const commands = read<unknown>(join(output, 'reports', 'commands.json'));
      const content = readRegistries(id, output);
      grammars = addGrammars(grammars, new Map([[id, commands]]));
      const previous = registries.versions.findLast((other) => compareVersions(other, id) < 0);
      const tags = previous ? findRemovedTags(registries, previous, content) : {};
      if (previous && Object.keys(tags).length > 0) removed = { previous, tags };
      registries = addRegistries(registries, new Map([[id, content]]));
    });
    if (removed) {
      const { previous, tags } = removed;
      await withOfficialData(previous, (output) => {
        registries.removedTags[id] = readTags(output, tags);
      });
    }
    console.log(`Generated the official data of Minecraft ${id}`);
  } catch (error) {
    // Migrations still work without it, but the results for this version are not verified.
    console.warn(
      `The official data of Minecraft ${id} is missing. Install Java or set JAVA to generate it. ${(error as Error).message.split('\n')[0]}`,
    );
  }
}

const write = (path: string, text: string) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
};
write(GRAMMARS_FILE, renderGrammars(grammars));
write(REGISTRIES_FILE, renderRegistries(registries));
if (process.argv.includes('--store')) {
  write(STORED_GRAMMARS_FILE, renderGrammars(grammars));
  write(STORED_REGISTRIES_FILE, renderRegistries(registries));
}
