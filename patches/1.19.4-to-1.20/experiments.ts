import { type Change, customOperation, isObject, isSameId, reference, type } from '#patch-api';

/** The content of the experiment is now always enabled, and the flag is unknown to the game. */
export const removeExperimentFlag = customOperation(
  'Remove the feature flag `update_1_20`',
  (context) => {
    const metadata = context.readJson('pack.mcmeta');
    if (!isObject(metadata) || !isObject(metadata.features)) return;
    const { enabled } = metadata.features;
    if (!Array.isArray(enabled) || !enabled.some((flag) => isSameId(flag, 'update_1_20'))) return;
    const remaining = enabled.filter((flag) => !isSameId(flag, 'update_1_20'));
    if (remaining.length > 0) metadata.features.enabled = remaining;
    else delete metadata.features;
    context.writeJson('pack.mcmeta', metadata);
  },
);

/** What changed until the content of the experiment became part of the game. */
export const experimentChanges: Change[] = [
  {
    title: 'The pottery shards of the experiment `update_1_20` are called sherds',
    at: reference('item'),
    rename: {
      pottery_shard_archer: 'archer_pottery_sherd',
      pottery_shard_arms_up: 'arms_up_pottery_sherd',
      pottery_shard_prize: 'prize_pottery_sherd',
      pottery_shard_skull: 'skull_pottery_sherd',
    },
  },
  {
    title: 'The property `shards` of decorated pots is spelled `sherds`',
    at: type('DecoratedPot'),
    rename: { shards: 'sherds' },
  },
  {
    title: 'Suspicious sand and gravel share the block entity `brushable_block`',
    at: reference('block_entity_type'),
    rename: { suspicious_sand: 'brushable_block' },
  },
  {
    title: 'Falling cherry leaves are a single particle',
    at: reference('particle_type'),
    rename: {
      dripping_cherry_leaves: 'cherry_leaves',
      falling_cherry_leaves: 'cherry_leaves',
      landing_cherry_leaves: 'cherry_leaves',
    },
  },
  {
    title: 'The sounds of brushes depend on the block',
    at: reference('sound_event'),
    rename: {
      'item.brush.brushing': 'item.brush.brushing.generic',
      'item.brush.brush_sand_completed': 'item.brush.brushing.sand.complete',
    },
  },
];
