import {
  asNumber,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  type Reporter,
  renameKey,
  replaceProperties,
  type Usage,
  withoutDefaultNamespace,
} from '#patch-api';

const BASE_BLOCK = { Name: 'minecraft:dripstone_block' };
const POINTED_BLOCK = {
  Name: 'minecraft:pointed_dripstone',
  Properties: { thickness: 'tip', vertical_direction: 'up', waterlogged: 'false' },
};
const REPLACEABLE_BLOCKS = '#minecraft:dripstone_replaceable_blocks';

/** The formerly hard-coded behavior of every tree without a `below_trunk_provider`. */
const DIRT_BELOW_TRUNK = {
  type: 'minecraft:rule_based_state_provider',
  rules: [
    {
      if_true: notInTag('minecraft:cannot_replace_below_tree_trunk'),
      // biome-ignore lint/suspicious/noThenProperty: the game defines this name
      then: { type: 'minecraft:simple_state_provider', state: { Name: 'minecraft:dirt' } },
    },
  ],
};

const MAX_COLUMN_RADIUS = 16;

/** Makes settings explicit that used to be hard-coded, so features generate as before. */
export function convertFeature(feature: DataObject, { report }: Usage): void {
  const { config } = feature;
  if (typeof feature.type !== 'string' || !isObject(config)) return;
  switch (withoutDefaultNamespace(feature.type)) {
    case 'pointed_dripstone':
      feature.type = 'minecraft:speleothem';
      renameKey(config, 'chance_of_taller_dripstone', 'chance_of_taller_generation');
      addSpeleothemBlocks(config);
      break;
    case 'dripstone_cluster':
      feature.type = 'minecraft:speleothem_cluster';
      renameKey(config, 'dripstone_block_layer_thickness', 'speleothem_block_layer_thickness');
      renameKey(
        config,
        'chance_of_dripstone_column_at_max_distance_from_center',
        'chance_of_speleothem_at_max_distance_from_center',
      );
      renameKey(
        config,
        'max_distance_from_edge_affecting_chance_of_dripstone_column',
        'max_distance_from_edge_affecting_chance_of_speleothem',
      );
      addSpeleothemBlocks(config);
      break;
    case 'large_dripstone':
      config.replaceable_blocks = REPLACEABLE_BLOCKS;
      limitColumnRadius(config, report);
      break;
    case 'lake':
      config.can_place_feature = { type: 'minecraft:true' };
      config.can_replace_with_air_or_fluid = notInTag('minecraft:features_cannot_replace');
      config.can_replace_with_barrier = notInTag('minecraft:lava_pool_stone_cannot_replace');
      break;
    case 'root_system':
      config.level_test_distance = 0;
      config.max_level_deviation = 0;
      break;
    case 'multiface_growth':
      config.block ??= 'minecraft:glow_lichen';
      break;
    case 'tree':
      config.below_trunk_provider ??= structuredClone(DIRT_BELOW_TRUNK);
      break;
  }
}

function addSpeleothemBlocks(config: DataObject): void {
  config.base_block = structuredClone(BASE_BLOCK);
  config.pointed_block = structuredClone(POINTED_BLOCK);
  config.replaceable_blocks = REPLACEABLE_BLOCKS;
}

function notInTag(tag: string): DataObject {
  return {
    type: 'minecraft:not',
    predicate: { type: 'minecraft:matching_block_tag', tag },
  };
}

function limitColumnRadius(config: DataObject, report: Reporter): void {
  const radius = config.column_radius;
  const isLimited = Array.from(numbersIn(radius)).every((number) => number <= MAX_COLUMN_RADIUS);
  if (radius === undefined || isLimited) return;
  config.column_radius = {
    type: 'minecraft:clamped',
    source: radius,
    min_inclusive: (isObject(radius) && asNumber(radius.min_inclusive)) || 1,
    max_inclusive: MAX_COLUMN_RADIUS,
  };
  report.warning(
    `Large dripstone can no longer have a radius above ${MAX_COLUMN_RADIUS}, so \`column_radius\` was limited.`,
  );
}

function* numbersIn(value: DataValue | undefined): Generator<number> {
  const number = asNumber(value);
  if (number !== undefined) yield number;
  else if (Array.isArray(value)) for (const item of value) yield* numbersIn(item);
  else if (isObject(value)) for (const child of Object.values(value)) yield* numbersIn(child);
}

/**
 * The rarity values per input range. The patch notes describe the two mappers the other way
 * around; these are the values of the 26.1.2 server and of the migrated vanilla functions.
 */
const RARITIES: Record<string, { thresholds: number[]; rarities: number[] }> = {
  type_1: { thresholds: [-0.5, 0, 0.5], rarities: [0.75, 1, 1.5, 2] },
  type_2: { thresholds: [-0.75, -0.5, 0.5, 0.75], rarities: [0.5, 0.75, 1, 2, 3] },
};

/** Expresses `weird_scaled_sampler` as `abs(rarity * noise(position / rarity))` per interval. */
export function convertWeirdScaledSampler(sampler: DataObject, { report }: Usage): void {
  if (!isSameId(sampler.type, 'weird_scaled_sampler')) return;
  const mapper = RARITIES[String(sampler.rarity_value_mapper)];
  const { input, noise } = sampler;
  if (!mapper || input === undefined || noise === undefined) {
    report.unsupported(
      'The density function `weird_scaled_sampler` was removed. Replace it with `interval_select`.',
    );
    return;
  }
  const select = {
    type: 'minecraft:interval_select',
    input,
    thresholds: mapper.thresholds,
    functions: mapper.rarities.map((rarity) => ({
      type: 'minecraft:mul',
      argument1: rarity,
      argument2: {
        type: 'minecraft:noise',
        noise,
        xz_scale: 1 / rarity,
        y_scale: 1 / rarity,
      },
    })),
  };
  replaceProperties(sampler, [
    ['type', 'minecraft:abs'],
    ['argument', select],
  ]);
}
