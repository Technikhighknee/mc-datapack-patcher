import {
  definePatch,
  renameIdentifiers,
  reportCommands,
  updateCommandData,
  updateCommands,
  updateJson,
  updateObjects,
} from '#patch-api';
import {
  addWaterCauldron,
  convertAdventureBlocks,
  convertBlockArguments,
  convertBlockCondition,
  convertBlockState,
} from './blocks.ts';
import {
  convertReplaceItem,
  reportLargeBorder,
  reportLargeGive,
  reportLimits,
} from './commands.ts';
import { updateEmbeddedData } from './embedded-data.ts';
import {
  ADVANCEMENTS,
  LOOT_TABLES,
  RECIPES,
  renameAdvancementReferences,
  renameBlockState,
  renameInCommand,
  renameInData,
  renameInJson,
  renameTagEntries,
} from './identifiers.ts';
import { convertPredicates } from './predicates.ts';
import { moveOverrides } from './resources.ts';
import { convertDecorators, convertRandomNumber } from './worldgen/decorators.ts';
import {
  convertColumnPlacer,
  convertFeature,
  FEATURES,
  renameFeatureReferences,
} from './worldgen/features.ts';
import {
  addWorldHeight,
  convertBiomeCarvers,
  convertCarver,
  convertNoiseSettings,
  reportHeavyTemplates,
} from './worldgen/terrain.ts';

const PREDICATE_REGISTRIES = ['loot_tables', 'predicates', 'advancements'];
const JSON_REGISTRIES = ['recipes', ...PREDICATE_REGISTRIES];
const FEATURE_REGISTRIES = [
  'worldgen/biome',
  'worldgen/configured_feature',
  'worldgen/configured_structure_feature',
  'worldgen/template_pool',
];

