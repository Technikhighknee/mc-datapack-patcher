import {
  type IdsByRange,
  parseRanges,
  type RegistryData,
  type RemovedTags,
} from './registry-data.ts';

/** Directories that had plural names before Minecraft 1.21. */
const LEGACY_NAMES: Record<string, string> = {
  advancement: 'advancements',
  function: 'functions',
  item_modifier: 'item_modifiers',
  loot_table: 'loot_tables',
  predicate: 'predicates',
  recipe: 'recipes',
  structure: 'structures',
  'tags/block': 'tags/blocks',
  'tags/entity_type': 'tags/entity_types',
  'tags/fluid': 'tags/fluids',
  'tags/function': 'tags/functions',
  'tags/game_event': 'tags/game_events',
  'tags/item': 'tags/items',
};
const CURRENT_NAMES = Object.fromEntries(
  Object.entries(LEGACY_NAMES).map(([current, legacy]) => [legacy, current]),
);

/** Later versions write `{}` or omit the loot table. */
const FIRST_VERSION_WITHOUT_EMPTY_LOOT_TABLE = '1.21.2';

/**
 * The game itself has no files of these kinds in most versions. For other registries, a lack of
 * entries means that the data generator of the version did not write them.
 */
const OFTEN_EMPTY = new Set(['function', 'item_modifier', 'predicate']);

/** The name of a directory since Minecraft 1.21, which identifies a registry in all versions. */
export function currentDirectoryName(directory: string): string {
  return CURRENT_NAMES[directory] ?? directory;
}

/** All names that the directory of a registry had, the current one first. */
export function directoryNames(registry: string): string[] {
  const legacy = LEGACY_NAMES[registry];
  return legacy === undefined ? [registry] : [registry, legacy];
}

/** Answers what exists in one Minecraft version. Identifiers may omit the `minecraft` namespace. */
export class Registries {
  private readonly data: RegistryData;
  private readonly index: number;
  private readonly cache = new Map<string, ReadonlySet<string>>();

  constructor(data: RegistryData, version: string) {
    this.data = data;
    this.index = data.versions.indexOf(version);
    if (this.index < 0) throw new Error(`There is no registry data for Minecraft ${version}`);
  }

  /** Whether the game reads files in this directory of a namespace, e.g. `recipe`. */
  readsDirectory(directory: string): boolean {
    return this.idsOf('directories', this.data.directories).has(directory);
  }

  /** Whether any version reads files in this directory. Mods add directories of their own. */
  isKnownDirectory(directory: string): boolean {
    return Object.values(this.data.directories).some((names) => names.includes(directory));
  }

  /**
   * Whether the game itself provides an entry, e.g. `('item', 'stick')` or
   * `('tags/item', 'logs')`. Undefined if the official data does not answer this.
   */
  has(registry: string, id: string): boolean | undefined {
    const name = currentDirectoryName(registry);
    const sets = this.sourcesOf(name).map((source, position) =>
      this.idsOf(`${name}#${position}`, source),
    );
    if (sets.every((ids) => ids.size === 0)) {
      return OFTEN_EMPTY.has(name) && this.isExtensible(name) ? false : undefined;
    }
    if (id.includes(':') && !id.startsWith('minecraft:')) return false;
    const path = id.replace(/^minecraft:/, '');
    return this.isBuiltIn(name, path) || sets.some((ids) => ids.has(path));
  }

  /** Everything that the game provides in a registry, without the namespace. */
  names(registry: string): string[] {
    return this.sourcesOf(registry).flatMap((source, position) => [
      ...this.idsOf(`${currentDirectoryName(registry)}#${position}`, source),
    ]);
  }

  /** Whether any version of the game provides an entry. */
  isKnownInAnyVersion(registry: string, id: string): boolean {
    const path = id.replace(/^minecraft:/, '');
    return this.sourcesOf(registry).some((source) =>
      Object.values(source).some((names) => names.includes(path)),
    );
  }

  private sourcesOf(registry: string): IdsByRange[] {
    const name = currentDirectoryName(registry);
    return [this.data.entries[name], this.data.files[name]].filter(
      (source) => source !== undefined,
    );
  }

  /** The vanilla tags that this version removed, with the entries that they had before. */
  get removedTags(): RemovedTags {
    return this.data.removedTags[this.data.versions[this.index]!] ?? {};
  }

  /** Whether datapacks can add entries to the registry. */
  isExtensible(registry: string): boolean {
    const name = currentDirectoryName(registry);
    return this.readsDirectory(name) || this.readsDirectory(LEGACY_NAMES[name] ?? name);
  }

  /** The empty loot table was part of the code of the game and is not a file. */
  private isBuiltIn(registry: string, id: string): boolean {
    return registry === 'loot_table' && id === 'empty' && this.readsEmptyLootTable;
  }

  private get readsEmptyLootTable(): boolean {
    return this.index < this.data.versions.indexOf(FIRST_VERSION_WITHOUT_EMPTY_LOOT_TABLE);
  }

  private idsOf(key: string, source: IdsByRange): ReadonlySet<string> {
    let ids = this.cache.get(key);
    if (!ids) {
      const active = Object.entries(source).filter(([ranges]) =>
        parseRanges(ranges).some(([first, last]) => first <= this.index && this.index <= last),
      );
      ids = new Set(active.flatMap(([, names]) => names));
      this.cache.set(key, ids);
    }
    return ids;
  }
}
