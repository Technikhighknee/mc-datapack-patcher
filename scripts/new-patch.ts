/**
 * Creates a patch package for a missing transition. Everything that is officially known, such as
 * the target version and the pack formats, is filled in automatically.
 *
 *   npm run patch:new                 the first missing transition
 *   npm run patch:new -- 1.21.4       the transition that starts at 1.21.4
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isSameFormat } from '../src/engine/pack-metadata.ts';
import { findGapsToLatest } from '../src/engine/patches/coverage.ts';
import type { PackFormat } from '../src/patch-api/index.ts';
import { loadPatches } from './lib/load-patches.ts';
import { loadReleases } from './lib/load-releases.ts';
import { fetchOfficialPackFormat, findPatchNotesUrl } from './lib/official-versions.ts';
import { PATCHES_DIRECTORY } from './lib/paths.ts';
import './sync-releases.ts';

const releases = loadReleases();
const from = process.argv[2] ?? findGapsToLatest(await loadPatches(), releases)[0]?.from.id;
if (!from) fail('All transitions are covered. There is nothing to contribute right now.');
const index = releases.findIndex((release) => release.id === from);
if (index < 0) fail(`${from} is not a stable Minecraft release.`);
const to = releases[index + 1]?.id;
if (!to) fail(`${from} is the latest release.`);

const id = `${from}-to-${to}`;
const directory = join(PATCHES_DIRECTORY, id);
if (existsSync(directory)) fail(`patches/${id} already exists.`);

const [source, target, notes] = await Promise.all([
  fetchOfficialPackFormat(from),
  fetchOfficialPackFormat(to),
  findPatchNotesUrl(to),
]);
write('patch.ts', renderPatch(source, target, notes));
write('fixtures/example/input/data/example/function/main.mcfunction', 'say Replace this example\n');
write(
  'fixtures/example/expected/data/example/function/main.mcfunction',
  'say Replace this example\n',
);

console.log(`Created patches/${id}`);
console.log(`Data pack format: ${JSON.stringify(source)} to ${JSON.stringify(target)}`);
if (isSameFormat(source, target)) {
  console.log(
    'The format did not change. That alone does not prove compatibility, so check the patch notes.',
  );
}
console.log(`Next: read CONTRIBUTING.md, then run "npm run patch:test ${id}".`);

function write(path: string, content: string): void {
  const file = join(directory, path);
  mkdirSync(join(file, '..'), { recursive: true });
  writeFileSync(file, content);
}

function renderPatch(formatFrom: PackFormat, formatTo: PackFormat, notesUrl: string): string {
  return `import { definePatch, renameDirectories } from '#patch-api';

export default definePatch({
  summary: 'TODO: Describe the relevant changes in one sentence.',
  packFormat: { from: ${JSON.stringify(formatFrom)}, to: ${JSON.stringify(formatTo)} },
  // Use 'verified' only if every documented breaking change is migrated or reported.
  compatibility: 'partial',
  sources: [
    {
      title: 'Minecraft: Java Edition ${to} patch notes (Mojang)',
      url: '${notesUrl}',
    },
  ],
  limitations: ['TODO: List what this patch does not migrate.'],
  operations: [
    // TODO: Replace this example. See docs/patch-api.md for all operations.
    renameDirectories({ old_name: 'new_name' }),
  ],
});
`;
}

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}
