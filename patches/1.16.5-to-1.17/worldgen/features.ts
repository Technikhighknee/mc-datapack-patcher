import {
  asNumber,
  type Change,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  type Reporter,
  reference,
  renameKey,
  replaceProperties,
  type,
  type Usage,
  withNamespace,
  withoutDefaultNamespace,
} from '#patch-api';
import { chain, heightmap, uniformInteger, waterDepthThreshold } from './decorators.ts';

/** Heightmaps of the vanilla trees, which chose their height themselves. */
const TREES: Record<string, string> = {
  ...Object.fromEntries(
    [
      'acacia',
      'birch',
      'birch_bees_0002',
      'birch_bees_002',
      'birch_bees_005',
      'jungle_tree',
      'jungle_tree_no_vine',
      'mega_jungle_tree',
      'mega_pine',
      'mega_spruce',
      'oak',
      'oak_bees_0002',
      'oak_bees_002',
      'oak_bees_005',
      'pine',
      'spruce',
      'super_birch_bees_0002',
    ].map((tree) => [tree, 'OCEAN_FLOOR']),
  ),
  dark_oak: 'MOTION_BLOCKING',
  fancy_oak: 'MOTION_BLOCKING',
  fancy_oak_bees_0002: 'MOTION_BLOCKING',
  fancy_oak_bees_002: 'MOTION_BLOCKING',
  fancy_oak_bees_005: 'MOTION_BLOCKING',
  jungle_bush: 'MOTION_BLOCKING_NO_LEAVES',
};

const MAXIMUM_BLOB_RADIUS = 12;

const FOSSILS = ['spine', 'skull'].flatMap((part) => [1, 2, 3, 4].map((n) => `${part}_${n}`));

function simpleProvider(state: DataValue): DataObject {
  return { type: 'minecraft:simple_state_provider', state };
}

export const featureChanges: Change[] = [
  {
    title: 'The vanilla features for trees of some biomes were renamed',
    at: reference('worldgen/configured_feature'),
    rename: {
      oak_badlands: 'trees_badlands',
      spruce_snowy: 'trees_snowy',
      swamp_tree: 'trees_swamp',
    },
  },
  {
    title: 'Vanilla trees no longer choose their height',
    at: type('ConfiguredFeatureRef'),
    replace: placeVanillaTree,
    mentions: Object.keys(TREES),
  },
  {
    title: 'Trees, ores, fossils and other features have other settings',
    at: type('ConfiguredFeature'),
    replace: (feature, { report }) =>
      isObject(feature) ? (convertFeature(feature, report) ?? feature) : feature,
    mentions: ['config'],
  },
  {
    title: 'The height of `nether_fossil` can be configured',
    at: type('Structure'),
    update: ({ type: structure, config }) => {
      if (!isSameId(structure, 'nether_fossil') || !isObject(config)) return;
      config.height ??= {
        type: 'minecraft:uniform',
        min_inclusive: { absolute: 32 },
        max_inclusive: { below_top: 2 },
      };
    },
    mentions: ['nether_fossil'],
  },
  {
    title: 'The height of columns such as sugar cane is a number provider',
    at: type('ColumnPlacer'),
    update: convertColumnPlacer,
    mentions: ['min_size', 'extra_size'],
  },
];

/** Places a tree of the game where it placed itself, because custom features do not do this. */
function placeVanillaTree(feature: DataValue, { hasFile }: Usage): DataValue {
  if (typeof feature !== 'string') return feature;
  const name = withoutDefaultNamespace(feature);
  const map = Object.hasOwn(TREES, name) ? TREES[name] : undefined;
  // Trees of the datapack itself are converted together with their files.
  if (!map || hasFile('worldgen/configured_feature', feature)) return feature;
  const isInWater = name === 'dark_oak';
  return placeTree(feature, isInWater ? undefined : 0, map);
}

function placeTree(feature: DataValue, waterDepth: DataValue | undefined, map: string): DataObject {
  const height = heightmap(map);
  return {
    type: 'minecraft:decorated',
    config: {
      feature,
      decorator: waterDepth === undefined ? height : chain(waterDepthThreshold(waterDepth), height),
    },
  };
}

