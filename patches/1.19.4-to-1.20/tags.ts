import { type Change, customOperation, isObject, reference } from '#patch-api';

const REPLACEABLE_PLANTS = [
  'minecraft:grass',
  'minecraft:fern',
  'minecraft:dead_bush',
  'minecraft:vine',
  'minecraft:glow_lichen',
  'minecraft:sunflower',
  'minecraft:lilac',
  'minecraft:rose_bush',
  'minecraft:peony',
  'minecraft:tall_grass',
  'minecraft:large_fern',
  'minecraft:hanging_roots',
];

export const tagChanges: Change[] = [
  {
    title: 'The block tag `replaceable_plants` was removed',
    at: reference('tags/block'),
    define: { replaceable_plants: REPLACEABLE_PLANTS },
  },
  {
    title: 'The block tag `inside_step_sound_blocks` lost the blocks whose sounds are combined',
    at: reference('tags/block'),
    narrowed: {
      inside_step_sound_blocks: [
        'minecraft:snow',
        'minecraft:powder_snow',
        'minecraft:sculk_vein',
        'minecraft:lily_pad',
        'minecraft:nether_sprouts',
        'minecraft:warped_roots',
        'minecraft:crimson_roots',
        'minecraft:glow_lichen',
        'minecraft:small_amethyst_bud',
        'minecraft:moss_carpet',
        '#minecraft:wool_carpets',
      ],
    },
  },
  {
    title: 'Pistons and dispensers cause the same game events as other blocks',
    at: reference('game_event'),
    rename: {
      piston_contract: 'block_deactivate',
      piston_extend: 'block_activate',
      dispense_fail: 'block_activate',
    },
    difference:
      'The game events of pistons and dispensers were replaced by `block_activate` and `block_deactivate`, which buttons and levers cause as well.',
  },
];

/** Trees used this tag to decide which blocks they can replace. */
export const extendBlocksReplacedByTrees = customOperation(
  'Copy changes of the block tag `replaceable_plants` to `replaceable_by_trees`',
  (context) => {
    const path = 'data/minecraft/tags/blocks/replaceable_plants.json';
    const copy = 'data/minecraft/tags/blocks/replaceable_by_trees.json';
    const tag = context.exists(path) ? context.readJson(path) : undefined;
    if (!isObject(tag) || !Array.isArray(tag.values) || context.exists(copy)) return;
    // Trees replaced leaves and water in any case.
    const others = tag.replace === true ? ['#minecraft:leaves', 'minecraft:water'] : [];
    context.writeJson(copy, { ...tag, values: [...others, ...tag.values] });
  },
);
