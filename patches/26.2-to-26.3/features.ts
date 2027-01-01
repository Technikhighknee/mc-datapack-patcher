import {
  asNumber,
  type Change,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  type Reporter,
  replaceProperties,
  type,
  type Usage,
  withoutDefaultNamespace,
} from '#patch-api';
import * as hardCoded from './hard-coded-features.ts';

interface MovedPlacement {
  placement: DataValue[];
  /** Set if the vanilla feature was removed. */
  feature?: DataValue;
}

/**
 * Vanilla features that no longer choose their positions themselves. The vanilla placed features
 * do that now, so other placed features that use these features need the same placement.
 */
const MOVED_PLACEMENTS: Record<string, MovedPlacement> = {
  kelp: hardCodedPlacement(hardCoded.kelp()),
  seagrass_short: hardCodedPlacement(hardCoded.seagrass(0.3)),
  seagrass_slightly_less_short: hardCodedPlacement(hardCoded.seagrass(0.4)),
  seagrass_mid: hardCodedPlacement(hardCoded.seagrass(0.6)),
  seagrass_tall: hardCodedPlacement(hardCoded.seagrass(0.8)),
  sea_pickle: hardCodedPlacement(hardCoded.seaPickle(20)),
  crimson_forest_vegetation: netherVegetation(8, 4),
  warped_forest_vegetation: netherVegetation(8, 4),
  nether_sprouts: netherVegetation(8, 4),
  crimson_forest_vegetation_bonemeal: netherVegetation(3, 1, 'minecraft:crimson_forest_vegetation'),
  warped_forest_vegetation_bonemeal: netherVegetation(3, 1, 'minecraft:warped_forest_vegetation'),
  nether_sprouts_bonemeal: netherVegetation(3, 1, 'minecraft:nether_sprouts'),
  twisting_vines: hardCodedPlacement(hardCoded.twistingVines(8, 4, 8)),
  twisting_vines_bonemeal: hardCoded.twistingVines(3, 1, 2),
  weeping_vines: hardCodedPlacement(hardCoded.weepingVines()),
  desert_well: hardCodedPlacement(hardCoded.desertWell()),
  glowstone_extra: hardCodedPlacement(hardCoded.glowstoneBlob()),
  basalt_pillar: hardCodedPlacement(hardCoded.basaltPillar()),
};

/** The largest offset and repetition count that placement modifiers accept. */
const MAX_OFFSET = 16;

export const featureChanges: Change[] = [
  {
    title: 'The settings of features are not in `config`, and some types consist of others now',
    at: type('ConfiguredFeature'),
    replace: (feature, { report }) =>
      isObject(feature) ? convertFeature(feature, report) : feature,
    mentions: ['config'],
  },
  {
    title: 'The placement modifier `random_offset` became `offset`, which has separate axes',
    at: type('PlacementModifier'),
    update: convertRandomOffset,
    mentions: ['random_offset'],
  },
  {
    title: 'Features of the game such as kelp no longer contain their placement',
    at: type('PlacedFeature'),
    update: extendPlacement,
    mentions: Object.keys(MOVED_PLACEMENTS),
  },
];

function convertFeature(feature: DataObject, report: Reporter): DataValue {
  const { type: id, config } = feature;
  if (typeof id !== 'string' || !isObject(config)) return feature;
  switch (withoutDefaultNamespace(id)) {
    case 'kelp':
      return withPlacement(hardCoded.kelp());
    case 'seagrass':
      return withPlacement(hardCoded.seagrass(asNumber(config.probability) ?? 0));
    case 'sea_pickle':
      return withPlacement(hardCoded.seaPickle(config.count ?? 0));
    case 'nether_forest_vegetation':
      return convertNetherForestVegetation(feature, config, report);
    case 'twisting_vines':
      return convertTwistingVines(feature, config, report);
    case 'weeping_vines':
      return withPlacement(hardCoded.weepingVines());
    case 'glowstone_blob':
      return withPlacement(hardCoded.glowstoneBlob());
    case 'basalt_pillar':
      return withPlacement(hardCoded.basaltPillar());
    case 'basalt_columns':
      return hardCoded.basaltColumns(config.reach ?? 0, config.height ?? 0);
    case 'coral_tree':
      return hardCoded.coralShape('minecraft:coral_tree');
    case 'coral_claw':
      return hardCoded.coralShape('minecraft:coral_claw');
    case 'coral_mushroom':
      return hardCoded.coralMushroom();
    case 'desert_well':
      return withPlacement(hardCoded.desertWell());
    case 'sculk_patch': {
      const { catalyst_chance, extra_rare_growths, ...patch } = config;
      return hardCoded.sculkPatch(
        { type: id, ...patch },
        catalyst_chance ?? 0,
        extra_rare_growths ?? 0,
      );
    }
  }
  replaceProperties(feature, [['type', id], ...Object.entries(config)]);
  return feature;
}

/** Features have no placement of their own, so a sequence with a single step adds it. */
function withPlacement({ feature, placement }: hardCoded.PlacedFeature): DataObject {
  return { type: 'minecraft:sequence', features: [{ feature, placement }] };
}

function convertNetherForestVegetation(
  feature: DataObject,
  config: DataObject,
  report: Reporter,
): DataValue {
  const width = asNumber(config.spread_width) ?? 0;
  const height = asNumber(config.spread_height) ?? 0;
  if (Math.max(width, height) > MAX_OFFSET) return reportSpread(feature, report);
  return withPlacement(
    hardCoded.netherForestVegetation(config.state_provider ?? null, width, height),
  );
}

function convertTwistingVines(
  feature: DataObject,
  config: DataObject,
  report: Reporter,
): DataValue {
  const width = asNumber(config.spread_width) ?? 0;
  const height = asNumber(config.spread_height) ?? 0;
  if (Math.max(width, height) > MAX_OFFSET) return reportSpread(feature, report);
  return withPlacement(hardCoded.twistingVines(width, height, asNumber(config.max_height) ?? 1));
}

function reportSpread(feature: DataObject, report: Reporter): DataValue {
  report.unsupported(
    `The feature type \`${feature.type}\` was removed, and its spread is larger than ${MAX_OFFSET} blocks. Rebuild it with several placed features.`,
  );
  return feature;
}

/** Converts the placement modifier `random_offset`, which used one setting for both x and z. */
function convertRandomOffset(modifier: DataObject): void {
  if (!isSameId(modifier.type, 'random_offset')) return;
  const { xz_spread = 0, y_spread = 0 } = modifier;
  replaceProperties(modifier, [
    ['type', 'minecraft:offset'],
    ['x', xz_spread],
    ['y', y_spread],
    ['z', structuredClone(xz_spread)],
  ]);
}

function extendPlacement(placedFeature: DataObject, { hasFile }: Usage): void {
  const { feature, placement } = placedFeature;
  if (typeof feature !== 'string' || !Array.isArray(placement)) return;
  const moved = MOVED_PLACEMENTS[withoutDefaultNamespace(feature)];
  if (!moved || hasFile('worldgen/configured_feature', feature)) return;
  placedFeature.feature = structuredClone(moved.feature ?? feature);
  placement.push(...structuredClone(moved.placement));
}

function hardCodedPlacement({ placement }: hardCoded.PlacedFeature): MovedPlacement {
  return { placement };
}

function netherVegetation(width: number, height: number, feature?: string): MovedPlacement {
  return { ...hardCodedPlacement(hardCoded.netherForestVegetation({}, width, height)), feature };
}
