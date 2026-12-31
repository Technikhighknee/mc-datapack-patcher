import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { PatchCollection } from '../../src/engine/index.ts';
import { PATCHES_DIRECTORY } from './paths.ts';

/** Names of all patch directories. A directory is all it takes to register a patch. */
export function listPatchDirectories(): string[] {
  return readdirSync(PATCHES_DIRECTORY, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

/** Loads the patches from disk, as `src/app/patches.ts` does for the website. */
export async function loadPatches(): Promise<PatchCollection> {
  const definitions: Record<string, unknown> = {};
  for (const directory of listPatchDirectories()) {
    const file = join(PATCHES_DIRECTORY, directory, 'patch.ts');
    if (!existsSync(file)) throw new Error(`patches/${directory} has no patch.ts`);
    const module = (await import(/* @vite-ignore */ pathToFileURL(file).href)) as {
      default?: unknown;
    };
    definitions[directory] = module.default;
  }
  return PatchCollection.fromDirectories(definitions);
}
