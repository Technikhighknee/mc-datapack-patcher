import {
  definePatch,
  renameIdentifiers,
  reportObjects,
  updateCommandData,
  updateCommands,
  updateJson,
  updateObjects,
} from '#patch-api';
import { convertBrokenDurability, lowerCaseStructure } from './advancements.ts';
import {
  convertCatCriterion,
  convertNestedCats,
  convertSummonedCats,
  reviewOcelotSelectors,
} from './cats.ts';
import { updateEmbeddedData } from './embedded-data.ts';
import {
  LOOT_TABLES,
  RECIPES,
  renameInCommand,
  renameInData,
  renameInJson,
  renameTagEntries,
} from './identifiers.ts';
import { convertLore } from './items.ts';
import { convertEntityProperties } from './loot.ts';
import { dataPaths } from './paths.ts';
import { moveOverrides } from './resources.ts';
import { convertMatchedVillager, convertVillagers } from './villagers.ts';

const JSON_WITH_ITEMS = ['recipes', 'loot_tables', 'advancements'];
const VILLAGER_PATH = /^(?:Profession|Career|CareerLevel|Riches|Willing)$/;

export default definePatch({
  summary:
    'Renames signs, dyes and the smooth stone slab, converts villager professions, tamed ocelots and item lore, and adapts loot tables.',
  packFormat: { from: 4, to: 4 },
  compatibility: 'partial',
  sources: [
    {
      title: 'Minecraft: Java Edition 1.14 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/1Xbq9ZdSllDNHpAXfplJdu.json',
    },
  ],
  limitations: [
    'Bone meal, ink sacs, cocoa beans and lapis lazuli are no longer dyes, because white, black, brown and blue dye are separate items now. Recipes and commands that use them as dyes keep the old items.',
    'A datapack that replaces the vanilla recipe `stone_slab` keeps its file. The recipe of the smooth stone slab is now `smooth_stone_slab`.',
    'Item lore inside text components, for example in `show_item` hover events, is not converted.',
    'Villagers no longer breed depending on `Willing`, and `Riches` was removed. Only data paths to these fields are reported.',
  ],
  operations: [
    updateCommands({
      title: 'Rename signs, dyes, slabs and recipes in commands',
      update: renameInCommand,
    }),
    updateCommandData({
      title: 'Rename signs, dyes, slabs and loot tables in item, block and entity data',
      update: renameInData,
    }),
    updateObjects({
      title: 'Rename signs, dyes, slabs, recipes and loot tables in JSON files',
      in: JSON_WITH_ITEMS,
      update: renameInJson,
    }),
    updateObjects({
      title: 'Rename signs, dyes and slabs in data inside JSON files',
      in: JSON_WITH_ITEMS,
      update: updateEmbeddedData(renameInData),
    }),
    updateJson({
      title: 'Rename signs, dyes and slabs in tags',
      in: ['tags/blocks', 'tags/items'],
      update: renameTagEntries,
    }),
    renameIdentifiers({
      registry: 'translation',
      ids: {
        'block.minecraft.sign': 'block.minecraft.oak_sign',
        'block.minecraft.stone_slab': 'block.minecraft.smooth_stone_slab',
        'item.minecraft.rose_red': 'item.minecraft.red_dye',
        'item.minecraft.cactus_green': 'item.minecraft.green_dye',
        'item.minecraft.dandelion_yellow': 'item.minecraft.yellow_dye',
      },
      properties: ['translate'],
    }),
    moveOverrides('recipes', RECIPES),
    moveOverrides('loot_tables', LOOT_TABLES),

    updateCommands({
      title: 'Convert `Profession`, `Career` and `CareerLevel` to `VillagerData`',
      update: convertVillagers,
    }),
    updateObjects({
      title: 'Convert villager professions in advancement predicates',
      in: 'advancements',
      update: (object, location) => {
        const isZombie = String(object.type).endsWith('zombie_villager');
        updateEmbeddedData((compound, report) =>
          convertMatchedVillager(compound, isZombie, report),
        )(object, location);
      },
    }),
    updateCommands({
      title: 'Report data paths to removed villager fields',
      commands: ['data', 'execute'],
      update: (command, { report }) => {
        const path = dataPaths(command).find((candidate) => VILLAGER_PATH.test(candidate));
        if (path) {
          report.unsupported(
            `The villager field \`${path}\` was removed. Professions and levels are stored as \`VillagerData.profession\` and \`VillagerData.level\` now, and the profession is an identifier instead of a number.`,
          );
        }
      },
    }),

    updateCommands({
      title: 'Summon tamed ocelots as `cat`',
      commands: 'summon',
      update: convertSummonedCats,
    }),
    updateCommandData({
      title: 'Convert tamed ocelots in entity data to `cat`',
      update: convertNestedCats,
    }),
    updateCommands({ title: 'Report selectors for `ocelot`', update: reviewOcelotSelectors }),
    updateObjects({
      title: 'Convert the `tame_animal` advancement trigger from `ocelot` to `cat`',
      in: 'advancements',
      update: (object, { report }) => convertCatCriterion(object, report),
    }),

    updateCommandData({
      title: 'Convert item lore to text components',
      update: convertLore,
    }),
    updateObjects({
      title: 'Convert item lore in data inside JSON files',
      in: JSON_WITH_ITEMS,
      update: updateEmbeddedData(convertLore),
    }),

    updateObjects({
      title: 'Write structure names in location predicates in lower case',
      in: 'advancements',
      update: lowerCaseStructure,
    }),
    updateObjects({
      title: 'Detect broken tools by a durability of `0` instead of `-1`',
      in: 'advancements',
      where: { trigger: 'minecraft:item_durability_changed' },
      update: convertBrokenDurability,
    }),
    updateObjects({
      title: 'Convert the loot condition `entity_properties` to an entity predicate',
      in: 'loot_tables',
      where: { condition: 'minecraft:entity_properties' },
      update: (condition, { report }) => convertEntityProperties(condition, report),
    }),
    reportObjects({
      in: 'recipes',
      where: ({ type }) =>
        typeof type === 'string' &&
        /^(?:minecraft:)?crafting_special_(?:banneraddpattern|repairitem)$/.test(type),
      message:
        'This special recipe type was removed. Banner patterns are applied with a loom and items are repaired with a grindstone now, so delete this recipe.',
    }),
  ],
});
