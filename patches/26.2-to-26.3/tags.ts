import { type Change, customOperation, isObject, reference, renameDirectories } from '#patch-api';

export const tagChanges: Change[] = [
  {
    title: 'The block tag `convertable_to_mud` is spelled `convertible_to_mud`',
    at: reference('tags/block'),
    rename: { convertable_to_mud: 'convertible_to_mud' },
  },
  {
    title: 'The structure tags of explorer maps are named after the structures',
    at: reference('tags/worldgen/structure'),
    rename: {
      on_woodland_explorer_maps: 'on_woodland_mansion_maps',
      on_ocean_explorer_maps: 'on_ocean_monument_maps',
      on_jungle_explorer_maps: 'on_jungle_pyramid_maps',
      on_swamp_explorer_maps: 'on_swamp_hut_maps',
      on_trial_chambers_maps: 'on_buried_trial_chambers_maps',
    },
  },
  {
    title: 'The block tag `deepslate_ore_replaceables` no longer contains tuff',
    at: reference('tags/block'),
    narrowed: { deepslate_ore_replaceables: ['minecraft:deepslate', 'minecraft:tuff'] },
  },
];

export const moveTagDirectories = renameDirectories({
  'tags/worldgen/configured_feature': 'tags/worldgen/feature',
  'tags/worldgen/configured_carver': 'tags/worldgen/carver',
});

/** Runs first, because the datapack gets a tag of the same name if it refers to it. */
export const reportTagsWithoutEffect = customOperation(
  'Report definitions of tags that the game no longer reads',
  (context) => {
    for (const { id, path } of context.resources('tags/item')) {
      if (id !== 'minecraft:brewing_fuel') continue;
      context
        .reportAt(path)
        .unsupported(
          'The item tag `#minecraft:brewing_fuel` no longer has an effect. Give the items the component `minecraft:brewing_fuel` instead.',
        );
    }
    for (const { id, path } of context.resources('tags/block')) {
      if (!/^minecraft:(?:overworld|nether)_carver_replaceables$/.test(id)) continue;
      const tag = context.readJson(path);
      // Carvers now carve all blocks, so blocks that were added need nothing.
      if (!isObject(tag) || tag.replace !== true) continue;
      context
        .reportAt(path)
        .warning(
          'Carvers no longer read this tag and carve all blocks except those in `#minecraft:uncarvable`. Add blocks that must not be carved to that tag.',
        );
    }
  },
);
