/**
 * Loads migrated fixtures with the official Minecraft servers.
 *
 *   npm run patch:server-test                      all patches and complete migration chains
 *   npm run patch:server-test 1.20.6-to-1.21       a single patch
 *
 * Fixtures are loaded by the source version before and by the target version after the migration.
 * Fixtures with unsupported constructs or expected failures are skipped. A successful run proves
 * that the game loads the files, not that they behave identically.
 *
 * Requires Java 25 or newer (set JAVA to select an executable) and MINECRAFT_EULA=true, which
 * states that you accept https://aka.ms/MinecraftEULA.
 */
import { type AddressInfo, createServer } from 'node:net';
import { type DatapackFiles, migrateDatapack } from '../src/engine/index.ts';
import { loadChains } from './lib/chains.ts';
import { loadFixtures } from './lib/fixtures.ts';
import { loadPatches } from './lib/load-patches.ts';
import { runServer } from './lib/minecraft-server.ts';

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

function addMigration(name: string, files: DatapackFiles, from: string, to: string): void {
  const migrated = migrateDatapack({ files, from, to, patches });
  if (migrated.report.outcome !== 'completed') return;
  addDatapack(from, `${name}-before`, files);
  addDatapack(to, `${name}-after`, migrated.files!);
}

function addDatapack(version: string, name: string, files: DatapackFiles): void {
  const datapacks = datapacksByVersion.get(version) ?? new Map<string, DatapackFiles>();
  datapacks.set(name, files);
  datapacksByVersion.set(version, datapacks);
}

for (const patch of patches.patches) {
  if (selected && patch.id !== selected) continue;
  for (const { name, input } of loadFixtures(patch)) {
    addMigration(`${patch.id}-${name}`, input, patch.from, patch.to);
  }
}
if (!selected) {
  for (const { name, from, to, input } of loadChains()) addMigration(name, input, from, to);
}

const queue = [...datapacksByVersion].map(([version, datapacks]) => ({ version, datapacks }));
let hasFailed = false;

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
    const { hasStarted, problems } = await runServer({ ...run, port: await findFreePort() });
    const isSuccessful = hasStarted && problems.length === 0;
    hasFailed ||= !isSuccessful;
    console.log(
      `${isSuccessful ? 'PASS' : 'FAIL'} ${run.version} (${run.datapacks.size} datapacks)`,
    );
    if (!hasStarted) console.log('  The server did not start.');
    for (const problem of problems) console.log(`  ${problem}`);
  }
}

await Promise.all(Array.from({ length: CONCURRENCY }, work));
process.exit(hasFailed ? 1 : 0);
