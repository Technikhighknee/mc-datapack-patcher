import { type DataObject, isObject, renameKey } from '#patch-api';
import { createNoiseRouter } from './noise-router.ts';

/** Replaces the flags for caves and terrain variants with an explicit noise router. */
export function convertNoiseSettings(settings: DataObject): void {
  const noise = isObject(settings.noise) ? settings.noise : {};
  settings.noise_router = createNoiseRouter({
    hasAquifers: settings.aquifers_enabled === true,
    hasOreVeins: settings.ore_veins_enabled === true,
    hasNoiseCaves: settings.noise_caves_enabled === true,
    hasNoodleCaves: settings.noodle_caves_enabled === true,
    isLargeBiomes: noise.large_biomes === true,
    isEnd: noise.island_noise_override === true,
  });
  delete settings.noise_caves_enabled;
  delete settings.noodle_caves_enabled;
  delete noise.amplified;
  delete noise.large_biomes;
  delete noise.island_noise_override;
}

/** The secondary depth had a fixed range of six blocks before. */
export function convertStoneDepth(condition: DataObject): void {
  const isSecondary = condition.add_surface_secondary_depth;
  if (typeof isSecondary !== 'boolean') return;
  condition.add_surface_secondary_depth = isSecondary ? 6 : 0;
  renameKey(condition, 'add_surface_secondary_depth', 'secondary_depth_range');
}
