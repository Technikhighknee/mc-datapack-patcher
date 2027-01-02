import {
  applyChanges,
  component,
  components,
  customOperation,
  definePatch,
  isObject,
  isSameId,
  type PatchContext,
  parseSelector,
  reference,
  type,
  updateCommands,
  updateJson,
  updateObjects,
  withoutDefaultNamespace,
} from '#patch-api';
import { armorChange } from './armor.ts';
import { ATTRIBUTE_IDS } from './attribute-ids.ts';
import { BOAT_CHANGES } from './boats.ts';
import { removeLevelsOfZero } from './enchantments.ts';
import { convertFood } from './food.ts';
import { invisibleIconChange } from './icons.ts';
import { convertInstrument } from './instruments.ts';
import { LOCK_CHANGES } from './locks.ts';
import { replaceEmptyLootTable } from './loot-command.ts';
import { convertRecipe } from './recipes.ts';
import { moveSheepToOneTable } from './sheep.ts';
import { removeInvalidSelector } from './text.ts';
import { WORLD_GENERATION_CHANGES } from './world-generation.ts';

const COLORS =
  'white orange magenta light_blue yellow lime pink gray light_gray cyan purple blue brown green red black'.split(
    ' ',
  );
const STEW_FLOWERS =
  'allium azure_bluet blue_orchid cornflower dandelion lily_of_the_valley orange_tulip oxeye_daisy pink_tulip poppy red_tulip torchflower white_tulip wither_rose'.split(
    ' ',
  );
const REPLACED_RECIPES = ['crafting_special_shulkerboxcoloring', 'crafting_special_suspiciousstew'];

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
    'Containers can only be locked with the exact text component of the key. Keys whose name has a color or another format no longer open them.',
    'Features that were placed with `carving_mask` appear in random blocks of caves instead of all of them.',
  ],
  operations: [
    customOperation('All sheep use one loot table that chooses their color', moveSheepToOneTable),
    updateCommands({
      title: 'Report vehicles that nobody can ride anymore',
      commands: 'ride',
      update: ({ args }, { report }) => {
        const vehicle = args[1] === 'mount' ? parseSelector(args[2] ?? '') : undefined;
        const type = vehicle?.options.find(({ name, isNegated }) => name === 'type' && !isNegated);
        const id = withoutDefaultNamespace(type?.value.trim() ?? '');
        if (!/^(?:leash_knot|fishing_bobber|lightning_bolt)$/.test(id)) return;
        report.unsupported(
          `Entities can no longer ride \`${id}\` with \`/ride\`. Let them ride an invisible entity such as an \`item_display\` at the same position instead.`,
        );
      },
    }),
    updateJson({ title: 'Simplify recipe ingredients', in: 'recipe', update: convertRecipe }),
    customOperation(
      'Remove special recipes that the game replaced with ordinary ones',
      removeSpecialRecipes,
    ),

    applyChanges([
      invisibleIconChange,
      {
        title: 'Every color of shulker boxes and every suspicious stew has its own recipe',
        at: reference('recipe'),
        becomes: {
          shulker_box_coloring: { ids: COLORS.map((color) => `minecraft:${color}_shulker_box`) },
          suspicious_stew: {
            ids: STEW_FLOWERS.map((flower) => `minecraft:suspicious_stew_from_${flower}`),
          },
        },
      },
      {
        title: 'Attributes have no prefix such as `generic.`',
        at: reference('attribute'),
        rename: ATTRIBUTE_IDS,
      },
      ...BOAT_CHANGES,
      ...LOCK_CHANGES,
      ...WORLD_GENERATION_CHANGES,
      {
        title: 'The component `food` was split into `food`, `consumable` and `use_remainder`',
        at: components(),
        updateComponents: convertFood,
        mentions: ['food'],
        paths: {
          food: {
            path: '"minecraft:food"',
            parts: ['food', 'consumable', 'use_remainder'].map((name) => `"minecraft:${name}"`),
          },
        },
      },
      armorChange,
      {
        title: 'Items cannot have enchantments of level 0, and glint with a component instead',
        at: components(),
        updateComponents: removeLevelsOfZero,
        mentions: ['enchantments', 'stored_enchantments'],
      },
      {
        title: 'Loot tables use empty entries instead of the item `air`',
        at: type('ItemPoolEntry'),
        update: (entry) => {
          if (!isSameId(entry.name, 'air')) return;
          entry.type = 'minecraft:empty';
          delete entry.name;
        },
        mentions: ['air'],
      },
      {
        title: 'Inline instruments have a description and a duration in seconds',
        at: components(),
        updateComponents: convertInstrument,
        mentions: ['instrument'],
      },
      {
        title: 'Text components cannot contain invalid selectors',
        at: type('TextObject'),
        update: removeInvalidSelector,
        mentions: ['selector'],
      },
      {
        title: 'The component `fire_resistant` is called `damage_resistant`',
        at: reference('data_component_type'),
        rename: { fire_resistant: 'damage_resistant' },
      },
      {
        title: 'The component `damage_resistant` names the types of damage',
        at: component('fire_resistant'),
        update: (resistance) => {
          resistance.types = '#minecraft:is_fire';
        },
        mentions: ['fire_resistant'],
      },
      {
        title: 'The enchantment effect `damage_item` is called `change_item_damage`',
        at: [
          reference('enchantment_entity_effect_type'),
          reference('enchantment_location_based_effect_type'),
        ],
        rename: { damage_item: 'change_item_damage' },
      },
      {
        title: 'Two sounds of goat horns were removed',
        at: reference('sound_event'),
        removed: {
          'item.goat_horn.play':
            'The sound `item.goat_horn.play` was removed. Use one of `item.goat_horn.sound.0` to `item.goat_horn.sound.7`.',
          'entity.goat.screaming.horn_break':
            'The sound `entity.goat.screaming.horn_break` was removed. Use `entity.goat.horn_break`.',
        },
      },
    ]),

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
  ],
});

/** The game has one recipe per color or flower now, so the special ones are no longer needed. */
function removeSpecialRecipes(context: PatchContext): void {
  for (const { path } of context.resources('recipe')) {
    const recipe = path.endsWith('.json') ? context.readJson(path) : undefined;
    if (!isObject(recipe)) continue;
    const isReplaced = REPLACED_RECIPES.some((type) => isSameId(recipe.type, type));
    if (!isReplaced) continue;
    context
      .reportAt(path)
      .info(
        `This recipe of the type \`${recipe.type}\` was removed, because the game itself has ordinary recipes with the same result since 1.21.2.`,
      );
    context.delete(path);
  }
}
