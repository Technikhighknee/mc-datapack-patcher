import { type DataObject, type DataValue, isObject } from '../formats/data.ts';
import { compareVersions } from '../minecraft/versions.ts';
import { withNamespace } from './identifiers.ts';
import type { PatchContext } from './patch-context.ts';

/** Tags that no author wrote are in a namespace of their own. */
const NAMESPACE = 'datapack_patcher';
const LONGEST_NAME = 80;

/** Registries whose tag directories had plural names before 1.21. */
const WITH_LEGACY_DIRECTORY = ['block', 'entity_type', 'fluid', 'function', 'game_event', 'item'];

/** Creates a tag for a file or command that needs a single one, e.g. `createTag('item', ids)`. */
export type CreateTag = (registry: string, entries: readonly string[], name?: string) => string;

/**
 * Creates a tag in the datapack and returns a reference to it. Equal entries share a tag. The name
 * only depends on the entries, so upgraded datapacks that are used together do not disturb each
 * other: the game merges tags with the same name.
 */
export function createTag(
  context: PatchContext,
  registry: string,
  entries: readonly string[],
  name = describeEntries(entries),
): string {
  const path = pathOf(context, registry, `${NAMESPACE}:${name}`);
  context.writeJson(path, { values: [...entries] });
  return `#${NAMESPACE}:${name}`;
}

/** Lets the datapack define a tag that the game no longer has, and keeps what it adds itself. */
export function defineTag(
  context: PatchContext,
  registry: string,
  id: string,
  entries: readonly string[],
): void {
  const files = [`tags/${registry}`, `tags/${registry}s`]
    .flatMap((directory) => context.resources(directory))
    .filter((file) => file.id === withNamespace(id));
  if (files.length === 0) {
    context.writeJson(pathOf(context, registry, withNamespace(id)), {
      values: entries.map(withNamespace),
    });
  }
  for (const { path } of files) {
    const tag = context.readJson(path);
    if (!isObject(tag) || tag.replace === true || !Array.isArray(tag.values)) continue;
    const known = new Set(tag.values.map(idOf));
    const missing = entries.map(withNamespace).filter((entry) => !known.has(entry));
    context.writeJson(path, { ...tag, values: [...missing, ...tag.values] });
  }
}

function idOf(entry: DataValue): string {
  const id = isObject(entry) ? (entry as DataObject).id : entry;
  return typeof id === 'string' ? withNamespace(id) : '';
}

function pathOf(context: PatchContext, registry: string, id: string): string {
  const [namespace, name] = id.split(':');
  const isLegacy =
    WITH_LEGACY_DIRECTORY.includes(registry) && compareVersions(context.versions.to, '1.21') < 0;
  return `data/${namespace}/tags/${registry}${isLegacy ? 's' : ''}/${name}.json`;
}

/** `#minecraft:planks` and `minecraft:stick` become `planks_or_stick`. */
function describeEntries(entries: readonly string[]): string {
  const parts = entries.map((entry) =>
    entry.replace(/^#/, 'any_').replace('minecraft:', '').replace(/[:/]/g, '_'),
  );
  const name = parts.join('_or_');
  const isAmbiguous = entries.some((entry) => /[:/]/.test(entry.replace('minecraft:', '')));
  if (name.length <= LONGEST_NAME && !isAmbiguous) return name;
  return `${name.slice(0, LONGEST_NAME)}_${checksum(entries.join())}`;
}

/** A short FNV-1a hash, which is the same everywhere. */
export function checksum(text: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index++) {
    hash = Math.imul(hash ^ text.charCodeAt(index), 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}