/** Converts features whose configuration changed. */
function convertFeature(feature: DataObject, report: Reporter): DataObject | undefined {
  const { type, config } = feature;
  if (typeof type !== 'string' || !isObject(config)) return;
  switch (withNamespace(type)) {
    case 'minecraft:tree':
      return convertTree(feature, config);
    case 'minecraft:ore':
      convertOre(config, 0);
      return;
    case 'minecraft:no_surface_ore':
      feature.type = 'minecraft:scattered_ore';
      convertOre(config, 1);
      return;
    case 'minecraft:emerald_ore':
      convertEmeraldOre(feature, config);
      return;
    case 'minecraft:simple_block':
      if (isObject(config.to_place) && config.to_place.Name !== undefined) {
        config.to_place = simpleProvider(config.to_place);
      }
      return;
    case 'minecraft:fossil':
      if (Object.keys(config).length === 0) replaceProperties(config, vanillaFossils());
      return;
    case 'minecraft:netherrack_replace_blobs':
      limitRadius(config, report);
      return;
  }
}

/** Trees chose their height themselves. Decorators do this now. */
function convertTree(tree: DataObject, config: DataObject): DataObject | undefined {
  if (config.leaves_provider === undefined) return;
  const { max_water_depth, heightmap: map } = config;
  renameKey(config, 'leaves_provider', 'foliage_provider');
  delete config.max_water_depth;
  delete config.heightmap;
  config.force_dirt = false;
  config.dirt_provider = simpleProvider({ Name: 'minecraft:dirt' });
  // The sapling decides on which blocks the tree grows. Oaks accept the same blocks as before.
  config.sapling_provider = simpleProvider({
    Name: 'minecraft:oak_sapling',
    Properties: { stage: '0' },
  });
  return placeTree(
    { ...tree },
    max_water_depth ?? 0,
    typeof map === 'string' ? map : 'OCEAN_FLOOR',
  );
}

/** Converts the height of columns, for example of sugar cane. */
function convertColumnPlacer(placer: DataObject): void {
  const minimum = asNumber(placer.min_size);
  const extra = asNumber(placer.extra_size);
  if (minimum === undefined || extra === undefined) return;
  delete placer.min_size;
  delete placer.extra_size;
  placer.size = {
    ...uniformInteger(minimum, minimum + extra),
    type: 'minecraft:biased_to_bottom',
  };
}

function convertOre(config: DataObject, discardChance: number): void {
  const { target, state } = config;
  if (target === undefined || state === undefined) return;
  delete config.target;
  delete config.state;
  config.targets = [{ target, state }];
  config.discard_chance_on_air_exposure = discardChance;
}

function convertEmeraldOre(feature: DataObject, config: DataObject): void {
  const { target, state } = config;
  if (!isObject(target) || target.Name === undefined || state === undefined) return;
  feature.type = 'minecraft:replace_single_block';
  const rule = { predicate_type: 'minecraft:block_match', block: target.Name };
  replaceProperties(config, [['targets', [{ target: rule, state }]]]);
}

function vanillaFossils(): [string, DataValue][] {
  return [
    ['fossil_structures', FOSSILS.map((name) => `minecraft:fossil/${name}`)],
    ['overlay_structures', FOSSILS.map((name) => `minecraft:fossil/${name}_coal`)],
    ['fossil_processors', 'minecraft:fossil_rot'],
    ['overlay_processors', 'minecraft:fossil_coal'],
    ['max_empty_corners_allowed', 4],
  ];
}

function limitRadius(config: DataObject, report: Reporter): void {
  const { radius } = config;
  const range = isObject(radius) && isObject(radius.value) ? radius.value : undefined;
  if ((asNumber(range ? range.max_inclusive : radius) ?? 0) <= MAXIMUM_BLOB_RADIUS) return;
  config.radius = range
    ? {
        type: 'minecraft:clamped',
        value: {
          source: radius,
          min_inclusive: 0,
          max_inclusive: MAXIMUM_BLOB_RADIUS,
        },
      }
    : MAXIMUM_BLOB_RADIUS;
  report.warning(
    `The \`radius\` of \`netherrack_replace_blobs\` is limited to ${MAXIMUM_BLOB_RADIUS} now, so larger blobs are smaller.`,
  );
}
