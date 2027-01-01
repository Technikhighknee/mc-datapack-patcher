import { type Change, customOperation, isObject, reference, renameDirectories } from '#patch-api';

const OVERWORLD_CARVER_REPLACEABLES = [
  '#minecraft:base_stone_overworld',
  '#minecraft:substrate_overworld',
  '#minecraft:sand',
  '#minecraft:terracotta',
  '#minecraft:iron_ores',
  '#minecraft:copper_ores',
  '#minecraft:snow',
  'minecraft:water',
  'minecraft:gravel',
  'minecraft:suspicious_gravel',
  'minecraft:sandstone',
  'minecraft:red_sandstone',
  'minecraft:calcite',
  'minecraft:packed_ice',
  'minecraft:raw_iron_block',
  'minecraft:raw_copper_block',
  'minecraft:cinnabar',
  'minecraft:sulfur',
  'minecraft:potent_sulfur',
];
const NETHER_CARVER_REPLACEABLES = [
  '#minecraft:base_stone_overworld',
  '#minecraft:base_stone_nether',
  '#minecraft:substrate_overworld',
  '#minecraft:nylium',
  '#minecraft:wart_blocks',
  'minecraft:soul_sand',
  'minecraft:soul_soil',
];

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
    title: 'The tags `overworld_carver_replaceables` and `nether_carver_replaceables` were removed',
    at: reference('tags/block'),
    define: {
      overworld_carver_replaceables: OVERWORLD_CARVER_REPLACEABLES,
      nether_carver_replaceables: NETHER_CARVER_REPLACEABLES,
    },
  },
  {
    title: 'The block tag `deepslate_ore_replaceables` no longer contains tuff',
    at: reference('tags/block'),
    narrowed: { deepslate_ore_replaceables: ['minecraft:deepslate', 'minecraft:tuff'] },
  },
  {
    title: 'The item tag `brewing_fuel` was replaced by a component',
    at: reference('tags/item'),
    define: { brewing_fuel: ['minecraft:blaze_powder'] },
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
