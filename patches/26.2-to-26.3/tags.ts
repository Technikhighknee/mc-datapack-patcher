import {
  createIdMapper,
  customOperation,
  type DataValue,
  moveResources,
  type Operation,
  renameDirectories,
  reportRemovedTags,
  updateCommands,
  updateObjects,
  withNamespace,
} from '#patch-api';

const BLOCK_TAGS = { convertable_to_mud: 'convertible_to_mud' };

const STRUCTURE_TAGS = {
  on_woodland_explorer_maps: 'on_woodland_mansion_maps',
  on_ocean_explorer_maps: 'on_ocean_monument_maps',
  on_jungle_explorer_maps: 'on_jungle_pyramid_maps',
  on_swamp_explorer_maps: 'on_swamp_hut_maps',
  on_trial_chambers_maps: 'on_buried_trial_chambers_maps',
};

const CARVER_TAGS = ['overworld_carver_replaceables', 'nether_carver_replaceables'];

const renameTag = createIdMapper({ ...BLOCK_TAGS, ...STRUCTURE_TAGS });
const mapStructureTag = createIdMapper(STRUCTURE_TAGS);

/** Returns the current name of a structure tag, with namespace and without `#`. */
export function renameStructureTag(tag: string): string {
  return withNamespace(mapStructureTag(tag) ?? tag);
}

/** The renamed tags have names that are unique across registries. */
export const renameTags: Operation[] = [
  moveResources('tags/block', withNamespaces(BLOCK_TAGS)),
  moveResources('tags/worldgen/structure', withNamespaces(STRUCTURE_TAGS)),
  updateObjects({
    title: 'Rename the block tag `convertable_to_mud` and the structure tags of explorer maps',
    in: undefined,
    update: (object) => {
      for (const [key, value] of Object.entries(object)) {
        if (value !== undefined) object[key] = renameReference(value);
      }
      if (typeof object.tag === 'string') object.tag = renameTag(object.tag) ?? object.tag;
    },
  }),
  updateCommands({
    title: 'Rename these tags in commands',
    update: (command) => {
      command.args = command.args.map((argument, index) =>
        index < command.freeTextStart ? renameReferencesInText(argument) : argument,
      );
    },
  }),
];

export const moveTagDirectories = renameDirectories({
  'tags/worldgen/configured_feature': 'tags/worldgen/feature',
  'tags/worldgen/configured_carver': 'tags/worldgen/carver',
});

export const reportTagsWithoutReplacement: Operation[] = [
  reportRemovedTags({ registry: 'tags/block', tags: CARVER_TAGS }),
  reportRemovedTags({ registry: 'tags/item', tags: ['brewing_fuel'] }),
  customOperation('Report definitions of tags that the game no longer reads', (context) => {
    for (const { id, path } of context.resources('tags/item')) {
      if (id !== 'minecraft:brewing_fuel') continue;
      context
        .reportAt(path)
        .unsupported(
          'The item tag `#minecraft:brewing_fuel` no longer has an effect. Give the items the component `minecraft:brewing_fuel` instead.',
        );
    }
    for (const { id, path } of context.resources('tags/block')) {
      if (!CARVER_TAGS.some((tag) => id === withNamespace(tag))) continue;
      context
        .reportAt(path)
        .warning(
          'Carvers no longer read this tag and carve all blocks except those in `#minecraft:uncarvable`. Add blocks that must not be carved to that tag.',
        );
    }
  }),
];

function renameReference(value: DataValue): DataValue {
  if (Array.isArray(value)) return value.map(renameReference);
  if (typeof value !== 'string' || !value.startsWith('#')) return value;
  const renamed = renameTag(value.slice(1));
  return renamed === undefined ? value : `#${renamed}`;
}

function renameReferencesInText(text: string): string {
  return text.replace(/#(?:minecraft:)?[a-z_]+(?![a-z0-9_./:-])/g, (reference) =>
    String(renameReference(reference)),
  );
}

function withNamespaces(names: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(names).map(([from, to]) => [withNamespace(from), withNamespace(to)]),
  );
}