export default definePatch({
  summary:
    'Replaces `/replaceitem`, converts item and block predicates, splits cauldrons, renames grass paths, recipes and statistics, and adapts custom world generation.',
  packFormat: { from: 6, to: 7 },
  compatibility: 'partial',
  sources: [
    {
      title: 'Minecraft: Java Edition 1.17 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/4mbISosAztOlKteu4w8QVG.json',
    },
    {
      title: 'Technical changes in 1.17 (misode)',
      url: 'https://github.com/misode/technical-changes/tree/main/1.17',
    },
    {
      title: 'Vanilla world generation files (misode)',
      url: 'https://github.com/misode/vanilla-worldgen',
    },
  ],
  limitations: [
    'Item and entity data inside text components, for example in `show_item` hover events, is not converted.',
    '`/give` is limited to 100 stacks. Only amounts above 6400 are reported, although the limit is lower for items that do not stack to 64.',
    'Vanilla ores have deepslate variants and vanilla recipes for ores have a second version. Datapacks that change ores do not cover them automatically.',
    'Vanilla trees no longer choose their height themselves. Custom features that refer to them need the decorators `water_depth_threshold` and `heightmap`.',
    'The number of fires that the removed decorator `fire` creates and the rarity of `lava_lake` above the sea level are approximated.',
  ],
  operations: [
    updateCommands({
      title: 'Rename grass paths, recipes, sounds and statistics in commands',
      update: renameInCommand,
    }),
    updateCommands({
      title: 'Convert cauldrons, grass paths and structure blocks in commands',
      update: convertBlockArguments,
    }),
    updateCommandData({
      title: 'Convert cauldrons and grass paths in item, block and entity data',
      update: (compound) => {
        convertAdventureBlocks(compound);
        convertBlockState(compound);
        renameInData(compound);
      },
    }),
    updateObjects({
      title: 'Convert cauldrons and grass paths in data inside JSON files',
      in: JSON_REGISTRIES,
      update: updateEmbeddedData((compound) => {
        convertAdventureBlocks(compound);
        convertBlockState(compound);
        renameInData(compound);
      }),
    }),
    updateObjects({
      title: 'Rename grass paths, recipes and statistics in JSON files',
      in: JSON_REGISTRIES,
      update: renameInJson,
    }),
    updateObjects({
      title: 'Follow renamed vanilla advancements',
      in: PREDICATE_REGISTRIES,
      update: renameAdvancementReferences,
    }),
    updateObjects({
      title: 'Convert conditions for cauldrons',
      in: PREDICATE_REGISTRIES,
      update: convertBlockCondition,
    }),
    updateJson({
      title: 'Rename grass paths in tags',
      in: ['tags/blocks', 'tags/items'],
      update: renameTagEntries,
    }),
    updateJson({
      title: 'Add `water_cauldron` to block tags with cauldrons',
      in: 'tags/blocks',
      update: addWaterCauldron,
    }),
    renameIdentifiers({
      registry: 'translation',
      ids: {
        'block.minecraft.grass_path': 'block.minecraft.dirt_path',
        'stat.minecraft.play_one_minute': 'stat.minecraft.play_time',
      },
      properties: ['translate'],
    }),
    moveOverrides('loot_tables', LOOT_TABLES),
    moveOverrides('recipes', RECIPES),
    moveOverrides('advancements', ADVANCEMENTS),

    updateJson({
      title: 'Convert item and block predicates to lists of items and blocks',
      in: PREDICATE_REGISTRIES,
      update: convertPredicates,
    }),
    updateCommands({
      title: 'Replace `/replaceitem` with `/item replace`',
      commands: 'replaceitem',
      update: convertReplaceItem,
    }),
    updateCommands({
      title: 'Report `/give` with more than 100 stacks',
      commands: 'give',
      update: reportLargeGive,
    }),
    updateCommands({
      title: 'Report world borders that are too large',
      commands: 'worldborder',
      update: reportLargeBorder,
    }),
    updateCommandData({
      title: 'Report entity data above the new limits',
      update: reportLimits,
    }),
    reportCommands({
      pattern: /\bdebug report\b/,
      message: 'The command `debug report` was removed. Use `perf start` and `perf stop` instead.',
    }),

    updateObjects({
      title: 'Add the minimum height and the height to dimension types',
      in: ['dimension', 'dimension_type'],
      update: addWorldHeight,
    }),
    updateObjects({
      title: 'Add the new options to noise settings',
      in: ['dimension', 'worldgen/noise_settings'],
      update: convertNoiseSettings,
    }),
    updateJson({
      title: 'Write out the shape of carvers',
      in: 'worldgen/configured_carver',
      update: convertCarver,
    }),
    updateJson({
      title: 'Write out the shape of carvers in biomes',
      in: 'worldgen/biome',
      update: convertBiomeCarvers,
    }),
    updateObjects({
      title: 'Convert random numbers in features to number providers',
      in: FEATURE_REGISTRIES,
      update: convertRandomNumber,
    }),
    updateObjects({
      title: 'Replace removed decorators and convert `range`, `heightmap` and `carving_mask`',
      in: FEATURE_REGISTRIES,
      update: convertDecorators,
    }),
    updateObjects({
      title: 'Convert trees, ores, fossils and `simple_block` features',
      in: FEATURE_REGISTRIES,
      update: convertFeature,
    }),
    updateObjects({
      title: 'Convert the height of columns such as sugar cane',
      in: FEATURE_REGISTRIES,
      update: convertColumnPlacer,
    }),
    updateJson({
      title: 'Follow renamed vanilla features',
      in: ['worldgen/biome', 'worldgen/configured_feature'],
      update: renameFeatureReferences,
    }),
    moveOverrides('worldgen/configured_feature', FEATURES),
    updateObjects({
      title: 'Convert cauldrons and grass paths in world generation',
      in: [...FEATURE_REGISTRIES, 'worldgen/configured_surface_builder', 'worldgen/processor_list'],
      update: (object) => {
        convertBlockState(object);
        renameBlockState(object);
      },
    }),
    updateObjects({
      title: 'Report elements of template pools with a weight above 150',
      in: 'worldgen/template_pool',
      update: reportHeavyTemplates,
    }),
  ],
});
