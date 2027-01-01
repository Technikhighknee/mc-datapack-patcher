import {
  type Change,
  type DataObject,
  isObject,
  isTrue,
  type PatchContext,
  type,
} from '#patch-api';
import { createNoiseRouter } from './noise-router.ts';
import { createTerrainFunctions } from './terrain-functions.ts';

/** Replaces the flags for caves and terrain variants with an explicit noise router. */
export function convertNoiseSettings(
  settings: DataObject,
  id: string,
  context: PatchContext,
): void {
  const noise = isObject(settings.noise) ? settings.noise : {};
  settings.noise_router = createNoiseRouter({
    hasAquifers: settings.aquifers_enabled === true,
    hasOreVeins: settings.ore_veins_enabled === true,
    hasNoiseCaves: settings.noise_caves_enabled === true,
    hasNoodleCaves: settings.noodle_caves_enabled === true,
    isLargeBiomes: noise.large_biomes === true,
    isEnd: noise.island_noise_override === true,
    ownFunctions: createTerrainFunctions(context, id, noise),
  });
  delete settings.noise_caves_enabled;
  delete settings.noodle_caves_enabled;
  delete noise.amplified;
  delete noise.large_biomes;
  delete noise.island_noise_override;
}

export const surfaceRuleChanges: Change[] = [
  {
    title: 'The `secondary_depth_range` of surface rules replaces `add_surface_secondary_depth`',
    at: type('StoneDepthCondition'),
    rename: { add_surface_secondary_depth: 'secondary_depth_range' },
    // The range was always six blocks before.
    values: {
      add_surface_secondary_depth: { convert: (isSecondary) => (isTrue(isSecondary) ? 6 : 0) },
    },
  },
];
