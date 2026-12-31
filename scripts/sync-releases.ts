/**
 * Writes the list of stable Minecraft releases to `generated/`. It is fetched instead of being
 * committed so that nobody has to maintain it.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { Release } from '../src/engine/patches/coverage.ts';
import { fetchManifest } from './lib/official-versions.ts';
import { RELEASES_FILE } from './lib/paths.ts';

/** Datapacks were introduced in Minecraft 1.13. */
const FIRST_DATAPACK_RELEASE = '1.13';

try {
  const releases = (await fetchManifest())
    .filter((version) => version.type === 'release')
    .map(({ id, releaseTime }): Release => ({ id, releaseTime }))
    .sort((left, right) => Date.parse(left.releaseTime) - Date.parse(right.releaseTime));
  const first = releases.findIndex((release) => release.id === FIRST_DATAPACK_RELEASE);
  if (first < 0) throw new Error(`The manifest does not contain ${FIRST_DATAPACK_RELEASE}`);
  mkdirSync(dirname(RELEASES_FILE), { recursive: true });
  writeFileSync(RELEASES_FILE, `${JSON.stringify(releases.slice(first), null, 2)}\n`);
  console.log(`Minecraft releases: ${releases.length - first}, latest ${releases.at(-1)!.id}`);
} catch (error) {
  // Working offline is fine as long as an earlier list exists. CI always starts without one.
  if (!existsSync(RELEASES_FILE)) throw error;
  console.warn(`Using the previously downloaded release list: ${(error as Error).message}`);
}
