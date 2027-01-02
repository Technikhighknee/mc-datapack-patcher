import {
  applyChanges,
  customOperation,
  type DataValue,
  definePatch,
  isObject,
  isSameId,
  reference,
  reportCommands,
  type,
  unwrapNumberProvider,
  updateJson,
  updateObjects,
} from '#patch-api';
import { ADVANCEMENT_CHANGES } from './advancements.ts';
import { convertCommands } from './commands.ts';
import { copyItemDataWithCommands } from './copied-item-data.ts';
import { ENTITY_CHANGES } from './entities.ts';
import { RENAMED_ITEM_TAGS, RENAMED_ITEMS } from './identifiers.ts';
import { moveItemTags } from './item-tags.ts';
import { ITEM_CHANGES } from './items.ts';
import { PREDICATE_CHANGES } from './json-predicates.ts';
import { testLodestonesInInventory } from './lodestones.ts';
import { LOOT_CHANGES } from './loot-tables.ts';
import { convertParticleJson } from './particles.ts';
import { convertRecipe } from './recipes.ts';
import { toJson } from './snbt.ts';
import { convertStrongEffects } from './strong-effects.ts';

const flatten = (list: DataValue[]): DataValue[] =>
  list.flatMap((item) => (Array.isArray(item) ? flatten(item) : [item]));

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
    'Command storages have no fixed structure. Items in them are recognized if the datapack copies or writes an item there, or if a path leads through a property that only items have, such as `tag.Enchantments`. Other paths with `tag` or `Count` are reported.',
    'Items and item data that a macro inserts, for example from a score or storage, must use the new format where they are defined.',
    'Tools without damage and items without a repair cost no longer store these values, so `if data` finds them only after a change.',
    'The first slot in the chest of donkeys, mules and llamas was 2 and is now 0. Paths and checks are renumbered if the command tells the type of the entity, and reported otherwise. Items that `/data` writes into `Items` have to be renumbered by hand, which is reported.',
    'The loot function `copy_nbt` could write any item data, but its replacement only writes custom data. Commands copy the rest if they use the item modifier, or a loot table with a single item. Otherwise, it is left out and reported.',
    'Tests for an enchantment of any level use a predicate if they tell the slot of the item. Otherwise, selectors and predicates accept the levels 1 to 10, and `if data` is reported.',
    'Several `set_nbt` functions in a row used to merge nested data. Components such as `written_book_content` are now replaced as a whole by the last function.',
    'Structure files are not changed because the game upgrades them when it loads them.',
  ],
  operations: [
    updateObjects({
      title: 'The loot function `enchant_randomly` reads `options`, which had no meaning before',
      in: ['loot_tables', 'item_modifiers'],
      where: { function: 'minecraft:enchant_randomly' },
      update: (lootFunction, { report }) => {
        if (lootFunction.options === undefined) return;
        delete lootFunction.options;
        report.repaired(
          'Until 1.20.4, the game ignored `options` in `enchant_randomly`, so it was removed. The item still gets any enchantment.',
        );
      },
    }),
    updateJson({
      title: 'Write lists of item modifiers without further lists in them',
      in: 'item_modifiers',
      update: (json) => (Array.isArray(json) ? flatten(json) : json),
    }),
    moveItemTags,
    customOperation(
      'Commands copy item data that `copy_nbt` can no longer copy',
      copyItemDataWithCommands,
    ),
    applyChanges([
      {
        title: 'The item `scute` is called `turtle_scute`',
        at: reference('item'),
        rename: RENAMED_ITEMS,
      },
      {
        title: 'The item tags `axolotl_tempt_items` and `tools` have new names',
        at: reference('tags/item'),
        rename: RENAMED_ITEM_TAGS,
      },
      {
        title: 'The enchantment `sweeping` is called `sweeping_edge`',
        at: reference('enchantment'),
        rename: { sweeping: 'sweeping_edge' },
      },
      {
        title: 'The attribute `horse.jump_strength` is called `generic.jump_strength`',
        at: reference('attribute'),
        rename: { 'horse.jump_strength': 'generic.jump_strength' },
      },
      ...ITEM_CHANGES,
      ...ENTITY_CHANGES,
      ...PREDICATE_CHANGES,
      ...ADVANCEMENT_CHANGES,
      ...LOOT_CHANGES,
      {
        title: 'Structure processors write block entity data without the types of numbers',
        at: type('AppendStatic'),
        update: (modifier) => {
          if (modifier.data !== undefined) modifier.data = toJson(modifier.data);
        },
      },
    ]),
    customOperation(
      'Players jump, levitate and dig as before with effect levels above 127',
      convertStrongEffects,
    ),
    testLodestonesInInventory,
    convertCommands,
    updateJson({
      title: 'Damage type tags with `mob_projectile` also contain the new type `spit`',
      in: 'tags/damage_type',
      update: addSpit,
    }),
    updateJson({
      title: 'Convert recipe results to item stacks',
      in: 'recipes',
      update: convertRecipe,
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
    reportCommands({
      pattern:
        /\btype=(?:minecraft:)?(?:donkey|mule|(?:trader_)?llama)\b.* Items (?:set|append|prepend|insert \S+|merge) value .*\bSlot\b/,
      message:
        'The first slot in the chest of donkeys, mules and llamas is now 0 instead of 2. Subtract 2 from `Slot` in the items that this command writes.',
    }),
  ],
});

/** The spit of llamas used to cause the damage `mob_projectile`. */
function addSpit(tag: DataValue): void {
  if (!isObject(tag) || !Array.isArray(tag.values)) return;
  const ids = tag.values.map((entry) => (isObject(entry) ? entry.id : entry));
  const contains = (id: string) => ids.some((entry) => isSameId(entry, id));
  if (contains('mob_projectile') && !contains('spit')) tag.values.push('minecraft:spit');
}
