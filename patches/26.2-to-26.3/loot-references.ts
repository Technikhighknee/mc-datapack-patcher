import { customOperation, type DataValue, isObject, isSameId, withNamespace } from '#patch-api';

type Registry = 'item_modifier' | 'loot_table' | 'predicate';

interface LootFile {
  registry: Registry;
  id: string;
  path: string;
  /** Keys of the referenced files. */
  references: Set<string>;
}

/** Properties that contain predicates or item modifiers, or their identifiers. */
const REGISTRY_BY_PROPERTY: Record<string, Registry> = {
  condition: 'predicate',
  term: 'predicate',
  terms: 'predicate',
  functions: 'item_modifier',
  modifier: 'item_modifier',
  on_fail: 'item_modifier',
  on_pass: 'item_modifier',
};

/**
 * 26.2 only logged a warning about such references, but the data was still loaded. 26.3 refuses
 * to load the world. This runs after the conversion, so it only has to know the new format.
 */
export const reportInvalidLootReferences = customOperation(
  'Report recursive and missing references between loot tables, predicates and item modifiers',
  (context) => {
    const files = new Map<string, LootFile>();
    for (const registry of ['loot_table', 'predicate', 'item_modifier'] as const) {
      for (const { id, path } of context.resources(registry)) {
        const references = new Set<string>();
        collectReferences(context.readJson(path) ?? {}, undefined, references);
        files.set(keyOf(registry, id), { registry, id, path, references });
      }
    }
    for (const [key, file] of files) {
      const report = context.reportAt(file.path);
      if (isReachable(key, file, files)) {
        report.unsupported(
          `This file refers to itself, directly or through other files. The game no longer loads worlds with such a datapack. Remove the reference that leads back to \`${file.id}\`.`,
        );
      }
      for (const reference of file.references) {
        // Vanilla files are not part of the datapack, but usually exist.
        if (files.has(reference) || reference.includes(' minecraft:')) continue;
        const [registry, id] = reference.split(' ');
        report.warning(
          `The datapack does not contain the ${registry!.replace('_', ' ')} \`${id}\` that is used here. The game no longer loads worlds with missing references. Make sure that another datapack contains it, or remove the reference.`,
        );
      }
    }
  },
);

function collectReferences(
  value: DataValue,
  registry: Registry | undefined,
  references: Set<string>,
): void {
  if (Array.isArray(value)) {
    for (const entry of value) collectReferences(entry, registry, references);
  } else if (isObject(value)) {
    for (const [key, child] of Object.entries(value)) {
      if (child === undefined || key === 'components') continue;
      const isNestedTable = key === 'value' && isSameId(value.type, 'loot_table');
      collectReferences(
        child,
        isNestedTable ? 'loot_table' : REGISTRY_BY_PROPERTY[key],
        references,
      );
    }
  } else if (registry && typeof value === 'string' && !value.startsWith('#')) {
    references.add(keyOf(registry, withNamespace(value)));
  }
}

function isReachable(target: string, from: LootFile, files: Map<string, LootFile>): boolean {
  const visited = new Set<string>();
  const queue = [...from.references];
  for (let key = queue.pop(); key; key = queue.pop()) {
    if (key === target) return true;
    if (visited.has(key)) continue;
    visited.add(key);
    queue.push(...(files.get(key)?.references ?? []));
  }
  return false;
}

function keyOf(registry: Registry, id: string): string {
  return `${registry} ${id}`;
}
