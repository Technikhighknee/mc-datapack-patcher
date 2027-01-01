/**
 * What exists in each Minecraft version according to the official data generator: the entries of
 * all registries, the files of the vanilla datapack and the directories that the game reads.
 */
export interface RegistryData {
  /** All versions, oldest first. Ranges refer to positions in this list. */
  versions: string[];
  /** Directories of a namespace, e.g. `recipe` or `tags/item`, by the versions that read them. */
  directories: IdsByRange;
  /** Built-in registries such as `item`, which datapacks can refer to but not extend. */
  entries: Record<string, IdsByRange>;
  /** Files of the vanilla datapack by directory. The names always follow the latest version. */
  files: Record<string, IdsByRange>;
  /**
   * Vanilla tags that a version removed, with their last entries, by version and directory.
   * Datapacks that use them have to define them on their own.
   */
  removedTags: Record<string, RemovedTags>;
}

/** Entries of tags by directory and name, e.g. `{'tags/item': {tools: ['#minecraft:axes']}}`. */
export type RemovedTags = Record<string, Record<string, string[]>>;

/** Lists ids by version ranges, e.g. `0-12,15-` for the versions 0 to 12 and all from 15. */
export type IdsByRange = Record<string, string[]>;

export function parseRanges(text: string): [first: number, last: number][] {
  return text.split(',').map((range) => {
    const [first, last] = range.split('-');
    return [Number(first), last ? Number(last) : Number.POSITIVE_INFINITY];
  });
}
