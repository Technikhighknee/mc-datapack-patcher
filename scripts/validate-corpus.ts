/**
 * Migrates datapacks of other authors to the newest version and loads them on official servers.
 *
 *   npm run corpus:test                  all datapacks in tests/corpus/datapacks.json
 *   npm run corpus:test <name> [...]     some of them
 *
 * The repository only contains links and checksums. The datapacks are downloaded from where their
 * authors published them, stay in the directory `.cache` and are never uploaded.
 *
 * Every datapack is also loaded in its original version. A problem after the migration only counts
 * if the original has none with the same file, and the report does not mention it. So this finds
 * what the migration broke without noticing, and what it did not tell. Both versions also run for a
 * few seconds and have to create the same objectives, score holders, teams and boss bars. This does
 * not prove that everything behaves as before: see `npm run behavior:test`.
 *
 * Requires Java 25 or newer (set JAVA to select an executable) and MINECRAFT_EULA=true, which
 * states that you accept https://aka.ms/MinecraftEULA.
 */
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { type DatapackFiles, migrateDatapack, readArchive } from '../src/engine/index.ts';
import { explainProblems } from './lib/corpus-problems.ts';
import { loadPatches } from './lib/load-patches.ts';
import { observeWorld, runServer } from './lib/minecraft-server.ts';
import { CACHE_DIRECTORY, CORPUS_FILE } from './lib/paths.ts';
import { requireEula } from './lib/require-eula.ts';

const CONCURRENCY = 3;
const SECONDS = 5;
const LONG_SECONDS = 30;

interface CorpusEntry {
  name: string;
  /** The version whose behavior the author probably had in mind. */
  version: string;
  license: string;
  url: string;
  sha512: string;
}

requireEula();
const patches = await loadPatches();
const to = patches.patches.at(-1)!.to;
const names = process.argv.slice(2);
const corpus = JSON.parse(readFileSync(CORPUS_FILE, 'utf8')) as CorpusEntry[];
const queue = corpus.filter(({ name }) => names.length === 0 || names.includes(name));
if (queue.length === 0) {
  console.error(`tests/corpus/datapacks.json does not contain "${names.join('", "')}".`);
  process.exit(1);
}

async function download({ name, url, sha512 }: CorpusEntry): Promise<Uint8Array> {
  const directory = join(CACHE_DIRECTORY, 'datapacks');
  const path = join(directory, `${sha512.slice(0, 32)}.zip`);
  const isValid = (bytes: Uint8Array) =>
    createHash('sha512').update(bytes).digest('hex') === sha512;
  if (existsSync(path)) {
    const bytes = readFileSync(path);
    if (isValid(bytes)) return bytes;
  }
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} answered with ${response.status}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (!isValid(bytes)) throw new Error(`The download of ${name} has another checksum`);
  mkdirSync(directory, { recursive: true });
  writeFileSync(path, bytes);
  return bytes;
}

/** Tells what only one of both versions created in its world. */
async function compareWorlds(
  entry: CorpusEntry,
  original: DatapackFiles,
  migrated: DatapackFiles,
  hadProblems: boolean,
  seconds = SECONDS,
): Promise<{ differences: string[]; compared: number }> {
  const observe = (version: string, files: DatapackFiles) =>
    observeWorld({ version, datapacks: new Map([['pack', files]]) }, seconds);
  const before = await observe(entry.version, original);
  const after = await observe(to, migrated);
  const differences = Object.entries(before).flatMap(([kind, names]) => {
    const missing = names.filter((name) => !after[kind]!.includes(name));
    const added = after[kind]!.filter((name) => !names.includes(name));
    return [
      ...(missing.length > 0
        ? [`${missing.length} of ${names.length} ${kind} are missing: ${missing.join(', ')}`]
        : []),
      // Repaired files can create something that was missing in the original.
      ...(added.length > 0 && !hadProblems
        ? [`There are ${added.length} new ${kind}: ${added.join(', ')}`]
        : []),
    ];
  });
  // On a busy computer, one of both servers can be behind.
  if (differences.length > 0 && seconds === SECONDS) {
    return compareWorlds(entry, original, migrated, hadProblems, LONG_SECONDS);
  }
  return { differences, compared: Object.values(before).flat().length };
}

const rows: string[] = [];
let isSuccessful = true;

async function check(entry: CorpusEntry): Promise<void> {
  const { name, version, license } = entry;
  const files = readArchive(await download(entry));
  const { files: migrated, report } = migrateDatapack({ files, from: version, to, patches });
  const diagnostics = report.steps.flatMap((step) => step.diagnostics);
  const count = (severity: string) =>
    diagnostics.filter((diagnostic) => diagnostic.severity === severity).length;

  let result = 'the migration failed';
  let passed = false;
  if (migrated) {
    const original = await runServer({ version, datapacks: new Map([['pack', files]]) });
    const after = await runServer({ version: to, datapacks: new Map([['pack', migrated]]) });
    const unexplained = explainProblems(after.problems, original.problems, diagnostics);
    const { differences, compared } = after.hasStarted
      ? await compareWorlds(entry, files, migrated, original.problems.length > 0)
      : { differences: [], compared: 0 };
    passed = after.hasStarted && unexplained.length === 0 && differences.length === 0;
    result = after.hasStarted
      ? `${original.problems.length} problems before, ${after.problems.length} after, ${unexplained.length} unexplained, ${compared} names in the world compared`
      : 'the world did not start';
    for (const difference of differences) console.log(`  ${name}: ${difference.slice(0, 600)}`);
    for (const problem of unexplained) console.log(`  ${name}: ${problem.slice(0, 600)}`);
  }
  isSuccessful &&= passed;
  console.log(`${passed ? 'PASS' : 'FAIL'} ${name} (${version} → ${to}): ${result}`);
  rows.push(
    `| ${passed ? '✅' : '❌'} | ${name} | ${license} | ${version} | ${result} | ${count('repaired')} | ${count('warning')} | ${count('unsupported')} |`,
  );
}

await Promise.all(
  Array.from({ length: CONCURRENCY }, async () => {
    for (let entry = queue.shift(); entry; entry = queue.shift()) {
      try {
        await check(entry);
      } catch (error) {
        isSuccessful = false;
        console.log(`FAIL ${entry.name}: ${error instanceof Error ? error.message : error}`);
      }
    }
  }),
);
if (process.env.GITHUB_STEP_SUMMARY) {
  const table = [
    '| | Datapack | License | From | Official servers | Repaired | To review | Manual work |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...rows.sort(),
  ];
  appendFileSync(
    process.env.GITHUB_STEP_SUMMARY,
    `## Datapacks of other authors, migrated to ${to}\n\n${table.join('\n')}\n`,
  );
}
process.exit(isSuccessful ? 0 : 1);
