import {
  asNumber,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  type Reporter,
  replaceProperties,
  withoutDefaultNamespace,
} from '#patch-api';
import * as hardCoded from './hard-coded-features.ts';

/** The largest offset and repetition count that placement modifiers accept. */
const MAX_OFFSET = 16;

export function convertFeature(feature: DataObject, report: Reporter): DataValue {
  const { type, config } = feature;
  if (typeof type !== 'string' || !isObject(config)) return feature;
  switch (withoutDefaultNamespace(type)) {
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
        { type, ...patch },
        catalyst_chance ?? 0,
        extra_rare_growths ?? 0,
      );
    }
  }
  replaceProperties(feature, [['type', type], ...Object.entries(config)]);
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
export function convertRandomOffset(modifier: DataObject): void {
  if (!isSameId(modifier.type, 'random_offset')) return;
  const { xz_spread = 0, y_spread = 0 } = modifier;
  replaceProperties(modifier, [
    ['type', 'minecraft:offset'],
    ['x', xz_spread],
    ['y', y_spread],
    ['z', structuredClone(xz_spread)],
  ]);
}
