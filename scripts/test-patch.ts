/**
 * Validates all patches and runs the tests of one of them.
 *
 *   npm run patch:test 1.20.6-to-1.21
 */
import { spawnSync } from 'node:child_process';
import { listPatchDirectories } from './lib/load-patches.ts';
import { PROJECT_DIRECTORY } from './lib/paths.ts';

const patch = process.argv[2];
if (!patch || !listPatchDirectories().includes(patch)) {
  console.error(
    `Usage: npm run patch:test <patch>\n\nPatches: ${listPatchDirectories().join(', ')}`,
  );
  process.exit(1);
}

run('scripts/sync-releases.ts');
run('scripts/validate-patches.ts');
run('node_modules/vitest/vitest.mjs', 'run', 'tests/patch-fixtures.test.ts', `patches/${patch}/`);

function run(script: string, ...args: string[]): void {
  const { status } = spawnSync(process.execPath, [script, ...args], {
    cwd: PROJECT_DIRECTORY,
    stdio: 'inherit',
    env: { ...process.env, PATCH: patch },
  });
  if (status !== 0) process.exit(status ?? 1);
}
