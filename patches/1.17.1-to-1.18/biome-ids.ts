import { type Change, reference } from '#patch-api';

/** Biomes that were only renamed. Files with these names can be moved. */
export const RENAMED_BIOMES: Record<string, string> = {
  giant_spruce_taiga: 'old_growth_spruce_taiga',
  giant_tree_taiga: 'old_growth_pine_taiga',
  gravelly_mountains: 'windswept_gravelly_hills',
  jungle_edge: 'sparse_jungle',
  mountains: 'windswept_hills',
  shattered_savanna: 'windswept_savanna',
  snowy_tundra: 'snowy_plains',
  stone_shore: 'stony_shore',
  tall_birch_forest: 'old_growth_birch_forest',
  wooded_badlands_plateau: 'wooded_badlands',
  wooded_mountains: 'windswept_forest',
};

/** Biomes that were merged into others, as the game itself upgrades them in existing worlds. */
export const MERGED_BIOMES: Record<string, string> = {
  badlands_plateau: 'badlands',
  bamboo_jungle_hills: 'bamboo_jungle',
  birch_forest_hills: 'birch_forest',
  dark_forest_hills: 'dark_forest',
  desert_hills: 'desert',
  desert_lakes: 'desert',
  giant_spruce_taiga_hills: 'old_growth_spruce_taiga',
  giant_tree_taiga_hills: 'old_growth_pine_taiga',
  jungle_hills: 'jungle',
  modified_badlands_plateau: 'badlands',
  modified_gravelly_mountains: 'windswept_gravelly_hills',
  modified_jungle: 'jungle',
  modified_jungle_edge: 'sparse_jungle',
  modified_wooded_badlands_plateau: 'wooded_badlands',
  mountain_edge: 'windswept_hills',
  mushroom_field_shore: 'mushroom_fields',
  shattered_savanna_plateau: 'windswept_savanna',
  snowy_mountains: 'snowy_plains',
  snowy_taiga_hills: 'snowy_taiga',
  snowy_taiga_mountains: 'snowy_taiga',
  swamp_hills: 'swamp',
  taiga_hills: 'taiga',
  taiga_mountains: 'taiga',
  tall_birch_hills: 'old_growth_birch_forest',
  wooded_hills: 'forest',
};

export const identifierChanges: Change[] = [
  {
    title: 'Many biomes were renamed',
    at: reference('worldgen/biome'),
    rename: RENAMED_BIOMES,
    removed: {
      deep_warm_ocean:
        'The biome `deep_warm_ocean` was removed without a replacement. Use another ocean biome.',
    },
  },
  {
    title: 'Variants of biomes were merged into them',
    at: reference('worldgen/biome'),
    merged: MERGED_BIOMES,
  },
  {
    title: 'The tag `lava_pool_stone_cannot_replace` replaces `lava_pool_stone_replaceables`',
    at: reference('tags/block'),
    rename: { lava_pool_stone_replaceables: 'lava_pool_stone_cannot_replace' },
  },
];
