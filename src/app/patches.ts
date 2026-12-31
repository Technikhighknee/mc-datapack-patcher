import { PatchCollection } from '../engine/index.ts';

const PATCH_PATH = /\/patches\/([^/]+)\/patch\.ts$/;

/** Every directory in `patches/` is discovered at build time. There is no list to maintain. */
const modules = import.meta.glob<unknown>('/patches/*/patch.ts', {
  eager: true,
  import: 'default',
});

export const patches = PatchCollection.fromDirectories(
  Object.fromEntries(
    Object.entries(modules).map(([path, definition]) => [PATCH_PATH.exec(path)![1]!, definition]),
  ),
);
