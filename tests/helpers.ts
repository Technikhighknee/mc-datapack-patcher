import { PatchCollection } from '../src/engine/index.ts';
import {
  definePatch,
  defineUnchangedTransition,
  type Operation,
  type PackFormat,
} from '../src/patch-api/index.ts';

const sources = [{ title: 'Source', url: 'https://example.com' }];

/** Creates a datapack from text or JSON. Adds `pack.mcmeta` unless it is given. */
export function createPack(
  files: Record<string, unknown>,
  format: PackFormat = 1,
): Map<string, Uint8Array> {
  const all = { 'pack.mcmeta': { pack: { pack_format: format, description: '' } }, ...files };
  return new Map(
    Object.entries(all).map(([path, content]) => [
      path,
      new TextEncoder().encode(typeof content === 'string' ? content : JSON.stringify(content)),
    ]),
  );
}

export function textOf(files: ReadonlyMap<string, Uint8Array> | undefined, path: string): string {
  return new TextDecoder().decode(files?.get(path));
}

export function testPatch(from: PackFormat, to: PackFormat, ...operations: Operation[]) {
  return operations.length === 0
    ? defineUnchangedTransition({
        summary: 'Unchanged',
        packFormat: { from, to },
        sources,
        evidence: 'Test',
      })
    : definePatch({
        summary: 'Test',
        packFormat: { from, to },
        compatibility: 'verified',
        sources,
        limitations: [],
        operations,
      });
}

/** Runs operations as a single patch from version `a` to `b`. */
export function singlePatch(...operations: Operation[]): PatchCollection {
  return PatchCollection.fromDirectories({ 'a-to-b': testPatch(1, 2, ...operations) });
}
