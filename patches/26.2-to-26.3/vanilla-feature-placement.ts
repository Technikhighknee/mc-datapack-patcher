import {
  customOperation,
  type DataObject,
  type DataValue,
  visitObjects,
  withNamespace,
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
  'minecraft:kelp': hardCodedPlacement(hardCoded.kelp()),
  'minecraft:seagrass_short': hardCodedPlacement(hardCoded.seagrass(0.3)),
  'minecraft:seagrass_slightly_less_short': hardCodedPlacement(hardCoded.seagrass(0.4)),
  'minecraft:seagrass_mid': hardCodedPlacement(hardCoded.seagrass(0.6)),
  'minecraft:seagrass_tall': hardCodedPlacement(hardCoded.seagrass(0.8)),
  'minecraft:sea_pickle': hardCodedPlacement(hardCoded.seaPickle(20)),
  'minecraft:crimson_forest_vegetation': netherVegetation(8, 4),
  'minecraft:warped_forest_vegetation': netherVegetation(8, 4),
  'minecraft:nether_sprouts': netherVegetation(8, 4),
  'minecraft:crimson_forest_vegetation_bonemeal': netherVegetation(
    3,
    1,
    'minecraft:crimson_forest_vegetation',
  ),
  'minecraft:warped_forest_vegetation_bonemeal': netherVegetation(
    3,
    1,
    'minecraft:warped_forest_vegetation',
  ),
  'minecraft:nether_sprouts_bonemeal': netherVegetation(3, 1, 'minecraft:nether_sprouts'),
  'minecraft:twisting_vines': hardCodedPlacement(hardCoded.twistingVines(8, 4, 8)),
  'minecraft:twisting_vines_bonemeal': hardCoded.twistingVines(3, 1, 2),
  'minecraft:weeping_vines': hardCodedPlacement(hardCoded.weepingVines()),
  'minecraft:desert_well': hardCodedPlacement(hardCoded.desertWell()),
  'minecraft:glowstone_extra': hardCodedPlacement(hardCoded.glowstoneBlob()),
  'minecraft:basalt_pillar': hardCodedPlacement(hardCoded.basaltPillar()),
};

export const extendPlacementOfVanillaFeatures = customOperation(
  'Add the placement that vanilla features such as kelp no longer contain',
  (context) => {
    const ownFeatures = new Set(
      context.resources('worldgen/configured_feature').map((file) => file.id),
    );
    for (const { path } of context.resources('worldgen')) {
      const json = path.endsWith('.json') ? context.readJson(path) : undefined;
      if (json === undefined) continue;
      context.writeJson(
        path,
        visitObjects(json, (object) => extendPlacement(object, ownFeatures)),
      );
    }
  },
);

function extendPlacement(placedFeature: DataObject, ownFeatures: Set<string>): void {
  const { feature, placement } = placedFeature;
  if (typeof feature !== 'string' || !Array.isArray(placement)) return;
  const id = withNamespace(feature);
  const moved = MOVED_PLACEMENTS[id];
  if (!moved || ownFeatures.has(id)) return;
  placedFeature.feature = structuredClone(moved.feature ?? feature);
  placement.push(...structuredClone(moved.placement));
}

function hardCodedPlacement({ placement }: hardCoded.PlacedFeature): MovedPlacement {
  return { placement };
}

function netherVegetation(width: number, height: number, feature?: string): MovedPlacement {
  return { ...hardCodedPlacement(hardCoded.netherForestVegetation({}, width, height)), feature };
}
