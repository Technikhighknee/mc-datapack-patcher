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
import { triggerChanges } from './triggers.ts';

export default definePatch({
  summary:
    'Renames biomes, converts spawners, loot functions and particles, and splits configured features into configured and placed features.',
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
    'Noise settings and surface builders are reported, not migrated. The terrain system was replaced completely.',
    'Several old biomes were merged. Conditions for them now also match the biome they were merged into.',
    'Structure files (`.nbt`) are not converted. The game updates spawners in them when it loads them.',
    'Converted features follow the way Mojang converted the vanilla features. Their frequency can differ slightly.',
    'Only pairs of biomes in the datapack are checked for features in a different order. Longer cycles and conflicts with vanilla biomes that contain the same custom features are not found.',
    'The overworld is 128 blocks higher and contains additional ores. Heights in features are not adjusted.',
  ],
  operations: [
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
    updateJson({
      title: 'Report surface builders',
      in: 'worldgen/configured_surface_builder',
      update: (_, { report }) =>
        report.unsupported(
          'Surface builders were removed. Add the blocks of this surface to the `surface_rule` of your noise settings.',
        ),
    }),
    moveInlineContent({
      title: 'Move inline noise settings to separate files',
      in: 'dimension',
      at: ['generator', 'settings'],
      to: 'worldgen/noise_settings',
      where: ({ noise }) => isObject(noise),
    }),
    updateJson({
      title: 'Report noise settings',
      in: 'worldgen/noise_settings',
      update: (settings, { report }) => {
        if (!isObject(settings)) return;
        report.unsupported(
          'The format of noise settings changed completely. Start with the vanilla noise settings of 1.18 and apply your changes to them.',
        );
      },
    }),
  ],
});
