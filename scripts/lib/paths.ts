import { fileURLToPath } from 'node:url';

const fromRoot = (path: string) => fileURLToPath(new URL(`../../${path}`, import.meta.url));

export const PROJECT_DIRECTORY = fromRoot('');
export const PATCHES_DIRECTORY = fromRoot('patches');
export const CHAINS_DIRECTORY = fromRoot('tests/chains');
export const RELEASES_FILE = fromRoot('generated/minecraft-releases.json');
export const CACHE_DIRECTORY = fromRoot('.cache');
