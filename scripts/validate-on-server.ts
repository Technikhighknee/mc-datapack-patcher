/**
 * Loads migrated fixtures with the official Minecraft servers.
 *
 *   npm run patch:server-test                      all patches and complete migration chains
 *   npm run patch:server-test 1.20.6-to-1.21       a single patch
 *
 * Fixtures are loaded by the source version before and by the target version after the migration.
 * Fixtures that document unsupported constructs or failures are skipped and listed with the reason.
 * Any other case that cannot be migrated completely is an error. A successful run proves that the
 * game loads the files, not that they behave identically.
 *
 * Requires Java 25 or newer (set JAVA to select an executable) and MINECRAFT_EULA=true, which
 * states that you accept https://aka.ms/MinecraftEULA.
 */
import { appendFileSync } from 'node:fs';
import { type AddressInfo, createServer } from 'node:net';
import { type DatapackFiles, type MigrationReport, migrateDatapack } from '../src/engine/index.ts';
import { loadChains } from './lib/chains.ts';
import { loadFixtures } from './lib/fixtures.ts';
import { loadPatches } from './lib/load-patches.ts';
import { runServer } from './lib/minecraft-server.ts';
import {
  isAccepted,
  type ServerOutcome,
  summarizeValidation,
  type ValidationCase,
} from './lib/validation-summary.ts';

const CONCURRENCY = 3;

if (process.env.MINECRAFT_EULA !== 'true') {
  console.error(
    'Running Minecraft servers requires accepting https://aka.ms/MinecraftEULA. Set MINECRAFT_EULA=true to accept it.',
  );
  process.exit(1);
}

const patches = await loadPatches();
const selected = process.argv[2];
if (selected && !patches.patches.some((patch) => patch.id === selected)) {
  console.error(`There is no patch named "${selected}".`);
  process.exit(1);
}

const datapacksByVersion = new Map<string, Map<string, DatapackFiles>>();
const cases: ValidationCase[] = [];

function addMigration(
  name: string,
  files: DatapackFiles,
  { from, to, mayBeIncomplete }: { from: string; to: string; mayBeIncomplete: boolean },
): void {
  const migrated = migrateDatapack({ files, from, to, patches });
  if (['needs-attention', 'failed'].includes(migrated.report.outcome)) {
    const reason = describeIncompleteness(migrated.report);
    cases.push({ name, from, to, skipped: { reason, isExpected: mayBeIncomplete } });
    return;
  }
  cases.push({ name, from, to });
  addDatapack(from, `${name}-before`, files);
  addDatapack(to, `${name}-after`, migrated.files!);
}

function describeIncompleteness({ outcome, steps }: MigrationReport): string {
  const severity = outcome === 'failed' ? 'error' : 'unsupported';
  const messages = steps.flatMap(({ diagnostics }) =>
    diagnostics.filter((entry) => entry.severity === severity).map(({ message }) => message),
  );
  const others = messages.length > 1 ? ` (and ${messages.length - 1} more)` : '';
  return `${outcome}. ${messages[0] ?? 'No reason was reported.'}${others}`;
}

function addDatapack(version: string, name: string, files: DatapackFiles): void {
  const datapacks = datapacksByVersion.get(version) ?? new Map<string, DatapackFiles>();
  datapacks.set(name, files);
  datapacksByVersion.set(version, datapacks);
}

for (const patch of patches.patches) {
  if (selected && patch.id !== selected) continue;
  for (const { name, input, expected, diagnostics } of loadFixtures(patch)) {
    const mayBeIncomplete =
      expected === undefined || diagnostics.some(({ severity }) => severity === 'unsupported');
    addMigration(`${patch.id}-${name}`, input, { from: patch.from, to: patch.to, mayBeIncomplete });
  }
}
if (!selected) {
  for (const { name, from, to, input } of loadChains()) {
    addMigration(name, input, { from, to, mayBeIncomplete: false });
  }
}

const queue = [...datapacksByVersion].map(([version, datapacks]) => ({ version, datapacks }));
const outcomes: ServerOutcome[] = [];

function findFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as AddressInfo;
      server.close(() => resolve(port));
    });
  });
}

async function work(): Promise<void> {
  for (let run = queue.shift(); run; run = queue.shift()) {
    const result = await runServer({ ...run, port: await findFreePort() });
    const outcome = { version: run.version, datapacks: [...run.datapacks.keys()], ...result };
    outcomes.push(outcome);
    console.log(
      `${isAccepted(outcome) ? 'PASS' : 'FAIL'} ${run.version} (${run.datapacks.size} datapacks)`,
    );
  }
}

await Promise.all(Array.from({ length: CONCURRENCY }, work));
const { isSuccessful, markdown } = summarizeValidation(cases, outcomes);
console.log(`\n${markdown}`);
// GitHub shows this file on the page of the workflow run.
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown);
process.exit(isSuccessful ? 0 : 1);
