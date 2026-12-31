import {
  customOperation,
  definePatch,
  isObject,
  updateCommands,
  updateJson,
  updateObjects,
} from '#patch-api';
import { convertAdvancement } from './advancements.ts';
import { convertCommand } from './commands.ts';
import { convertEntity } from './game-data.ts';
import { currentEnchantmentId } from './identifiers.ts';
import { convertItemTags } from './item-tags.ts';
import { convertPredicates } from './json-predicates.ts';
import { convertLoot } from './loot-tables.ts';
import { convertParticleJson } from './particles.ts';
import { convertRecipe } from './recipes.ts';
import { toJson } from './snbt.ts';
import { convertText } from './text-components.ts';
import { unwrapNumberProvider } from './worldgen.ts';

const PREDICATE_DIRECTORIES = ['advancements', 'item_modifiers', 'loot_tables', 'predicates'];

export default definePatch({
  summary:
    'Converts item NBT to item components in commands and JSON files, and updates item predicates, recipe results, loot functions, particles, block positions and renamed identifiers.',
  packFormat: { from: 26, to: 41 },
  compatibility: 'partial',
  sources: [
    {
      title: 'Minecraft: Java Edition 1.20.5 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/c311328d8158e29df18a46716a6a2072481fc90f91fa4ca77b1605c462a9dc59.json',
    },
  ],
  limitations: [
    'Command storages have no fixed structure. Items in them are converted if they have an `id` and `Count` or `tag`, or if a path leads through a typical field such as `Items`. Other paths with `tag` or `Count` are reported.',
    'Items and item data that a macro inserts, for example from a score or storage, must use the new format where they are defined.',
    'Tools without damage and items without a repair cost no longer store these values, so `if data` finds them only after a change.',
    'Paths and `nbt=` checks with the inventory slots of donkeys, mules and llamas are not renumbered. The first chest slot was 2 and is now 0.',
    'Paths to `Color` of area effect clouds are not converted because other entities also have a `Color`. It is now `potion_contents.custom_color`.',
    'Llama spit now has the damage type `spit` instead of `mob_projectile`. Predicates and tags for damage types are not changed.',
    'Checks that test whether an item has at least a certain enchantment, regardless of the level, cannot be expressed with `nbt=` and are reported.',
    'Several `set_nbt` functions in a row used to merge nested data. Components such as `written_book_content` are now replaced as a whole by the last function.',
    'Predicates for the durability of tools now also match unbreakable tools. This is not reported.',
    'Structure files are not changed because the game upgrades them when it loads them.',
  ],
  operations: [
    customOperation(
      'Rename the item `scute` and the item tags `axolotl_tempt_items` and `tools`',
      convertItemTags,
    ),
    updateJson({
      title: 'Convert recipe results to item stacks',
      in: 'recipes',
      update: convertRecipe,
    }),
    updateObjects({
      title: 'Rename the enchantment `sweeping` to `sweeping_edge`',
      in: PREDICATE_DIRECTORIES,
      update: (object) => {
        const { enchantment, enchantments } = object;
        if (typeof enchantment === 'string') object.enchantment = currentEnchantmentId(enchantment);
        if (Array.isArray(enchantments)) {
          object.enchantments = enchantments.map((id) =>
            typeof id === 'string' ? currentEnchantmentId(id) : id,
          );
        }
      },
    }),
    updateJson({
      title: 'Convert item, block, fluid and location predicates',
      in: PREDICATE_DIRECTORIES,
      update: (json, { report }) => convertPredicates(json, report),
    }),
    updateJson({
      title: 'Convert advancement icons',
      in: 'advancements',
      update: (advancement, { report }) => convertAdvancement(advancement, report),
    }),
    updateJson({
      title: 'Convert loot functions and references to loot tables',
      in: ['loot_tables', 'item_modifiers'],
      update: (json, { report }) => convertLoot(json, report),
    }),
    updateJson({
      title: 'Convert items and data paths in the text components of JSON files',
      in: PREDICATE_DIRECTORIES,
      update: (json, { report }) => convertText(json, { report }),
    }),
    updateObjects({
      title: 'Unwrap the `value` of int and float providers',
      in: ['worldgen', 'dimension_type'],
      update: unwrapNumberProvider,
    }),
    updateObjects({
      title: 'Rename the options of biome particles',
      in: 'worldgen/biome',
      update: convertParticleJson,
    }),
    updateObjects({
      title: 'Convert block entity data in structure processors',
      in: 'worldgen/processor_list',
      where: { type: 'minecraft:append_static' },
      update: (modifier, { report }) => {
        if (isObject(modifier.data)) {
          modifier.data = toJson(convertEntity(modifier.data, undefined, { report }));
        }
      },
    }),
    updateCommands({
      title: 'Convert item data, particles, entity data and data paths in commands',
      update: convertCommand,
    }),
  ],
});
