import {
  definePatch,
  renameIdentifiers,
  reportCommands,
  reportObjects,
  updateCommandData,
  updateCommands,
  updateItemComponent,
  updateJson,
  updateObjects,
} from '#patch-api';
import { ATTRIBUTE_IDS } from './attribute-ids.ts';
import {
  convertBoatCommand,
  convertBoatData,
  convertBoatPredicate,
  convertBoatTag,
} from './boats.ts';
import { convertFood } from './food.ts';
import { convertInstrument } from './instruments.ts';
import { replaceEmptyLootTable } from './loot-command.ts';
import { convertRecipe } from './recipes.ts';

export default definePatch({
  summary:
    'Removes attribute prefixes, simplifies recipe ingredients, splits the food component, and replaces the boat entity types.',
  packFormat: { from: 48, to: 57 },
  compatibility: 'partial',
  sources: [
    {
      title: 'Minecraft: Java Edition 1.21.2 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/2c89f2f1c9d818aa0ada03f4debb228ab72fccfc14db30d98345f064a1660a15.json',
    },
    {
      title: 'Technical changelog of the 1.21.2 snapshots (misode)',
      url: 'https://github.com/misode/technical-changes/tree/main/1.21.2',
    },
  ],
  limitations: [
    'Ingredient lists that contain tags are reported because tags are no longer allowed in lists. Create an item tag instead.',
    'Container locks are reported: they are now item predicates instead of names.',
    'Overrides of the vanilla sheep loot tables are not adapted to the new dispatch through `entities/sheep`.',
    'Invalid selectors in text components now prevent a function from loading and are not detected.',
    'Leash knots, fishing bobbers and lightning bolts can no longer be ridden with `/ride`. These commands are not detected.',
  ],
  operations: [
    renameIdentifiers({
      registry: 'attribute',
      ids: ATTRIBUTE_IDS,
      properties: ['attribute', 'type', 'id'],
      commandArguments: { attribute: 1 },
    }),

    updateJson({ title: 'Simplify recipe ingredients', in: 'recipe', update: convertRecipe }),
    reportObjects({
      in: 'recipe',
      where: (recipe) => /crafting_special_suspiciousstew$/.test(String(recipe.type)),
      message:
        'The recipe type `crafting_special_suspiciousstew` was removed. Vanilla now uses one shapeless recipe per flower.',
    }),
    updateObjects({
      title: 'Replace `crafting_special_shulkerboxcoloring` with `crafting_transmute`',
      in: 'recipe',
      where: { type: 'minecraft:crafting_special_shulkerboxcoloring' },
      update: (_recipe, { report }) =>
        report.unsupported(
          'The recipe type `crafting_special_shulkerboxcoloring` was removed. Create one `crafting_transmute` recipe per color instead.',
        ),
    }),

    updateItemComponent({
      title: 'Split the `food` component into `food`, `consumable` and `use_remainder`',
      component: 'food',
      update: convertFood,
    }),
    updateItemComponent({
      title: 'Replace the `fire_resistant` component with `damage_resistant`',
      component: 'fire_resistant',
      update: (components) => {
        if (components.has('fire_resistant')) {
          components.set('fire_resistant', { types: '#minecraft:is_fire' });
        }
        components.rename('fire_resistant', 'damage_resistant');
      },
    }),
    updateItemComponent({
      title: 'Convert the duration of inline `instrument` components and add a description',
      component: 'instrument',
      update: convertInstrument,
    }),
    updateItemComponent({
      title: 'Report the changed `lock` component',
      component: 'lock',
      update: (components, report) => {
        if (typeof components.get('lock') !== 'string') return;
        report.unsupported(
          'The `lock` component is now an item predicate instead of the name of the key. Describe the key item, for example with its `custom_name`.',
        );
      },
    }),
    reportCommands({
      pattern: /[{,]Lock:/,
      message:
        'The container field `Lock` is now `lock` and holds an item predicate instead of a name.',
    }),

    updateObjects({
      title: 'Replace the boat entity types in predicates',
      in: ['advancement', 'predicate', 'loot_table', 'item_modifier', 'enchantment'],
      update: (object, { report }) => convertBoatPredicate(object, report),
    }),
    updateJson({
      title: 'Replace the boat entity types in tags',
      in: 'tags/entity_type',
      update: convertBoatTag,
    }),
    updateCommandData({
      title: 'Replace the boat entity types in entity data',
      update: convertBoatData,
    }),
    updateCommands({
      title: 'Replace the boat entity types in `/summon` and selectors',
      update: convertBoatCommand,
    }),

    updateObjects({
      title: 'Replace `killed_by_crossbow` with `killed_by_arrow`',
      in: 'advancement',
      where: { trigger: 'minecraft:killed_by_crossbow' },
      update: (criterion) => {
        const conditions = criterion.conditions;
        criterion.trigger = 'minecraft:killed_by_arrow';
        // The new trigger also fires for bows, so the weapon must be restricted.
        criterion.conditions = {
          ...(conditions as object | undefined),
          fired_from_weapon: { items: 'minecraft:crossbow' },
        };
      },
    }),
    updateObjects({
      title: 'Rename the enchantment effect `damage_item` to `change_item_damage`',
      in: 'enchantment',
      where: { type: 'minecraft:damage_item' },
      update: (effect) => {
        effect.type = 'minecraft:change_item_damage';
      },
    }),
    updateObjects({
      title: 'Replace references to the removed loot table `minecraft:empty`',
      in: 'loot_table',
      where: { type: 'minecraft:loot_table', value: 'minecraft:empty' },
      update: (entry) => {
        entry.type = 'minecraft:empty';
        delete entry.value;
      },
    }),

    updateCommands({
      title: 'Replace the removed loot table `minecraft:empty` in `/loot`',
      commands: 'loot',
      update: replaceEmptyLootTable,
    }),

    updateJson({
      title: 'Merge the carving steps of biome `carvers`',
      in: 'worldgen/biome',
      update: (biome) => {
        if (typeof biome !== 'object' || biome === null || !('carvers' in biome)) return;
        const { carvers } = biome;
        if (typeof carvers !== 'object' || carvers === null || Array.isArray(carvers)) return;
        biome.carvers = Object.values(carvers).flat();
      },
    }),
    reportObjects({
      in: 'worldgen/placed_feature',
      where: (modifier) => /^(?:minecraft:)?carving_mask$/.test(String(modifier.type)),
      message: 'The placement modifier `carving_mask` was removed and has no equivalent.',
    }),
  ],
});
