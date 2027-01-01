import { fileURLToPath } from 'node:url';

const fromRoot = (path: string) => fileURLToPath(new URL(`../../${path}`, import.meta.url));

export const PROJECT_DIRECTORY = fromRoot('');
export const PATCHES_DIRECTORY = fromRoot('patches');
export const CHAINS_DIRECTORY = fromRoot('tests/chains');
export const RELEASES_FILE = fromRoot('generated/minecraft-releases.json');
/** The command grammars of known versions. `npm run grammars:update` adds new ones. */
export const STORED_GRAMMARS_FILE = fromRoot('data/command-grammars.json');
export const GRAMMARS_FILE = fromRoot('generated/command-grammars.json');
export const CACHE_DIRECTORY = fromRoot('.cache');
