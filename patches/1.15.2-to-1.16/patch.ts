import {
  definePatch,
  renameIdentifiers,
  reportCommands,
  updateCommandData,
  updateCommands,
  updateJson,
  updateObjects,
} from '#patch-api';
import { convertCopyNbt, convertHoneyCriterion } from './advancements.ts';
import { convertAttributeData, convertAttributePaths, convertSetAttributes } from './attributes.ts';
import {
  convertBlockArguments,
  convertBlockCondition,
  convertBlockState,
  convertJigsawData,
} from './blocks.ts';
import { updateEmbeddedData } from './embedded-data.ts';
import {
  convertAnger,
  convertDimensionConditions,
  convertDimensionPredicate,
  reportAngryWolves,
  reportRemovedPaths,
} from './entities.ts';
import {
  LOOT_TABLES,
  renameInCommand,
  renameInData,
  renameInJson,
  renameTagEntries,
} from './identifiers.ts';
import { moveOverrides } from './resources.ts';
import { convertSkullOwner, convertUuids } from './uuids.ts';

const JSON_REGISTRIES = ['recipes', 'loot_tables', 'predicates', 'advancements'];

export default definePatch({
  summary:
    'Renames attributes, zombie pigmen and structures, stores UUIDs as integer arrays, and adapts walls, jigsaw blocks and the honey trigger.',
  packFormat: { from: 5, to: 5 },
  compatibility: 'partial',
  sources: [
    {
      title: 'Minecraft: Java Edition 1.16 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/4UZdgNnwdGbkCYEHChQmzh.json',
    },
    {
      title: 'Technical changes in 1.16 (misode)',
      url: 'https://github.com/misode/technical-changes/tree/main/1.16',
    },
  ],
  limitations: [
    'Item and entity data inside text components, for example in `show_item` hover events, is not converted.',
    'Data paths to UUIDs, the dimension and the anger of mobs are reported, not migrated.',
    'Names of custom attributes are kept, but the game removes attributes that it does not know.',
    'Walls that a datapack places connect with `low` sides, even if the game would choose `tall` ones.',
  ],
  operations: [
    updateCommands({
      title: 'Rename zombie pigmen, their sounds and structures in commands',
      update: renameInCommand,
    }),
    updateCommandData({
      title: 'Rename zombie pigmen in item, block and entity data',
      update: renameInData,
    }),
    updateObjects({
      title: 'Rename zombie pigmen and the biome `nether` in JSON files',
      in: JSON_REGISTRIES,
      update: renameInJson,
    }),
    updateObjects({
      title: 'Rename zombie pigmen in data inside JSON files',
      in: JSON_REGISTRIES,
      update: updateEmbeddedData(renameInData),
    }),
    updateJson({
      title: 'Rename zombie pigmen in tags',
      in: ['tags/entity_types', 'tags/items'],
      update: renameTagEntries,
    }),
    renameIdentifiers({
      registry: 'translation',
      ids: {
        'entity.minecraft.zombie_pigman': 'entity.minecraft.zombified_piglin',
        'item.minecraft.zombie_pigman_spawn_egg': 'item.minecraft.zombified_piglin_spawn_egg',
        'biome.minecraft.nether': 'biome.minecraft.nether_wastes',
      },
      properties: ['translate'],
    }),
    moveOverrides('loot_tables', LOOT_TABLES),

    updateCommandData({
      title: 'Rename attributes in item and entity data',
      update: convertAttributeData,
    }),
    updateCommands({
      title: 'Rename attributes in data paths',
      commands: ['data', 'execute'],
      update: convertAttributePaths,
    }),
    updateObjects({
      title: 'Rename attributes in the loot function `set_attributes`',
      in: ['loot_tables'],
      where: { function: 'minecraft:set_attributes' },
      update: convertSetAttributes,
    }),
    updateObjects({
      title: 'Rename attributes in data inside JSON files',
      in: JSON_REGISTRIES,
      update: updateEmbeddedData(convertAttributeData),
    }),

    updateCommandData({
      title: 'Store the profile of player heads in `SkullOwner`',
      update: (compound, { report }) => convertSkullOwner(compound, report),
    }),
    updateCommandData({
      title: 'Convert UUIDs in item, block and entity data to integer arrays',
      update: (compound, { report }) => convertUuids(compound, report),
    }),
    updateObjects({
      title: 'Convert UUIDs in data inside JSON files to integer arrays',
      in: JSON_REGISTRIES,
      update: updateEmbeddedData((compound, report) => {
        convertSkullOwner(compound, report);
        convertUuids(compound, report);
      }),
    }),
    updateObjects({
      title: 'Copy the profile of player heads from `SkullOwner` in loot tables',
      in: 'loot_tables',
      where: { function: 'minecraft:copy_nbt' },
      update: convertCopyNbt,
    }),

    updateCommandData({
      title: 'Rename `Anger` to `AngerTime`',
      update: convertAnger,
    }),
    updateCommandData({
      title: 'Report the removed wolf field `Angry`',
      update: reportAngryWolves,
    }),
    updateCommands({
      title: 'Convert the `Dimension` of players in selectors to an identifier',
      update: convertDimensionConditions,
    }),
    updateObjects({
      title: 'Convert the `Dimension` of players in entity predicates to an identifier',
      in: JSON_REGISTRIES,
      update: convertDimensionPredicate,
    }),
    updateCommands({
      title: 'Report data paths to UUIDs, dimensions and the anger of mobs',
      commands: ['data', 'execute'],
      update: reportRemovedPaths,
    }),

    updateCommands({
      title: 'Convert the block states of walls and jigsaw blocks in commands',
      update: convertBlockArguments,
    }),
    updateCommandData({
      title: 'Convert the block states of walls and jigsaw blocks in data',
      update: convertBlockState,
    }),
    updateCommandData({
      title: 'Convert the fields `target_pool` and `attachement_type` of jigsaw blocks',
      update: convertJigsawData,
    }),
    updateObjects({
      title: 'Convert the block states of walls and jigsaw blocks in conditions',
      in: ['loot_tables', 'predicates', 'advancements'],
      update: convertBlockCondition,
    }),

    updateObjects({
      title: 'Replace the advancement trigger `safely_harvest_honey`',
      in: 'advancements',
      where: { trigger: 'minecraft:safely_harvest_honey' },
      update: convertHoneyCriterion,
    }),
    reportCommands({
      pattern: /\bhusbandry\/break_diamond_hoe\b/,
      message:
        'The vanilla advancement `husbandry/break_diamond_hoe` was removed. Use `husbandry/obtain_netherite_hoe` or define an advancement of your own.',
    }),
  ],
});
