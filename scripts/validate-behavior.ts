/**
 * Runs datapacks before and after their migration and compares what happens in the game.
 *
 *   npm run behavior:test                all cases in tests/behavior
 *   npm run behavior:test loot_tables    a single case
 *
 * Every case writes its observations into the storage `behavior:result`. They have to be the same
 * in the original version and in every version after the migration. Nobody plays on the servers, so
 * this cannot cover what only players can do.
 *
 * Requires Java 25 or newer (set JAVA to select an executable) and MINECRAFT_EULA=true, which
 * states that you accept https://aka.ms/MinecraftEULA.
 */
import { appendFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { type DatapackFiles, migrateDatapack } from '../src/engine/index.ts';
import { tryParseSnbt } from '../src/patch-api/command-argument.ts';
import { stringifySnbt } from '../src/patch-api/index.ts';
import { type BehaviorCase, loadBehaviorCases } from './lib/behavior-cases.ts';
import { loadPatches } from './lib/load-patches.ts';
import { observeStorage } from './lib/minecraft-server.ts';
import { requireEula } from './lib/require-eula.ts';

const CONCURRENCY = 3;
const STORAGE = 'behavior:result';

requireEula();
const patches = await loadPatches();
const newest = patches.patches.at(-1)!.to;
const formatOf = (version: string) =>
  patches.patches.find(({ from }) => from === version)!.packFormat.from;
const selected = process.argv[2];
const cases = loadBehaviorCases(formatOf).filter(({ name }) => !selected || name === selected);
if (cases.length === 0) {
  console.error(`There is no case named "${selected}" in tests/behavior.`);
  process.exit(1);
}

interface Observation {
  version: string;
  result: unknown;
  text: string;
  problems: readonly string[];
}

async function observe(
  { name, seconds }: BehaviorCase,
  version: string,
  files: DatapackFiles,
): Promise<Observation> {
  const datapacks = new Map([[name, files]]);
  const { content, problems } = await observeStorage({ version, datapacks }, STORAGE, seconds);
  const result = content === undefined ? undefined : tryParseSnbt(content);
  return {
    version,
    result,
    text: result === undefined ? 'nothing' : stringifySnbt(result),
    problems,
  };
}

const lines: string[] = [];
let isSuccessful = true;

async function check(test: BehaviorCase): Promise<void> {
  const { name, description, from, via, input } = test;
  const before = await observe(test, from, input);
  const targets = [...new Set([...via, newest])];
  const report = (passed: boolean, details: string) => {
    isSuccessful &&= passed;
    console.log(`${passed ? 'PASS' : 'FAIL'} ${name}: ${details}`);
    lines.push(`| ${passed ? '✅' : '❌'} | ${name} | ${description} | ${details} |`);
  };
  if (before.result === undefined || before.problems.length > 0) {
    report(false, `the original does not work in ${from}: ${before.problems[0] ?? 'no result'}`);
    return;
  }
  for (const version of targets) {
    const { files } = migrateDatapack({ files: input, from, to: version, patches });
    if (!files) {
      report(false, `${from} → ${version}: the migration failed`);
      continue;
    }
    const after = await observe(test, version, files);
    const isSame = isDeepStrictEqual(after.result, before.result);
    report(
      isSame && after.problems.length === 0,
      `${from} → ${version}${isSame ? '' : `: expected ${before.text}, got ${after.text}`}${after.problems.length > 0 ? `: ${after.problems[0]}` : ''}`,
    );
  }
}

const queue = [...cases];
await Promise.all(
  Array.from({ length: CONCURRENCY }, async () => {
    for (let test = queue.shift(); test; test = queue.shift()) await check(test);
  }),
);
if (process.env.GITHUB_STEP_SUMMARY) {
  const table = ['| | Case | What it observes | Versions |', '| --- | --- | --- | --- |', ...lines];
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Behavior\n\n${table.join('\n')}\n`);
}
process.exit(isSuccessful ? 0 : 1);
