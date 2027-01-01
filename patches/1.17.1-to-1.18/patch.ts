import {
  applyChanges,
  customOperation,
  definePatch,
  isObject,
  moveInlineContent,
  updateJson,
} from '#patch-api';
import { identifierChanges } from './biome-ids.ts';
import { convertBiomesAndFeatures } from './biomes.ts';
import { blockDataChanges } from './block-data.ts';
import { removeUnderwaterCarvers } from './carvers.ts';
import { containerLootChanges } from './container-loot.ts';
import { convertDimension } from './dimensions.ts';
import { moveStructuresOfBiomes } from './structures.ts';
import { convertTerrain } from './terrain.ts';
import { triggerChanges } from './triggers.ts';

export default definePatch({
  summary:
    'Renames biomes, converts spawners, loot functions and particles, splits configured features into configured and placed features, and moves the terrain of biomes to the noise settings.',
  packFormat: { from: 7, to: 8 },
  compatibility: 'partial',
  sources: [
    {
      title: 'Minecraft: Java Edition 1.18 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/44gLpA5GWIunAaj7VVnArT.json',
    },
    {
      title: 'Technical changes in the snapshots of 1.18 (misode)',
      url: 'https://github.com/misode/technical-changes',
    },
  ],
  limitations: [
    'Terrain no longer depends on the biome. Dimensions whose biomes have different heights get the shape of the vanilla overworld or an average height.',
    'Minecraft 1.18 and 1.18.1 cannot generate structures in other biomes than vanilla. The patch keeps this information in biome tags, which work from 1.18.2.',
    'Several old biomes were merged. Conditions for them now also match the biome they were merged into.',
    'Structure files (`.nbt`) are not converted. The game updates spawners in them when it loads them.',
    'Converted features follow the way Mojang converted the vanilla features. Their frequency can differ slightly.',
    'Only pairs of biomes in the datapack are checked for features in a different order. Longer cycles and conflicts with vanilla biomes that contain the same custom features are not found.',
    'The overworld is 128 blocks higher and contains additional ores. Heights in features are not adjusted.',
  ],
  operations: [
    moveInlineContent({
      title: 'Move inline noise settings to separate files',
      in: 'dimension',
      at: ['generator', 'settings'],
      to: 'worldgen/noise_settings',
      where: ({ noise }) => isObject(noise),
    }),
    customOperation(
      'Move the terrain and the surface of biomes to the noise settings',
      convertTerrain,
    ),
    customOperation('Move the structures of biomes to biome tags', moveStructuresOfBiomes),
    removeUnderwaterCarvers,
    applyChanges([
      ...blockDataChanges,
      ...containerLootChanges,
      ...triggerChanges,
      ...identifierChanges,
    ]),
    customOperation(
      'Split configured features into configured and placed features and convert biomes',
      convertBiomesAndFeatures,
    ),
    updateJson({
      title: 'Remove the unused property `aquifers_enabled` of carvers',
      in: 'worldgen/configured_carver',
      update: (carver) => {
        if (!isObject(carver)) return;
        for (const settings of [carver, carver.config]) {
          if (isObject(settings)) delete settings.aquifers_enabled;
        }
      },
    }),
    updateJson({
      title: 'Convert the biome sources of dimensions',
      in: 'dimension',
      update: (dimension, { report }) => convertDimension(dimension, report),
    }),
  ],
});
