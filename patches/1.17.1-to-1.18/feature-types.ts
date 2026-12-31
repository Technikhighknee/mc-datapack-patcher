import {
  asNumber,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  type Reporter,
  visitObjects,
  withNamespace,
  withoutDefaultNamespace,
} from '#patch-api';
import { placementModifier } from './decorators.ts';

/** A configured feature together with the placement modifiers that replace its old settings. */
export interface ConvertedFeature {
  feature: DataObject;
  placement: DataObject[];
}

const AIR: DataObject = { type: 'minecraft:matching_blocks', blocks: ['minecraft:air'] };

/** Converts the configuration of a feature. Features inside of it are not converted. */
export function convertFeatureType(feature: DataObject, report: Reporter): ConvertedFeature {
  const type = typeof feature.type === 'string' ? withoutDefaultNamespace(feature.type) : '';
  const config = isObject(feature.config) ? feature.config : {};
  visitObjects(config, convertFlowerProvider);
  switch (type) {
    case 'random_patch':
    case 'flower':
    case 'no_bonemeal_flower':
      return convertPatch(type, config, report);
    case 'tree': {
      const { sapling_provider: sapling, ...others } = config;
      return withPlacement('tree', others, survives(sapling));
    }
    case 'simple_block':
      return convertSimpleBlock(config);
    case 'lake':
      return withPlacement('lake', convertLake(config.state ?? {}));
    case 'glow_lichen':
      return withPlacement(type, {
        ...config,
        can_be_placed_on: blockIds(config.can_be_placed_on),
      });
    case 'nether_forest_vegetation':
      return withPlacement(type, { ...config, spread_width: 8, spread_height: 4 });
    case 'twisting_vines':
      return withPlacement(type, { spread_width: 8, spread_height: 4, max_height: 8 });
    case 'growing_plant':
      return { feature: convertGrowingPlant(config, report), placement: [] };
    case 'small_dripstone':
      report.unsupported(
        'The feature `small_dripstone` was removed. Replace it with `pointed_dripstone`, which has other settings.',
      );
      return { feature, placement: [] };
    default:
      return { feature, placement: [] };
  }
}

function withPlacement(
  type: string,
  config: DataObject,
  ...predicates: (DataObject | undefined)[]
): ConvertedFeature {
  const conditions = predicates.filter((predicate) => predicate !== undefined);
  return {
    feature: { type: `minecraft:${type}`, config },
    placement: conditions.length > 0 ? [onlyIf(...conditions)] : [],
  };
}

function onlyIf(...predicates: DataObject[]): DataObject {
  return placementModifier('block_predicate_filter', {
    predicate: predicates.length === 1 ? predicates[0] : { type: 'minecraft:all_of', predicates },
  });
}

/** The condition that a plant can stay at its position. Only a single state can be checked. */
export function survives(provider: DataValue | undefined): DataObject | undefined {
  if (!isObject(provider) || !isSameId(provider.type, 'simple_state_provider')) return undefined;
  return { type: 'minecraft:would_survive', state: provider.state };
}

function matchingBlocks(states: DataValue | undefined, offset?: number[]): DataObject | undefined {
  const blocks = blockIds(states);
  if (blocks.length === 0) return undefined;
  return { type: 'minecraft:matching_blocks', ...(offset && { offset }), blocks };
}

function blockIds(states: DataValue | undefined): string[] {
  if (!Array.isArray(states)) return [];
  const ids = states.flatMap((state) =>
    isObject(state) && typeof state.Name === 'string' ? [withNamespace(state.Name)] : [],
  );
  return [...new Set(ids)];
}

const BELOW = [0, -1, 0];
const ABOVE = [0, 1, 0];

function convertPatch(type: string, config: DataObject, report: Reporter): ConvertedFeature {
  const placer = isObject(config.block_placer) ? config.block_placer : {};
  const isColumn = isSameId(placer.type, 'column_placer');
  const provider = config.state_provider ?? {};
  const forbidden = matchingBlocks(config.blacklist, BELOW);
  const conditions = [
    config.can_replace === true ? { type: 'minecraft:replaceable' } : AIR,
    // Columns no longer check this themselves.
    isColumn ? survives(provider) : undefined,
    matchingBlocks(config.whitelist, BELOW),
    forbidden && { type: 'minecraft:not', predicate: forbidden },
    config.need_water === true ? nextToWater() : undefined,
  ].filter((condition) => condition !== undefined);

  const xSpread = asNumber(config.xspread) ?? 7;
  const zSpread = asNumber(config.zspread) ?? 7;
  if (xSpread !== zSpread) {
    report.warning(
      `Patches can no longer have different spreads for x (${xSpread}) and z (${zSpread}). The larger one is now used for both.`,
    );
  }
  return {
    feature: {
      type: `minecraft:${type}`,
      config: {
        tries: config.tries ?? 128,
        xz_spread: Math.max(xSpread, zSpread),
        y_spread: config.yspread ?? 3,
        feature: {
          feature: isColumn
            ? blockColumn([{ height: placer.size ?? 1, provider }], 'up', AIR, false)
            : { type: 'minecraft:simple_block', config: { to_place: provider } },
          placement: [onlyIf(...conditions)],
        },
      },
    },
    placement:
      config.project === false
        ? []
        : [placementModifier('heightmap', { heightmap: 'WORLD_SURFACE_WG' })],
  };
}

