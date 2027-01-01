import {
  type Change,
  cloneData,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  type,
  type Usage,
} from '#patch-api';

const SEAGRASS = 'minecraft:seagrass_simple';
const SEAGRASS_FEATURE: DataObject = {
  type: 'minecraft:simple_block',
  config: {
    to_place: {
      type: 'minecraft:simple_state_provider',
      state: { Name: 'minecraft:seagrass' },
    },
  },
};

export const WORLD_GENERATION_CHANGES: Change[] = [
  {
    title: 'The carvers of biomes are a list without steps',
    at: type('Biome'),
    update: (biome) => {
      const { carvers } = biome;
      if (isObject(carvers)) biome.carvers = Object.values(carvers).flat() as DataValue[];
    },
    mentions: ['carvers'],
  },
  {
    title: 'The placed feature `seagrass_simple`, which placed nothing since 1.18, was removed',
    at: type('Biome'),
    update: (biome, { hasFile }) => {
      if (!Array.isArray(biome.features)) return;
      if (hasFile('worldgen/placed_feature', SEAGRASS)) return;
      biome.features = biome.features.map((step) =>
        Array.isArray(step)
          ? step.filter((feature) => !isSameId(feature, 'seagrass_simple'))
          : step,
      );
    },
    mentions: ['seagrass_simple'],
  },
  {
    title: 'The configured feature `seagrass_simple` was removed, so placed features contain it',
    at: type('PlacedFeature'),
    update: (placed, { hasFile }) => {
      if (!isSameId(placed.feature, 'seagrass_simple')) return;
      if (hasFile('worldgen/configured_feature', SEAGRASS)) return;
      placed.feature = cloneData(SEAGRASS_FEATURE);
    },
    mentions: ['seagrass_simple'],
  },
  {
    title: 'The placement modifier `carving_mask` was removed',
    at: type('PlacedFeature'),
    update: replaceCarvingMask,
    mentions: ['carving_mask'],
  },
];

/**
 * The modifier returned every block that a carver removed. Carvers leave `cave_air`, so checking
 * many random blocks finds most of them.
 */
const RANDOM_CARVED_BLOCKS: DataObject[] = [
  { type: 'minecraft:count', count: 256 },
  { type: 'minecraft:count', count: 256 },
  { type: 'minecraft:in_square' },
  {
    type: 'minecraft:height_range',
    height: {
      type: 'minecraft:uniform',
      min_inclusive: { above_bottom: 0 },
      max_inclusive: { below_top: 0 },
    },
  },
  {
    type: 'minecraft:block_predicate_filter',
    predicate: { type: 'minecraft:matching_blocks', blocks: 'minecraft:cave_air' },
  },
];

function replaceCarvingMask(feature: DataObject, { report }: Usage): void {
  const { placement } = feature;
  if (!Array.isArray(placement)) return;
  feature.placement = placement.flatMap((modifier): DataValue[] => {
    if (!isObject(modifier) || !isSameId(modifier.type, 'carving_mask')) return [modifier];
    if (modifier.step === 'liquid') {
      report.info(
        'This feature only appeared in underwater caves, which the game no longer carves since 1.18. It still places nothing.',
      );
      return [{ type: 'minecraft:count', count: 0 }];
    }
    report.warning(
      'The placement modifier `carving_mask` was removed. This feature now checks random blocks for caves, so it appears less often and not in the same places. Blocks that other features placed in caves are not found.',
    );
    return RANDOM_CARVED_BLOCKS.map(cloneData);
  });
}
