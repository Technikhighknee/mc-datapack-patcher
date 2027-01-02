import { fileURLToPath } from 'node:url';

const fromRoot = (path: string) => fileURLToPath(new URL(`../../${path}`, import.meta.url));

export const PROJECT_DIRECTORY = fromRoot('');
export const PATCHES_DIRECTORY = fromRoot('patches');
export const CHAINS_DIRECTORY = fromRoot('tests/chains');
export const BEHAVIOR_DIRECTORY = fromRoot('tests/behavior');
/** Where to find real datapacks. They are never part of the repository. */
export const CORPUS_FILE = fromRoot('tests/corpus/datapacks.json');
export const RELEASES_FILE = fromRoot('generated/minecraft-releases.json');
/** Official data of known versions. `npm run official-data:update` adds new ones. */
export const STORED_GRAMMARS_FILE = fromRoot('data/command-grammars.json');
export const GRAMMARS_FILE = fromRoot('generated/command-grammars.json');
export const STORED_REGISTRIES_FILE = fromRoot('data/registries.json');
export const REGISTRIES_FILE = fromRoot('generated/registries.json');
/** Third-party data, see `data/schema.LICENSE.txt`. `npm run schema:update` updates it. */
export const SCHEMA_FILE = fromRoot('data/schema.json');
export const CACHE_DIRECTORY = fromRoot('.cache');
