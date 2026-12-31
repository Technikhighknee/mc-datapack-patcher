import {
  definePatch,
  isObject,
  moveResources,
  renameDirectories,
  renameIdentifiers,
  renameKey,
  reportCommands,
  updateCommandData,
  updateCommands,
  updateJson,
  updateObjects,
} from '#patch-api';
import { convertAdvancement } from './advancements.ts';
import { convertBiome, convertSpawnCount } from './biomes.ts';
import {
  convertBlockStateOrProvider,
  convertBlockStatePaths,
  convertNamedBlockStates,
} from './block-states.ts';
import { convertCarver } from './carvers.ts';
import { markDamageTags } from './damage-tags.ts';
import { convertFeature, convertRandomOffset } from './features.ts';
import { convertInlineArguments, convertItemData, convertTrimMaterial } from './item-data.ts';
import { convertLootTable, convertModifier, convertModifierFile } from './item-modifiers.ts';
import { convertCondition, convertConditionFile } from './loot-conditions.ts';
import { reportInvalidLootReferences } from './loot-references.ts';
import { convertNoiseSettingsAndDensityFunctions } from './noise-settings.ts';
import { convertNoise } from './noises.ts';
import { convertCookingTime } from './recipes.ts';
import { moveTagDirectories, renameTags, reportTagsWithoutReplacement } from './tags.ts';
import { extendPlacementOfVanillaFeatures } from './vanilla-feature-placement.ts';
import { convertTradeSet, convertVillagerTrade } from './villager-trades.ts';

const WORLD_GENERATION = [
  'worldgen',
  // Dimensions may contain noise settings.
  'dimension',
];

const RENAMED_TRADES = {
  'minecraft:cartographer/3/emerald_and_compass_ocean_explorer_map':
    'minecraft:cartographer/3/emerald_and_compass_ocean_monument_map',
  'minecraft:cartographer/3/emerald_and_compass_trial_chamber_map':
    'minecraft:cartographer/3/emerald_and_compass_buried_trial_chambers_map',
};

