import { applyChanges, argument, definePatch, updateCommands, updateJson } from '#patch-api';
import { clearPlacedContainers } from './containers.ts';
import { ENTITY_CHANGES, keepDefaultsOfSummonedClouds } from './entities.ts';
import { EQUIPMENT_CHANGES } from './equipment.ts';
import { PREDICATE_CHANGES } from './predicates.ts';
import {
  convertTrimMaterial,
  convertWolfVariant,
  moveTrimPatternsToRecipes,
  RESOURCE_CHANGES,
  reportCatTags,
  reportIncompleteSmithing,
  swapBiomeFeatures,
} from './resources.ts';
import { quoteNumberLikeStrings, removeEscapedSlashes } from './snbt-syntax.ts';
import { TEXT_CHANGES } from './text.ts';
import { TOOLTIP_CHANGES } from './tooltips.ts';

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
    'Values that macros insert, and commands that read a name into a storage to insert it into another command, must be checked manually.',
    'Commands that place a container without data now clear it with `{}`, which also resets its name and lock if the same block already exists.',
    'Entities that are summoned without equipment now drop equipment that they get later with a chance of 8.5 %, which was 0 % before.',
    'Zombie villagers that are summoned without `VillagerData` no longer have a random profession.',
    'The entity predicate `stepping_on` now requires that the entity is on the ground. This is not reported.',
    'Fields that `/data remove` could not remove before, such as `CustomName`, `LootTable` or `Owner`, are now removed.',
    'Text components in `/bossbar`, `/scoreboard` and `/team` now resolve selectors, scores and data immediately.',
    'Block states in entity data that are an empty object are now invalid and not detected.',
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
    updateCommands({
      title: 'Clouds of `execute summon` still disappear immediately',
      commands: 'execute',
      update: keepDefaultsOfSummonedClouds,
    }),

    applyChanges([
      ...TEXT_CHANGES,
      ...TOOLTIP_CHANGES,
      ...EQUIPMENT_CHANGES,
      ...ENTITY_CHANGES,
      ...PREDICATE_CHANGES,
      ...RESOURCE_CHANGES,
      {
        title: 'The slot `horse.saddle` is called `saddle`',
        at: [argument('item_slot'), argument('item_slots')],
        rewrite: (slot) => (slot === 'horse.saddle' ? 'saddle' : slot),
        mentions: ['horse.saddle'],
      },
    ]),

    updateCommands({
      title: 'Clear containers that `/setblock` and `/fill` place without data',
      commands: ['setblock', 'fill'],
      update: clearPlacedContainers,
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
    reportCatTags,
  ],
});
