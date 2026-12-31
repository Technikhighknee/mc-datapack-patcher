import type { DataObject } from '#patch-api';

/** The values of a configured feature of the removed types `random_patch` and `flower`. */
export interface Patch {
  tries: number;
  xzSpread: number;
  ySpread: number;
  /** The placement modifiers of the feature that is repeated. */
  placement: DataObject[];
}

/** A vanilla patch of 1.21.11 and the configured feature that replaces it without repetition. */
export interface VanillaPatch extends Patch {
  feature: string;
}

const AIR: DataObject = { type: 'minecraft:matching_blocks', blocks: 'minecraft:air' };

function blockBelow(blocks: string): DataObject {
  return { type: 'minecraft:matching_blocks', offset: [0, -1, 0], blocks };
}

function wouldSurvive(block: string): DataObject {
  return {
    type: 'minecraft:would_survive',
    state: { Name: block, Properties: { age: '0' } },
  };
}

function waterAt(x: number, z: number): DataObject {
  return {
    type: 'minecraft:matching_fluids',
    offset: [x, -1, z],
    fluids: ['minecraft:water', 'minecraft:flowing_water'],
  };
}

function patch(
  feature: string,
  tries: number,
  [xzSpread, ySpread]: [number, number],
  predicates: DataObject[] = [AIR],
): VanillaPatch {
  const predicate =
    predicates.length === 1 ? predicates[0]! : { type: 'minecraft:all_of', predicates };
  return {
    feature: `minecraft:${feature}`,
    tries,
    xzSpread,
    ySpread,
    placement: [{ type: 'minecraft:block_predicate_filter', predicate }],
  };
}

/** From the generated data of 1.21.11 and the placed features that replace it in 26.1. */
export const VANILLA_PATCHES: Record<string, VanillaPatch> = {
  flower_cherry: patch('flower_cherry', 96, [6, 2]),
  flower_default: patch('flower_default', 64, [7, 3]),
  flower_flower_forest: patch('flower_flower_forest', 96, [6, 2]),
  flower_meadow: patch('flower_meadow', 96, [6, 2]),
  flower_pale_garden: patch('flower_pale_garden', 1, [0, 0]),
  flower_plain: patch('flower_plain', 64, [6, 2]),
  flower_swamp: patch('flower_swamp', 64, [6, 2]),
  pale_forest_flowers: patch('pale_forest_flower', 96, [7, 3]),
  patch_berry_bush: patch('berry_bush', 96, [7, 3], [AIR, blockBelow('minecraft:grass_block')]),
  patch_brown_mushroom: patch('brown_mushroom', 96, [7, 3]),
  patch_bush: patch('bush', 24, [5, 3]),
  patch_cactus: patch('cactus', 10, [7, 3], [AIR, wouldSurvive('minecraft:cactus')]),
  patch_crimson_roots: patch('crimson_roots', 96, [7, 3]),
  patch_dead_bush: patch('dead_bush', 4, [7, 3]),
  patch_dry_grass: patch('dry_grass', 64, [7, 3]),
  patch_fire: patch('patch_fire', 96, [7, 3], [AIR, blockBelow('minecraft:netherrack')]),
  patch_firefly_bush: patch('firefly_bush', 20, [4, 3]),
  patch_grass: patch('grass', 32, [7, 3]),
  patch_grass_jungle: patch(
    'grass_jungle',
    32,
    [7, 3],
    [AIR, { type: 'minecraft:not', predicate: blockBelow('minecraft:podzol') }],
  ),
  patch_grass_meadow: patch('grass', 16, [7, 3]),
  patch_large_fern: patch('large_fern', 96, [7, 3]),
  patch_leaf_litter: patch('leaf_litter', 32, [7, 3], [AIR, blockBelow('minecraft:grass_block')]),
  patch_melon: patch(
    'melon',
    64,
    [7, 3],
    [
      { type: 'minecraft:replaceable' },
      { type: 'minecraft:matching_fluids', fluids: 'minecraft:empty' },
      blockBelow('minecraft:grass_block'),
    ],
  ),
  patch_pumpkin: patch('pumpkin', 96, [7, 3], [AIR, blockBelow('minecraft:grass_block')]),
  patch_red_mushroom: patch('red_mushroom', 96, [7, 3]),
  patch_soul_fire: patch('patch_soul_fire', 96, [7, 3], [AIR, blockBelow('minecraft:soul_soil')]),
  patch_sugar_cane: patch(
    'sugar_cane',
    20,
    [4, 0],
    [
      AIR,
      wouldSurvive('minecraft:sugar_cane'),
      {
        type: 'minecraft:any_of',
        predicates: [waterAt(1, 0), waterAt(-1, 0), waterAt(0, 1), waterAt(0, -1)],
      },
    ],
  ),
  patch_sunflower: patch('sunflower', 96, [7, 3]),
  patch_taiga_grass: patch('taiga_grass', 32, [7, 3]),
  patch_tall_grass: patch('tall_grass', 96, [7, 3]),
  patch_waterlily: patch('waterlily', 10, [7, 3]),
  wildflowers_birch_forest: patch('wildflower', 64, [6, 2]),
  wildflowers_meadow: patch('wildflower', 8, [6, 2]),
};