export default definePatch({
  summary:
    'Converts world generation, loot tables, predicates, number providers and advancements to the formats of 26.3.',
  packFormat: { from: [107, 1], to: [121, 0] },
  compatibility: 'partial',
  sources: [
    {
      title: 'Minecraft: Java Edition 26.3 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/26-3.json',
    },
  ],
  limitations: [
    'Density functions and noises are now calculated with single precision, so terrain can differ slightly from the terrain of 26.2.',
    'Features that no longer have a built-in placement, such as kelp and basalt pillars, are rebuilt with the vanilla components of 26.3. They place the same blocks in the same areas, but not at the same positions for the same seed.',
    'Packs that replace the vanilla features for bone meal on nylium (such as `crimson_forest_vegetation_bonemeal`) no longer change anything, because the game uses `nylium_bonemeal` now.',
    'Template pool elements of the type `feature_pool_element` can now connect to jigsaw blocks with any target name instead of only `minecraft:bottom`. Template pools that depend on this are not detected.',
    'The game now resolves text components and click events of signs only with `allow_op_features`. Signs in structure files are not adapted.',
    'Commands that swing arms no longer reset the attack strength, and the animation of `/swing` no longer depends on the held item.',
    'The slot source `contents` now includes empty slots, which matters if it is limited with `limit_slots`.',
    'Several commands, such as `/give` with too many items or `/tick step`, now fail instead of returning 0, and `/team join` only counts entities that changed their team. Functions that store these results are not detected.',
    'Numbers with type suffixes in `nbt` strings of JSON files are not adapted to the new types of furnace and brewing stand data.',
    'The palettes of custom trim materials must be moved to `textures/palettes/trim` in the resource pack.',
    'Straw beds use the default rules in custom dimensions and biomes, because 26.2 has no setting for them.',
  ],
  operations: [
    ...renameTags,

    updateObjects({
      title: 'Rename `Name` and `Properties` of block states and shorten provider types',
      in: [...WORLD_GENERATION, 'enchantment'],
      update: convertBlockStateOrProvider,
    }),
    updateObjects({
      title: 'Rename the fields of block states in particles and entity data',
      in: undefined,
      update: convertNamedBlockStates,
    }),
    updateCommandData({
      title: 'Rename the fields of block states in commands',
      update: convertNamedBlockStates,
    }),
    updateCommands({
      title: 'Rename the fields of block states in data paths',
      update: convertBlockStatePaths,
    }),

    convertNoiseSettingsAndDensityFunctions,
    updateObjects({
      title: 'Convert noise parameters',
      in: 'worldgen',
      update: convertNoise,
    }),
    updateObjects({
      title: 'Convert carvers',
      in: ['worldgen/configured_carver', 'worldgen/biome'],
      update: (carver, { report }) => convertCarver(carver, report),
    }),
    extendPlacementOfVanillaFeatures,
    updateObjects({
      title: 'Move the settings of features out of `config` and rebuild removed feature types',
      in: 'worldgen',
      update: (feature, { report }) => convertFeature(feature, report),
    }),
    updateObjects({
      title: 'Replace the placement modifier `random_offset` with `offset`',
      in: 'worldgen',
      update: convertRandomOffset,
    }),
    updateObjects({
      title: 'Combine `minCount` and `maxCount` of mob spawns',
      in: ['worldgen/biome', 'worldgen/structure'],
      update: convertSpawnCount,
    }),
    updateJson({
      title: 'Move the mob spawns of biomes into environment attributes',
      in: 'worldgen/biome',
      update: convertBiome,
    }),
    updateObjects({
      title: 'Rename `explodes` of the environment attribute `gameplay/bed_rule`',
      in: ['worldgen/biome', 'dimension_type', 'timeline'],
      update: (rule) => {
        if (rule.can_sleep !== undefined) renameKey(rule, 'explodes', 'destroy_on_use');
      },
    }),
    renameDirectories({
      'worldgen/configured_feature': 'worldgen/feature',
      'worldgen/configured_carver': 'worldgen/carver',
    }),
    moveTagDirectories,

    updateObjects({
      title: 'Mark the tags in damage predicates with `#`',
      in: undefined,
      update: markDamageTags,
    }),
    updateCommandData({
      title: 'Mark the tags in inline damage predicates with `#`',
      commands: ['execute', 'item', 'loot'],
      update: markDamageTags,
    }),
    updateJson({
      title: 'Convert loot tables',
      in: 'loot_table',
      update: convertLootTable,
    }),
    updateJson({
      title: 'Convert item modifiers',
      in: 'item_modifier',
      update: convertModifierFile,
    }),
    updateJson({
      title: 'Convert predicates',
      in: 'predicate',
      update: convertConditionFile,
    }),
    updateObjects({
      title: 'Convert the requirements of enchantment effects',
      in: 'enchantment',
      update: (effect) => {
        const { requirements } = effect;
        if (requirements !== undefined) effect.requirements = convertCondition(requirements);
      },
    }),
    updateJson({
      title: 'Convert advancements',
      in: 'advancement',
      update: (advancement, { report }) => convertAdvancement(advancement, report),
    }),
    moveResources('villager_trade', RENAMED_TRADES),
    renameIdentifiers({
      registry: 'villager trade',
      ids: RENAMED_TRADES,
      properties: ['trades', 'values', 'id'],
      in: ['trade_set', 'tags/villager_trade'],
    }),
    updateJson({
      title: 'Convert villager trades',
      in: 'villager_trade',
      update: convertVillagerTrade,
    }),
    updateJson({
      title: 'Convert the number of trades in trade sets',
      in: 'trade_set',
      update: convertTradeSet,
    }),
    updateCommands({
      title: 'Convert inline predicates, item modifiers and loot tables in commands',
      commands: ['execute', 'item', 'loot'],
      update: (command) => {
        const { args, name } = command;
        const isExecute = name.endsWith('execute');
        convertInlineArguments(
          command,
          (index) => !isExecute || args[index - 1] === 'predicate',
          (value) => {
            if (isExecute) return convertCondition(value);
            if (name.endsWith('item')) return convertModifier(value);
            convertLootTable(value);
            return value;
          },
        );
      },
    }),

    updateJson({
      title: 'Set the cooking time that is now required',
      in: 'recipe',
      update: convertCookingTime,
    }),
    updateJson({
      title: 'Convert trim materials',
      in: 'trim_material',
      update: (material, { report }) => {
        if (isObject(material)) convertTrimMaterial(material, report);
      },
    }),
    ...convertItemData,

    reportInvalidLootReferences,
    ...reportTagsWithoutReplacement,
    reportCommands({
      pattern: /\bschedule clear \S*#/,
      message:
        'The command `schedule clear` no longer accepts function tags. Clear the scheduled functions individually.',
    }),
    reportCommands({
      pattern: /\bpublish (?:true|false) (?:survival|creative|adventure|spectator)\b/,
      message:
        'The command `publish` no longer accepts a game mode. Remove it and use `defaultgamemode` instead.',
    }),
    reportCommands({
      pattern: /\bAssignProfessionWhenSpawned\b/,
      message: 'The villager field `AssignProfessionWhenSpawned` was removed. Remove it.',
    }),
  ],
});
