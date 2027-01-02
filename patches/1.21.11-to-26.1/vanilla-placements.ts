import type { DataObject } from '#patch-api';

const IN_SQUARE: DataObject = { type: 'minecraft:in_square' };
const IN_BIOME: DataObject = { type: 'minecraft:biome' };
const count = (count: number): DataObject => ({ type: 'minecraft:count', count });
const rarity = (chance: number): DataObject => ({ type: 'minecraft:rarity_filter', chance });
const surface = (heightmap: string): DataObject => ({ type: 'minecraft:heightmap', heightmap });

/** The placed features of 1.21.11 that use a patch, from the generated data of this version. */
export const VANILLA_PLACEMENTS: Record<string, { feature: string; placement: DataObject[] }> = {
  flower_cherry: {
    feature: 'minecraft:flower_cherry',
    placement: [
      {
        type: 'minecraft:noise_threshold_count',
        above_noise: 10,
        below_noise: 5,
        noise_level: -0.8,
      },
      IN_SQUARE,
      surface('MOTION_BLOCKING'),
      IN_BIOME,
    ],
  },
  flower_default: {
    feature: 'minecraft:flower_default',
    placement: [rarity(32), IN_SQUARE, surface('MOTION_BLOCKING'), IN_BIOME],
  },
  flower_warm: {
    feature: 'minecraft:flower_default',
    placement: [rarity(16), IN_SQUARE, surface('MOTION_BLOCKING'), IN_BIOME],
  },
  flower_flower_forest: {
    feature: 'minecraft:flower_flower_forest',
    placement: [count(3), rarity(2), IN_SQUARE, surface('MOTION_BLOCKING'), IN_BIOME],
  },
  flower_meadow: {
    feature: 'minecraft:flower_meadow',
    placement: [IN_SQUARE, surface('MOTION_BLOCKING'), IN_BIOME],
  },
  flower_pale_garden: {
    feature: 'minecraft:flower_pale_garden',
    placement: [rarity(32), IN_SQUARE, surface('MOTION_BLOCKING'), IN_BIOME],
  },
  flower_plain: { feature: 'minecraft:flower_plain', placement: [] },
  flower_plains: {
    feature: 'minecraft:flower_plain',
    placement: [
      {
        type: 'minecraft:noise_threshold_count',
        above_noise: 4,
        below_noise: 15,
        noise_level: -0.8,
      },
      rarity(32),
      IN_SQUARE,
      surface('MOTION_BLOCKING'),
      IN_BIOME,
    ],
  },
  flower_swamp: {
    feature: 'minecraft:flower_swamp',
    placement: [rarity(32), IN_SQUARE, surface('MOTION_BLOCKING'), IN_BIOME],
  },
  pale_garden_flowers: {
    feature: 'minecraft:pale_forest_flowers',
    placement: [rarity(8), IN_SQUARE, surface('MOTION_BLOCKING_NO_LEAVES'), IN_BIOME],
  },
  patch_berry_bush: { feature: 'minecraft:patch_berry_bush', placement: [] },
  patch_berry_common: {
    feature: 'minecraft:patch_berry_bush',
    placement: [rarity(32), IN_SQUARE, surface('WORLD_SURFACE_WG'), IN_BIOME],
  },
  patch_berry_rare: {
    feature: 'minecraft:patch_berry_bush',
    placement: [rarity(384), IN_SQUARE, surface('WORLD_SURFACE_WG'), IN_BIOME],
  },
  brown_mushroom_nether: {
    feature: 'minecraft:patch_brown_mushroom',
    placement: [
      rarity(2),
      IN_SQUARE,
      {
        type: 'minecraft:height_range',
        height: {
          type: 'minecraft:uniform',
          max_inclusive: { below_top: 0 },
          min_inclusive: { above_bottom: 0 },
        },
      },
      IN_BIOME,
    ],
  },
  brown_mushroom_normal: {
    feature: 'minecraft:patch_brown_mushroom',
    placement: [rarity(256), IN_SQUARE, surface('MOTION_BLOCKING'), IN_BIOME],
  },
  brown_mushroom_old_growth: {
    feature: 'minecraft:patch_brown_mushroom',
    placement: [count(3), rarity(4), IN_SQUARE, surface('MOTION_BLOCKING'), IN_BIOME],
  },
  brown_mushroom_swamp: {
    feature: 'minecraft:patch_brown_mushroom',
    placement: [count(2), IN_SQUARE, surface('MOTION_BLOCKING'), IN_BIOME],
  },
  brown_mushroom_taiga: {
    feature: 'minecraft:patch_brown_mushroom',
    placement: [rarity(4), IN_SQUARE, surface('MOTION_BLOCKING'), IN_BIOME],
  },
  patch_bush: {
    feature: 'minecraft:patch_bush',
    placement: [rarity(4), IN_SQUARE, surface('MOTION_BLOCKING'), IN_BIOME],
  },
  patch_cactus: { feature: 'minecraft:patch_cactus', placement: [] },
  patch_cactus_decorated: {
    feature: 'minecraft:patch_cactus',
    placement: [rarity(13), IN_SQUARE, surface('MOTION_BLOCKING'), IN_BIOME],
  },
  patch_cactus_desert: {
    feature: 'minecraft:patch_cactus',
    placement: [rarity(6), IN_SQUARE, surface('MOTION_BLOCKING'), IN_BIOME],
  },
  patch_crimson_roots: {
    feature: 'minecraft:patch_crimson_roots',
    placement: [
      {
        type: 'minecraft:height_range',
        height: {
          type: 'minecraft:uniform',
          max_inclusive: { below_top: 0 },
          min_inclusive: { above_bottom: 0 },
        },
      },
      IN_BIOME,
    ],
  },
  patch_dead_bush: {
    feature: 'minecraft:patch_dead_bush',
    placement: [IN_SQUARE, surface('WORLD_SURFACE_WG'), IN_BIOME],
  },
  patch_dead_bush_2: {
    feature: 'minecraft:patch_dead_bush',
    placement: [count(2), IN_SQUARE, surface('WORLD_SURFACE_WG'), IN_BIOME],
  },
  patch_dead_bush_badlands: {
    feature: 'minecraft:patch_dead_bush',
    placement: [count(20), IN_SQUARE, surface('WORLD_SURFACE_WG'), IN_BIOME],
  },
  patch_dry_grass_badlands: {
    feature: 'minecraft:patch_dry_grass',
    placement: [rarity(6), IN_SQUARE, surface('MOTION_BLOCKING'), IN_BIOME],
  },
  patch_dry_grass_desert: {
    feature: 'minecraft:patch_dry_grass',
    placement: [rarity(3), IN_SQUARE, surface('MOTION_BLOCKING'), IN_BIOME],
  },
  patch_fire: {
    feature: 'minecraft:patch_fire',
    placement: [
      {
        type: 'minecraft:count',
        count: { type: 'minecraft:uniform', max_inclusive: 5, min_inclusive: 0 },
      },
      IN_SQUARE,
      {
        type: 'minecraft:height_range',
        height: {
          type: 'minecraft:uniform',
          max_inclusive: { below_top: 4 },
          min_inclusive: { above_bottom: 4 },
        },
      },
      IN_BIOME,
    ],
  },
  patch_firefly_bush_near_water: {
    feature: 'minecraft:patch_firefly_bush',
    placement: [
      count(2),
      IN_SQUARE,
      surface('MOTION_BLOCKING_NO_LEAVES'),
      IN_BIOME,
      {
        type: 'minecraft:block_predicate_filter',
        predicate: {
          type: 'minecraft:all_of',
          predicates: [
            { type: 'minecraft:matching_blocks', blocks: 'minecraft:air' },
            { type: 'minecraft:would_survive', state: { Name: 'minecraft:firefly_bush' } },
            {
              type: 'minecraft:any_of',
              predicates: [
                {
                  type: 'minecraft:matching_fluids',
                  fluids: ['minecraft:water', 'minecraft:flowing_water'],
                  offset: [1, -1, 0],
                },
                {
                  type: 'minecraft:matching_fluids',
                  fluids: ['minecraft:water', 'minecraft:flowing_water'],
                  offset: [-1, -1, 0],
                },
                {
                  type: 'minecraft:matching_fluids',
                  fluids: ['minecraft:water', 'minecraft:flowing_water'],
                  offset: [0, -1, 1],
                },
                {
                  type: 'minecraft:matching_fluids',
                  fluids: ['minecraft:water', 'minecraft:flowing_water'],
                  offset: [0, -1, -1],
                },
              ],
            },
          ],
        },
      },
    ],
  },
  patch_firefly_bush_near_water_swamp: {
    feature: 'minecraft:patch_firefly_bush',
    placement: [
      count(3),
      IN_SQUARE,
      surface('MOTION_BLOCKING'),
      IN_BIOME,
      {
        type: 'minecraft:block_predicate_filter',
        predicate: {
          type: 'minecraft:all_of',
          predicates: [
            { type: 'minecraft:matching_blocks', blocks: 'minecraft:air' },
            { type: 'minecraft:would_survive', state: { Name: 'minecraft:firefly_bush' } },
            {
              type: 'minecraft:any_of',
              predicates: [
                {
                  type: 'minecraft:matching_fluids',
                  fluids: ['minecraft:water', 'minecraft:flowing_water'],
                  offset: [1, -1, 0],
                },
                {
                  type: 'minecraft:matching_fluids',
                  fluids: ['minecraft:water', 'minecraft:flowing_water'],
                  offset: [-1, -1, 0],
                },
                {
                  type: 'minecraft:matching_fluids',
                  fluids: ['minecraft:water', 'minecraft:flowing_water'],
                  offset: [0, -1, 1],
                },
                {
                  type: 'minecraft:matching_fluids',
                  fluids: ['minecraft:water', 'minecraft:flowing_water'],
                  offset: [0, -1, -1],
                },
              ],
            },
          ],
        },
      },
    ],
  },
  patch_firefly_bush_swamp: {
    feature: 'minecraft:patch_firefly_bush',
    placement: [rarity(8), IN_SQUARE, surface('MOTION_BLOCKING'), IN_BIOME],
  },
  patch_grass_badlands: {
    feature: 'minecraft:patch_grass',
    placement: [IN_SQUARE, surface('WORLD_SURFACE_WG'), IN_BIOME],
  },
  patch_grass_forest: {
    feature: 'minecraft:patch_grass',
    placement: [count(2), IN_SQUARE, surface('WORLD_SURFACE_WG'), IN_BIOME],
  },
  patch_grass_normal: {
    feature: 'minecraft:patch_grass',
    placement: [count(5), IN_SQUARE, surface('WORLD_SURFACE_WG'), IN_BIOME],
  },
  patch_grass_plain: {
    feature: 'minecraft:patch_grass',
    placement: [
      {
        type: 'minecraft:noise_threshold_count',
        above_noise: 10,
        below_noise: 5,
        noise_level: -0.8,
      },
      IN_SQUARE,
      surface('WORLD_SURFACE_WG'),
      IN_BIOME,
    ],
  },
  patch_grass_savanna: {
    feature: 'minecraft:patch_grass',
    placement: [count(20), IN_SQUARE, surface('WORLD_SURFACE_WG'), IN_BIOME],
  },
  patch_grass_jungle: {
    feature: 'minecraft:patch_grass_jungle',
    placement: [count(25), IN_SQUARE, surface('WORLD_SURFACE_WG'), IN_BIOME],
  },
  patch_grass_meadow: {
    feature: 'minecraft:patch_grass_meadow',
    placement: [
      {
        type: 'minecraft:noise_threshold_count',
        above_noise: 10,
        below_noise: 5,
        noise_level: -0.8,
      },
      IN_SQUARE,
      surface('WORLD_SURFACE_WG'),
      IN_BIOME,
    ],
  },
  patch_large_fern: {
    feature: 'minecraft:patch_large_fern',
    placement: [rarity(5), IN_SQUARE, surface('MOTION_BLOCKING'), IN_BIOME],
  },
  patch_leaf_litter: {
    feature: 'minecraft:patch_leaf_litter',
    placement: [count(2), IN_SQUARE, surface('WORLD_SURFACE_WG'), IN_BIOME],
  },
  patch_melon: {
    feature: 'minecraft:patch_melon',
    placement: [rarity(6), IN_SQUARE, surface('MOTION_BLOCKING'), IN_BIOME],
  },
  patch_melon_sparse: {
    feature: 'minecraft:patch_melon',
    placement: [rarity(64), IN_SQUARE, surface('MOTION_BLOCKING'), IN_BIOME],
  },
  patch_pumpkin: {
    feature: 'minecraft:patch_pumpkin',
    placement: [rarity(300), IN_SQUARE, surface('MOTION_BLOCKING'), IN_BIOME],
  },
  red_mushroom_nether: {
    feature: 'minecraft:patch_red_mushroom',
    placement: [
      rarity(2),
      IN_SQUARE,
      {
        type: 'minecraft:height_range',
        height: {
          type: 'minecraft:uniform',
          max_inclusive: { below_top: 0 },
          min_inclusive: { above_bottom: 0 },
        },
      },
      IN_BIOME,
    ],
  },
  red_mushroom_normal: {
    feature: 'minecraft:patch_red_mushroom',
    placement: [rarity(512), IN_SQUARE, surface('MOTION_BLOCKING'), IN_BIOME],
  },
  red_mushroom_old_growth: {
    feature: 'minecraft:patch_red_mushroom',
    placement: [rarity(171), IN_SQUARE, surface('MOTION_BLOCKING'), IN_BIOME],
  },
  red_mushroom_swamp: {
    feature: 'minecraft:patch_red_mushroom',
    placement: [rarity(64), IN_SQUARE, surface('MOTION_BLOCKING'), IN_BIOME],
  },
  red_mushroom_taiga: {
    feature: 'minecraft:patch_red_mushroom',
    placement: [rarity(256), IN_SQUARE, surface('MOTION_BLOCKING'), IN_BIOME],
  },
  patch_soul_fire: {
    feature: 'minecraft:patch_soul_fire',
    placement: [
      {
        type: 'minecraft:count',
        count: { type: 'minecraft:uniform', max_inclusive: 5, min_inclusive: 0 },
      },
      IN_SQUARE,
      {
        type: 'minecraft:height_range',
        height: {
          type: 'minecraft:uniform',
          max_inclusive: { below_top: 4 },
          min_inclusive: { above_bottom: 4 },
        },
      },
      IN_BIOME,
    ],
  },
  patch_sugar_cane: {
    feature: 'minecraft:patch_sugar_cane',
    placement: [rarity(6), IN_SQUARE, surface('MOTION_BLOCKING'), IN_BIOME],
  },
  patch_sugar_cane_badlands: {
    feature: 'minecraft:patch_sugar_cane',
    placement: [rarity(5), IN_SQUARE, surface('MOTION_BLOCKING'), IN_BIOME],
  },
  patch_sugar_cane_desert: {
    feature: 'minecraft:patch_sugar_cane',
    placement: [IN_SQUARE, surface('MOTION_BLOCKING'), IN_BIOME],
  },
  patch_sugar_cane_swamp: {
    feature: 'minecraft:patch_sugar_cane',
    placement: [rarity(3), IN_SQUARE, surface('MOTION_BLOCKING'), IN_BIOME],
  },
  patch_sunflower: {
    feature: 'minecraft:patch_sunflower',
    placement: [rarity(3), IN_SQUARE, surface('MOTION_BLOCKING'), IN_BIOME],
  },
  patch_grass_taiga: {
    feature: 'minecraft:patch_taiga_grass',
    placement: [count(7), IN_SQUARE, surface('WORLD_SURFACE_WG'), IN_BIOME],
  },
  patch_grass_taiga_2: {
    feature: 'minecraft:patch_taiga_grass',
    placement: [IN_SQUARE, surface('WORLD_SURFACE_WG'), IN_BIOME],
  },
  patch_taiga_grass: { feature: 'minecraft:patch_taiga_grass', placement: [] },
  patch_tall_grass: {
    feature: 'minecraft:patch_tall_grass',
    placement: [rarity(5), IN_SQUARE, surface('MOTION_BLOCKING'), IN_BIOME],
  },
  patch_tall_grass_2: {
    feature: 'minecraft:patch_tall_grass',
    placement: [
      {
        type: 'minecraft:noise_threshold_count',
        above_noise: 7,
        below_noise: 0,
        noise_level: -0.8,
      },
      rarity(32),
      IN_SQUARE,
      surface('MOTION_BLOCKING'),
      IN_BIOME,
    ],
  },
  patch_waterlily: {
    feature: 'minecraft:patch_waterlily',
    placement: [count(4), IN_SQUARE, surface('WORLD_SURFACE_WG'), IN_BIOME],
  },
  wildflowers_birch_forest: {
    feature: 'minecraft:wildflowers_birch_forest',
    placement: [count(3), rarity(2), IN_SQUARE, surface('MOTION_BLOCKING'), IN_BIOME],
  },
  wildflowers_meadow: {
    feature: 'minecraft:wildflowers_meadow',
    placement: [
      {
        type: 'minecraft:noise_threshold_count',
        above_noise: 10,
        below_noise: 5,
        noise_level: -0.8,
      },
      IN_SQUARE,
      surface('MOTION_BLOCKING'),
      IN_BIOME,
    ],
  },
};

const choice = (chance: number, feature: string): DataObject => ({
  chance,
  feature: `minecraft:${feature}`,
});

/** The only configured feature of 1.21.11 that contains a patch. */
export const BAMBOO_VEGETATION: DataObject = {
  type: 'minecraft:random_selector',
  config: {
    default: { feature: 'minecraft:patch_grass_jungle', placement: [] },
    features: [
      choice(0.05, 'fancy_oak_checked'),
      choice(0.15, 'jungle_bush'),
      choice(0.7, 'mega_jungle_tree_checked'),
    ],
  },
};
