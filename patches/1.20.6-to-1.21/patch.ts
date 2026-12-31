import {
  definePatch,
  renameDirectories,
  reportCommands,
  reportObjects,
  reportRemovedFeatureFlag,
  reportRemovedTags,
  updateCommandData,
  updateCommands,
  updateItemComponent,
  updateObjects,
} from '#patch-api';
import {
  convertAttributeCommand,
  convertComponentModifiers,
  convertEntityAttributes,
  convertSetAttributes,
} from './attributes.ts';
import {
  convertEnchantmentPredicateArguments,
  convertEnchantmentPredicates,
} from './enchantments.ts';
import { convertLootObject } from './loot.ts';

const LOOT_REGISTRIES = ['loot_table', 'predicate', 'item_modifier', 'advancement'];

export default definePatch({
  summary:
    'Renames legacy plural directories, replaces attribute modifier UUIDs with identifiers, and adapts loot and predicates to data-driven enchantments.',
  packFormat: { from: 41, to: 48 },
  compatibility: 'partial',
  sources: [
    {
      title: 'Minecraft: Java Edition 1.21 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/36b2b78bc395c27a36ac37b2387429122896c69be0d344685c03f3d8e6ddc263.json',
    },
    {
      title: 'Java Edition 1.21 (Minecraft Wiki)',
      url: 'https://minecraft.wiki/w/Java_Edition_1.21',
    },
  ],
  limitations: [
    'Commands stored as text, for example in click events or command block data, are not migrated.',
    'The renamed sound events of the ominous trial spawner are not migrated.',
    'The new `campfire` damage type was split from `in_fire`. Datapacks that detect campfire damage through `in_fire` are not adapted.',
    'Attribute modifier UUIDs that are only known at runtime (function macros) are reported, not migrated.',
    'Projectile `power` vectors have no equivalent and are reported.',
  ],
  operations: [
    renameDirectories({
      structures: 'structure',
      advancements: 'advancement',
      recipes: 'recipe',
      loot_tables: 'loot_table',
      predicates: 'predicate',
      item_modifiers: 'item_modifier',
      functions: 'function',
      'tags/functions': 'tags/function',
      'tags/items': 'tags/item',
      'tags/blocks': 'tags/block',
      'tags/entity_types': 'tags/entity_type',
      'tags/fluids': 'tags/fluid',
      'tags/game_events': 'tags/game_event',
    }),

    updateCommands({
      title: 'Replace the UUID and name in `/attribute ... modifier` with an identifier',
      commands: 'attribute',
      update: convertAttributeCommand,
    }),
    updateItemComponent({
      title: 'Replace the UUID and name in the `attribute_modifiers` component with an identifier',
      component: 'attribute_modifiers',
      update: convertComponentModifiers,
    }),
    updateObjects({
      title: 'Give the modifiers of the `set_attributes` loot function identifiers',
      in: LOOT_REGISTRIES,
      where: { function: 'minecraft:set_attributes' },
      update: (lootFunction, { report }) => convertSetAttributes(lootFunction, report),
    }),
    updateCommandData({
      title: 'Convert `Attributes` entity data to the new `attributes` format',
      update: (compound, { report }) => convertEntityAttributes(compound, report),
    }),

    updateObjects({
      title: 'Adapt loot functions, conditions and entity targets',
      in: LOOT_REGISTRIES,
      update: convertLootObject,
    }),
    updateCommandData({
      title: 'Adapt inline loot functions and conditions in commands',
      commands: ['loot', 'item', 'execute'],
      update: convertLootObject,
    }),
    updateObjects({
      title: 'Rename `enchantment` to `enchantments` in enchantment predicates',
      in: LOOT_REGISTRIES,
      update: convertEnchantmentPredicates,
    }),
    updateCommands({
      title: 'Rename `enchantment` to `enchantments` in item predicate arguments',
      update: convertEnchantmentPredicateArguments,
    }),

    reportObjects({
      in: LOOT_REGISTRIES,
      where: (object) =>
        'minecraft:attribute_modifiers' in object &&
        'predicates' in object === false &&
        hasModifierPredicate(object['minecraft:attribute_modifiers']),
      message:
        'Predicates on attribute modifiers used UUIDs and names, which no longer exist. Rewrite this predicate to use the modifier `id`.',
    }),
    reportCommands({
      pattern: /(?<![\w:#/."'])Attributes(?=[[.\s]|$)/,
      message:
        'This data path uses the entity field `Attributes`, which is now `attributes` with a different structure.',
    }),
    reportCommands({
      pattern: /\bShotFromCrossbow\b/,
      message: 'The projectile field `ShotFromCrossbow` was removed. Use the new `weapon` field.',
    }),
    reportCommands({
      pattern: /(?:fireball|wind_charge|wither_skull)\b.*\bpower\b/,
      message:
        'The projectile field `power` (a vector) was replaced by the number `acceleration_power`. Combine it with `Motion` to keep the direction.',
    }),
    reportRemovedTags({ registry: 'tags/item', tags: ['music_discs'] }),
    reportRemovedFeatureFlag('update_1_21'),
  ],
});

function hasModifierPredicate(value: unknown): boolean {
  return (
    typeof value === 'object' && value !== null && /"(?:uuid|name)":/.test(JSON.stringify(value))
  );
}
