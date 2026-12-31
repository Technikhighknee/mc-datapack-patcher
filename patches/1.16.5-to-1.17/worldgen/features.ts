import {
  asNumber,
  createIdMapper,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  type Reporter,
  renameKey,
  replaceProperties,
  withNamespace,
} from '#patch-api';
import { chain, heightmap, uniformInteger, waterDepthThreshold } from './decorators.ts';

export const FEATURES = {
  'minecraft:oak_badlands': 'minecraft:trees_badlands',
  'minecraft:spruce_snowy': 'minecraft:trees_snowy',
  'minecraft:swamp_tree': 'minecraft:trees_swamp',
};

const renameFeature = createIdMapper(FEATURES);

const FOSSILS = ['spine', 'skull'].flatMap((part) => [1, 2, 3, 4].map((n) => `${part}_${n}`));

function simpleProvider(state: DataValue): DataObject {
  return { type: 'minecraft:simple_state_provider', state };
}

/** Converts features whose configuration changed. */
export function convertFeature(
  feature: DataObject,
  { report }: { report: Reporter },
): DataObject | undefined {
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
    case 'minecraft:nether_fossil':
      config.height ??= {
        type: 'minecraft:uniform',
        min_inclusive: { absolute: 32 },
        max_inclusive: { below_top: 2 },
      };
      return;
    case 'minecraft:netherrack_replace_blobs':
      reportLargeRadius(config.radius, report);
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
  return {
    type: 'minecraft:decorated',
    config: {
      feature: { ...tree },
      decorator: chain(
        waterDepthThreshold(max_water_depth ?? 0),
        heightmap(typeof map === 'string' ? map : 'OCEAN_FLOOR'),
      ),
    },
  };
}

/** Converts the height of columns, for example of sugar cane. */
export function convertColumnPlacer(placer: DataObject): void {
  const minimum = asNumber(placer.min_size);
  const extra = asNumber(placer.extra_size);
  if (!isSameId(placer.type, 'column_placer') || minimum === undefined || extra === undefined) {
    return;
  }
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

function reportLargeRadius(radius: DataValue | undefined, report: Reporter): void {
  const range = isObject(radius) && isObject(radius.value) ? radius.value.max_inclusive : radius;
  if ((asNumber(range) ?? 0) <= 12) return;
  report.unsupported(
    'The `radius` of `netherrack_replace_blobs` is limited to 12. Choose a smaller radius.',
  );
}

/** Follows vanilla features that Minecraft renamed, for example in the feature list of a biome. */
export function renameFeatureReferences(json: DataValue): DataValue {
  if (Array.isArray(json)) return json.map(renameFeatureReferences);
  if (typeof json === 'string') return renameFeature(json) ?? json;
  if (isObject(json)) {
    for (const key of ['feature', 'features', 'default', 'feature_true', 'feature_false']) {
      const value = json[key];
      if (value !== undefined) json[key] = renameFeatureReferences(value);
    }
    if (isObject(json.config)) renameFeatureReferences(json.config);
  }
  return json;
}
