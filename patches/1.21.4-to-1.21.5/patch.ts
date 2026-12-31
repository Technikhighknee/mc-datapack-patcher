import { definePatch, reportCommands, reportObjects, updateCommands, updateJson } from '#patch-api';
import { keepTemporaryClouds } from './area-effect-clouds.ts';
import { clearPlacedContainers } from './containers.ts';
import { convertDataPaths } from './data-paths.ts';
import { convertEntityData } from './entity-data.ts';
import { updateGameData } from './game-data.ts';
import { convertItemArguments, convertItemComponents } from './item-components.ts';
import {
  convertEntityPredicates,
  convertPotionCommand,
  convertPotionEntities,
  convertPotionTag,
} from './predicates.ts';
import {
  convertAdvancementBackground,
  convertTrimMaterial,
  convertWolfVariant,
  moveTrimPatternsToRecipes,
  renameVanillaResources,
  reportIncompleteSmithing,
  reportRemovedResources,
  swapBiomeFeatures,
} from './resources.ts';
import { quoteNumberLikeStrings, removeEscapedSlashes } from './snbt-syntax.ts';
import {
  inlineTextComponents,
  inlineTextInStorage,
  keepBooleanArguments,
} from './text-components.ts';
import { convertTextEvents } from './text-events.ts';

export default definePatch({
  summary:
    'Converts text components from JSON strings to data, renames click and hover events, combines equipment and tooltip settings, and replaces entity variants in predicates with components.',
  packFormat: { from: 61, to: 71 },
  compatibility: 'partial',
  sources: [
    {
      title: 'Minecraft: Java Edition 1.21.5 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/46889a987ab86bd7bda8481546cf4732d73793f038c44caa25fa4b7d25ec7e1d.json',
    },
    {
      title: 'Technical changes of the 1.21.5 snapshots (misode)',
      url: 'https://github.com/misode/technical-changes/tree/main/1.21.5',
    },
  ],
  limitations: [
    'Text components are only converted where the game defines them and in storages. Text in custom data is reported. Values that macros insert, and commands that read a name into a storage to insert it into another command, must be checked manually.',
    'Commands that place a container without data now clear it with `{}`, which also resets its name and lock if the same block already exists.',
    'Some entities have other defaults if a field is missing: goats have both horns, piglins pick up items, and wind charges accelerate. Add these fields explicitly if they matter.',
    'The entity predicate `stepping_on` now requires that the entity is on the ground. This is not reported.',
    'Fields that `/data remove` could not remove before, such as `CustomName`, `LootTable` or `Owner`, are now removed.',
    'Text components in `/bossbar`, `/scoreboard` and `/team` now resolve selectors, scores and data immediately.',
    'Block states in entity data that are an empty object are now invalid and not detected.',
    'Field names of entities in storages are not converted, for example after copying a whole entity into a storage.',
    'Resource packs are not migrated. Textures of advancement backgrounds and wolf variants keep their location.',
  ],
  operations: [
    updateCommands({
      title: 'Quote text that starts like a number, such as `1.21.5`, in SNBT',
      update: quoteNumberLikeStrings,
    }),
    updateCommands({
      title: 'Remove the JSON escape `\\/`, which SNBT does not know',
      update: removeEscapedSlashes,
    }),

    updateGameData({
      title: 'Convert text components from JSON strings to data',
      update: inlineTextComponents,
    }),
    updateGameData({
      title: 'Convert text components in storages from JSON strings to data',
      update: inlineTextInStorage,
    }),
    updateGameData({
      title: 'Convert `clickEvent` to `click_event` and `hoverEvent` to `hover_event`',
      update: convertTextEvents,
    }),
    updateGameData({
      title: 'Write boolean arguments of translated text as strings in commands',
      update: keepBooleanArguments,
    }),

    updateGameData({
      title: 'Replace `show_in_tooltip` and other tooltip components with `tooltip_display`',
      update: convertItemComponents,
    }),
    updateCommands({
      title: 'Replace `show_in_tooltip` and other tooltip components in item arguments',
      update: convertItemArguments,
    }),

    updateCommands({
      title: 'Keep area effect clouds without `Duration` temporary',
      commands: ['summon', 'execute'],
      update: keepTemporaryClouds,
    }),
    updateCommands({
      title: 'Split the entity type `potion` in commands',
      update: convertPotionCommand,
    }),
    updateGameData({
      title: 'Split the entity type `potion` in predicates and entity data',
      update: convertPotionEntities,
    }),
    updateJson({
      title: 'Split the entity type `potion` in tags',
      in: 'tags/entity_type',
      update: convertPotionTag,
    }),
    updateGameData({
      title: 'Convert equipment, positions and renamed fields of entities',
      update: convertEntityData,
    }),
    convertDataPaths(),
    updateGameData({
      title: 'Replace entity variants in predicates with components',
      update: convertEntityPredicates,
    }),

    updateCommands({
      title: 'Rename the item slot `horse.saddle` to `saddle`',
      commands: ['item', 'execute', 'loot'],
      update: (command) => {
        command.args = command.args.map((argument) =>
          argument === 'horse.saddle' ? 'saddle' : argument,
        );
      },
    }),
    updateCommands({
      title: 'Clear containers that `/setblock` and `/fill` place without data',
      commands: ['setblock', 'fill'],
      update: clearPlacedContainers,
    }),

    updateJson({
      title: 'Remove `textures/` and `.png` from advancement backgrounds',
      in: 'advancement',
      update: convertAdvancementBackground,
    }),
    updateJson({
      title: 'Convert wolf variants to `assets` and `spawn_conditions`',
      in: 'wolf_variant',
      update: convertWolfVariant,
    }),
    moveTrimPatternsToRecipes(),
    updateJson({
      title: 'Remove `ingredient` from trim materials',
      in: 'trim_material',
      update: convertTrimMaterial,
    }),
    updateJson({
      title: 'Report smithing recipes without required ingredients',
      in: 'recipe',
      update: reportIncompleteSmithing,
    }),
    updateJson({
      title: 'Swap `patch_sugar_cane` and `patch_pumpkin` in biomes to match the vanilla order',
      in: 'worldgen/biome',
      update: swapBiomeFeatures,
    }),
    ...renameVanillaResources,
    ...reportRemovedResources,
    reportCommands({
      pattern: /\bentity\.wolf\.howl\b/,
      message: 'The sound `entity.wolf.howl` was removed. Use another sound.',
    }),
    reportObjects({
      in: undefined,
      where: (object) =>
        Object.values(object).some((value) =>
          /^(?:minecraft:)?entity\.wolf\.howl$/.test(String(value)),
        ),
      message: 'The sound `entity.wolf.howl` was removed. Use another sound.',
    }),
  ],
});
