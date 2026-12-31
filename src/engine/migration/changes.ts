import type { DatapackFiles } from '../datapack-files.ts';

export type FileChange =
  | { kind: 'added'; path: string }
  | { kind: 'removed'; path: string }
  | { kind: 'modified'; path: string }
  | { kind: 'moved'; path: string; previousPath: string; isModified: boolean };

/** Maps every current path to the path it had originally, or undefined for new files. */
export type Origins = ReadonlyMap<string, string | undefined>;

export function findChanges(
  before: DatapackFiles,
  after: DatapackFiles,
  origins: Origins,
): FileChange[] {
  const changes: FileChange[] = [];
  const kept = new Set<string>();
  for (const [path, content] of after) {
    const previousPath = origins.get(path);
    const previous = previousPath === undefined ? undefined : before.get(previousPath);
    if (previousPath === undefined || !previous) {
      changes.push({ kind: 'added', path });
      continue;
    }
    kept.add(previousPath);
    const isModified = !isSameContent(previous, content);
    if (previousPath !== path) changes.push({ kind: 'moved', path, previousPath, isModified });
    else if (isModified) changes.push({ kind: 'modified', path });
  }
  for (const path of before.keys()) {
    if (!kept.has(path)) changes.push({ kind: 'removed', path });
  }
  return changes.sort((left, right) => (left.path < right.path ? -1 : 1));
}

/** Combines the origins of two consecutive patches. */
export function composeOrigins(first: Origins, second: Origins): Map<string, string | undefined> {
  return new Map(
    [...second].map(([path, origin]) => [
      path,
      origin === undefined ? undefined : first.get(origin),
    ]),
  );
}

export function isSameContent(left: Uint8Array, right: Uint8Array): boolean {
  if (left === right) return true;
  return left.length === right.length && left.every((byte, index) => byte === right[index]);
}
