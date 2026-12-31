import {
  createIdMapper,
  customOperation,
  definePatch,
  isObject,
  mapEmbeddedData,
  moveResources,
  reportCommands,
  reportObjects,
  updateCommands,
  updateJson,
  updateObjects,
} from '#patch-api';
import { MERGED_BIOMES, RENAMED_BIOMES } from './biome-ids.ts';
import { convertBiomesAndFeatures } from './biomes.ts';
import { convertData, convertMarkerParticle, convertNetherTravel } from './block-data.ts';
import { addContainerTypes } from './container-loot.ts';
import { convertDimension } from './dimensions.ts';

const LOOT_REGISTRIES = ['loot_tables', 'item_modifiers'];
const BIOME_REFERENCES = [...LOOT_REGISTRIES, 'predicates', 'advancements', 'dimension'];
const REMOVED_BIOME =
  'The biome `deep_warm_ocean` was removed without a replacement. Use another ocean biome.';

const mapBiome = createIdMapper({ ...RENAMED_BIOMES, ...MERGED_BIOMES });

function renameBiome(id: string): string {
  return mapBiome(id) ?? id;
}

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
    'NBT paths, for example in `/data get`, are not converted. `SpawnData` and `SpawnPotentials` are reported.',
    'Converted features follow the way Mojang converted the vanilla features. Their frequency can differ slightly.',
    'Only pairs of biomes in the datapack are checked for features in a different order. Longer cycles and conflicts with vanilla biomes that contain the same custom features are not found.',
    'The overworld is 128 blocks higher and contains additional ores. Heights in features are not adjusted.',
  ],
  operations: [
    updateCommands({
      title: 'Replace the particles `light` and `barrier` with `block_marker`',
      commands: 'particle',
      update: convertMarkerParticle,
    }),
    updateCommands({
      title: 'Convert the data of spawners in commands',
      update: (command) => {
        const end = command.freeTextStart;
        command.args = command.args.map((argument, index) =>
          index < end ? mapEmbeddedData(argument, convertData) : argument,
        );
      },
    }),
    reportCommands({
      pattern: /[\s.](?:SpawnData|SpawnPotentials)(?:[.[]|\s|$)/,
      message:
        'The data of spawners changed. In this NBT path, use `SpawnData.entity` instead of `SpawnData`, and `data.entity` and `weight` instead of `Entity` and `Weight` in `SpawnPotentials`.',
    }),
    updateObjects({
      title: 'Convert the data of spawners in JSON files',
      in: [...LOOT_REGISTRIES, 'predicates', 'advancements'],
      update: (object) => {
        for (const property of ['nbt', 'tag']) {
          const text = object[property];
          if (typeof text === 'string' && text.startsWith('{')) {
            object[property] = mapEmbeddedData(text, convertData);
          }
        }
      },
    }),
    updateJson({
      title: 'Add the `type` of containers to `set_contents` and `set_loot_table`',
      in: LOOT_REGISTRIES,
      update: (json, { report }) => addContainerTypes(json, report),
    }),
    updateObjects({
      title: 'Convert the conditions of the trigger `nether_travel`',
      in: 'advancements',
      where: { trigger: 'minecraft:nether_travel' },
      update: convertNetherTravel,
    }),
    moveResources('tags/blocks', {
      'minecraft:lava_pool_stone_replaceables': 'minecraft:lava_pool_stone_cannot_replace',
    }),

    // `renameIdentifiers` would warn about every other use of common words such as `mountains`.
    updateCommands({
      title: 'Rename biomes in `/locatebiome`',
      commands: 'locatebiome',
      update: (command) => {
        const [biome] = command.args;
        if (biome) command.args[0] = renameBiome(biome);
      },
    }),
    updateObjects({
      title: 'Rename biomes in JSON files',
      in: BIOME_REFERENCES,
      update: (object) => {
        if (typeof object.biome === 'string') object.biome = renameBiome(object.biome);
        if (!Array.isArray(object.biomes)) return;
        object.biomes = object.biomes.map((biome) =>
          typeof biome === 'string' ? renameBiome(biome) : biome,
        );
      },
    }),
    reportCommands({
      pattern: /\blocatebiome (?:minecraft:)?deep_warm_ocean\b/,
      message: REMOVED_BIOME,
    }),
    reportObjects({
      in: BIOME_REFERENCES,
      where: ({ biome }) => biome === 'minecraft:deep_warm_ocean' || biome === 'deep_warm_ocean',
      message: REMOVED_BIOME,
    }),
    moveResources('worldgen/biome', RENAMED_BIOMES),
    customOperation(
      'Split configured features into configured and placed features and convert biomes',
      convertBiomesAndFeatures,
    ),
    updateObjects({
      title: 'Remove the unused property `aquifers_enabled` of carvers',
      in: 'worldgen/configured_carver',
      update: (config) => {
        delete config.aquifers_enabled;
      },
    }),
    reportObjects({
      in: 'worldgen/configured_carver',
      where: ({ type }) => /^(?:minecraft:)?underwater_(?:cave|canyon)$/.test(String(type)),
      message:
        'Underwater carvers were removed because aquifers fill caves with water. Remove this file or use another type.',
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
    reportObjects({
      in: 'dimension',
      where: ({ settings }) => isObject(settings) && isObject(settings.noise),
      message:
        'The format of noise settings changed completely. Move `settings` to a file in `worldgen/noise_settings` that is based on the vanilla noise settings of 1.18.',
    }),
  ],
});
