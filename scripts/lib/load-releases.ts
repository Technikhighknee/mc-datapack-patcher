import { readFileSync } from 'node:fs';
import type { Release } from '../../src/engine/patches/coverage.ts';
import { RELEASES_FILE } from './paths.ts';

/** Reads the releases written by `npm run releases`, oldest first. */
export function loadReleases(): Release[] {
  return JSON.parse(readFileSync(RELEASES_FILE, 'utf8')) as Release[];
}
