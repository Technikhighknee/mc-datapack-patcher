/**
 * Validates all patch packages and reports which transitions are missing.
 *
 *   npm run patch:validate
 *   npm run patch:validate -- --official    also compares pack formats with the official servers
 */
import { appendFileSync, existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { formatPackFormat, type Patch, type PatchCollection } from '../src/engine/index.ts';
import { findGapsToLatest, findReleaseProblems } from '../src/engine/patches/coverage.ts';
import { InvalidPatchCollectionError } from '../src/engine/patches/patch-collection.ts';
import { schemaOf } from '../src/minecraft/schema/official-schema.ts';
import { loadFixtures } from './lib/fixtures.ts';
import { loadPatches } from './lib/load-patches.ts';
import { loadReleases } from './lib/load-releases.ts';
import { fetchOfficialPackFormat } from './lib/official-versions.ts';
import { PATCHES_DIRECTORY } from './lib/paths.ts';

try {
  const patches = await loadPatches();
  const releases = loadReleases();
  const problems = [
    ...findReleaseProblems(patches, releases),
    ...patches.patches.flatMap(findPackageProblems),
    ...(process.argv.includes('--official') ? await findFormatProblems(patches) : []),
  ];
  if (problems.length > 0) throw new InvalidPatchCollectionError(problems);

  console.log(`${patches.patches.length} patches are valid.`);
  const gaps = findGapsToLatest(patches, releases).map(({ from, to }) => `${from.id} → ${to.id}`);
  const coverage =
    gaps.length === 0
      ? `Every release from ${patches.versions[0]} to ${releases.at(-1)!.id} is covered.`
      : `Missing transitions to reach ${releases.at(-1)!.id}: ${gaps.join(', ')}`;
  console.log(coverage);
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, renderSummary(patches, coverage));
  }
} catch (error) {
  if (!(error instanceof InvalidPatchCollectionError)) throw error;
  console.error(error.message);
  process.exit(1);
}

function findPackageProblems(patch: Patch): string[] {
  const problems = findImportProblems(patch.id);
  if (patch.operations.length > 0 && loadFixtures(patch).length === 0) {
    problems.push(`${patch.id}: add at least one fixture in patches/${patch.id}/fixtures`);
  }
  problems.push(...findUnknownTypes(patch));
  return problems;
}

/** A change of a type that the source version does not use would never have an effect. */
function findUnknownTypes({ id, from, operations }: Patch): string[] {
  const names = operations.flatMap(({ types }) => types ?? []);
  if (names.length === 0) return [];
  const known = schemaOf(from).typeNames();
  return names
    .filter((name) => !known.has(name))
    .map(
      (name) => `${id}: the type ${name} does not exist in Minecraft ${from}. See data/schema.json`,
    );
}

/** Patches stay independent of the engine by importing only the patch API and their own files. */
function findImportProblems(id: string): string[] {
  const directory = join(PATCHES_DIRECTORY, id);
  return readdirSync(directory)
    .filter((file) => file.endsWith('.ts') && existsSync(join(directory, file)))
    .flatMap((file) => {
      const source = readFileSync(join(directory, file), 'utf8');
      const isTest = file.endsWith('.test.ts');
      return [...source.matchAll(/(?<!['"\w.])(?:from|import)\s*\(?\s*'([^']+)'/g)]
        .map((match) => match[1]!)
        .filter((path) => path !== '#patch-api' && !path.startsWith('./'))
        .filter((path) => !(isTest && path === 'vitest'))
        .map((path) => `${id}/${file}: import from '#patch-api' instead of '${path}'`);
    });
}

async function findFormatProblems(patches: PatchCollection): Promise<string[]> {
  const problems = await Promise.all(
    patches.versions.map(async (version) => {
      const official = formatPackFormat(await fetchOfficialPackFormat(version));
      const declared = formatPackFormat(patches.packFormatOf(version)!);
      return official === declared
        ? []
        : [
            `Minecraft ${version} uses data pack format ${official}, but the patches say ${declared}`,
          ];
    }),
  );
  return problems.flat();
}

function renderSummary(patches: PatchCollection, coverage: string): string {
  const rows = patches.patches.map(
    ({ from, to, compatibility }) => `| ${from} → ${to} | ${compatibility} |`,
  );
  return `## Migration coverage\n\n${coverage}\n\n| Transition | Compatibility |\n| --- | --- |\n${rows.join('\n')}\n`;
}