function nextToWater(): DataObject {
  const sides = [
    [1, -1, 0],
    [-1, -1, 0],
    [0, -1, 1],
    [0, -1, -1],
  ];
  return {
    type: 'minecraft:any_of',
    predicates: sides.map((offset) => ({
      type: 'minecraft:matching_fluids',
      offset,
      fluids: ['minecraft:water', 'minecraft:flowing_water'],
    })),
  };
}

function blockColumn(
  layers: DataObject[],
  direction: DataValue,
  allowedPlacement: DataObject,
  prioritizeTip: boolean,
): DataObject {
  return {
    type: 'minecraft:block_column',
    config: {
      direction,
      allowed_placement: allowedPlacement,
      prioritize_tip: prioritizeTip,
      layers,
    },
  };
}

function convertSimpleBlock(config: DataObject): ConvertedFeature {
  return withPlacement(
    'simple_block',
    { to_place: config.to_place },
    matchingBlocks(config.place_on, BELOW),
    matchingBlocks(config.place_in),
    matchingBlocks(config.place_under, ABOVE),
  );
}

/** Only lava lakes had a border of stone. */
function convertLake(state: DataValue): DataObject {
  const isLava = isObject(state) && isSameId(state.Name, 'lava');
  return {
    fluid: { type: 'minecraft:simple_state_provider', state },
    barrier: {
      type: 'minecraft:simple_state_provider',
      state: { Name: isLava ? 'minecraft:stone' : 'minecraft:air' },
    },
  };
}

/** The old height included the head, which is now a layer of its own. */
function convertGrowingPlant(config: DataObject, report: Reporter): DataObject {
  const heights = Array.isArray(config.height_distribution) ? config.height_distribution : [];
  const distribution = heights.map((entry) => {
    const height = isObject(entry) ? decrement(entry.data) : undefined;
    if (isObject(entry) && height !== undefined) return { ...entry, data: height };
    report.unsupported(
      'The height of this growing plant includes the head, which is now a layer of its own. Reduce the values in `distribution` by one.',
    );
    return entry;
  });
  const allowed = config.allow_water === true ? ['minecraft:air', 'minecraft:water'] : undefined;
  return blockColumn(
    [
      {
        height: { type: 'minecraft:weighted_list', distribution },
        provider: config.body_provider,
      },
      { height: 1, provider: config.head_provider },
    ],
    config.direction ?? 'up',
    allowed ? { type: 'minecraft:matching_blocks', blocks: allowed } : AIR,
    true,
  );
}

function decrement(provider: DataValue | undefined): DataValue | undefined {
  const constant = asNumber(provider);
  if (constant !== undefined) return constant - 1;
  if (!isObject(provider)) return undefined;
  const { type, value } = provider;
  if (isSameId(type, 'constant')) return decrement(value);
  if (!isSameId(type, 'uniform') && !isSameId(type, 'biased_to_bottom')) return undefined;
  const { min_inclusive, max_inclusive } = isObject(value) ? value : {};
  const min = decrement(min_inclusive);
  const max = decrement(max_inclusive);
  if (min === undefined || max === undefined) return undefined;
  return { type, value: { min_inclusive: min, max_inclusive: max } };
}

const FLOWER_NOISE = { seed: 2345, noise: { firstOctave: 0, amplitudes: [1] } };

/** The flowers of plains and flower forests are now ordinary noise providers. */
function convertFlowerProvider(provider: DataObject): DataObject | undefined {
  if (isSameId(provider.type, 'plain_flower_provider')) {
    return {
      type: 'minecraft:noise_threshold_provider',
      ...FLOWER_NOISE,
      scale: 0.005,
      threshold: -0.8,
      high_chance: 0.33333334,
      default_state: { Name: 'minecraft:dandelion' },
      low_states: states('orange_tulip', 'red_tulip', 'pink_tulip', 'white_tulip'),
      high_states: states('poppy', 'azure_bluet', 'oxeye_daisy', 'cornflower'),
    };
  }
  if (isSameId(provider.type, 'forest_flower_provider')) {
    return {
      type: 'minecraft:noise_provider',
      ...FLOWER_NOISE,
      scale: 0.020833334,
      states: states(
        'dandelion',
        'poppy',
        'allium',
        'azure_bluet',
        'red_tulip',
        'orange_tulip',
        'white_tulip',
        'pink_tulip',
        'oxeye_daisy',
        'cornflower',
        'lily_of_the_valley',
      ),
    };
  }
  return undefined;
}

function states(...blocks: string[]): DataObject[] {
  return blocks.map((block) => ({ Name: `minecraft:${block}` }));
}
