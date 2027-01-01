import { registriesOf } from '../../minecraft/official-registries.ts';
import type { RemovedTags } from '../../minecraft/registry-data.ts';
import { applyChanges, reference } from '../../patch-api/changes/change.ts';
import type { PatchContext } from '../../patch-api/patch-context.ts';

/**
 * Lets the datapack define vanilla tags that it still uses although the version removed them. The
 * context contains the result of a patch, which may already have replaced a tag by its successor.
 */
export function defineRemovedTags(context: PatchContext, version: string): void {
  const removed = registriesOf(version)?.removedTags ?? {};
  const changes = Object.entries(removed)
    .filter(([directory]) => registriesOf(version)?.isExtensible(directory))
    .map(([directory, tags]) => ({
      title: `Vanilla tags in \`${directory}\` were removed`,
      at: reference(directory),
      define: resolveRemovedTags(tags),
    }));
  const names = changes.flatMap(({ define }) => Object.keys(define));
  if (names.length === 0 || !isMentioned(context, names)) return;
  applyChanges(changes).apply(context);
}

/** Removed tags can contain each other. */
function resolveRemovedTags(tags: RemovedTags[string]): RemovedTags[string] {
  const resolve = (entries: readonly string[]): string[] =>
    entries.flatMap((entry) => {
      const nested = tags[entry.replace(/^#(?:minecraft:)?/, '')];
      return entry.startsWith('#') && nested ? resolve(nested) : [entry];
    });
  return Object.fromEntries(
    Object.entries(tags).map(([name, entries]) => [name, resolve(entries)]),
  );
}

/** Most datapacks use none of these tags, and following all references takes time. */
function isMentioned(context: PatchContext, names: readonly string[]): boolean {
  const pattern = new RegExp(`(?<![a-z0-9_./-])(?:${names.join('|')})(?![a-z0-9_./-])`);
  return context
    .resources()
    .some(
      ({ path }) => /\.(?:json|mcfunction)$/.test(path) && pattern.test(context.readText(path)),
    );
}
