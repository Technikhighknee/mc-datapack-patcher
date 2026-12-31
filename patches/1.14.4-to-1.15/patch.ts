import {
  definePatch,
  reportCommands,
  reportRemovedTags,
  updateCommands,
  updateObjects,
} from '#patch-api';
import { convertBookPredicate, reviewAnyItemPredicates } from './enchanted-books.ts';
import { moveOverrides } from './resources.ts';
import { renameSugarRecipe, renameSugarRecipeArgument } from './sugar.ts';

export default definePatch({
  summary:
    'Separates the enchantments of enchanted books in item predicates and follows the renamed sugar recipe.',
  packFormat: { from: 4, to: 5 },
  compatibility: 'partial',
  sources: [
    {
      title: 'Minecraft: Java Edition 1.15 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/4jOJMiXawj3dxTM8qAw4qT.json',
    },
  ],
  limitations: [
    'Enchantment conditions without an item are only reported for the trigger `inventory_changed`, the common case that involves enchanted books.',
  ],
  operations: [
    updateObjects({
      title: 'Match the content of enchanted books with `stored_enchantments`',
      in: ['advancements', 'loot_tables'],
      update: convertBookPredicate,
    }),
    updateObjects({
      title: 'Report enchantment conditions that no longer match enchanted books',
      in: 'advancements',
      where: { trigger: 'minecraft:inventory_changed' },
      update: (criterion, { report }) => reviewAnyItemPredicates(criterion, report),
    }),
    updateCommands({
      title: 'Rename the recipe `sugar` in commands',
      commands: 'recipe',
      update: renameSugarRecipeArgument,
    }),
    updateObjects({
      title: 'Rename the recipe `sugar` in advancements',
      in: 'advancements',
      update: renameSugarRecipe,
    }),
    moveOverrides('recipes', { 'minecraft:sugar': 'minecraft:sugar_from_sugar_cane' }),
    reportRemovedTags({ registry: 'tags/blocks', tags: ['dirt_like'] }),
    reportCommands({
      pattern:
        /\b(?:playsound|stopsound)\b.*\bentity\.parrot\.imitate\.(?:enderman|panda|polar_bear|wolf|zombie_pigman)\b/,
      message:
        'Parrots no longer imitate this mob, so the sound was removed. Play the ambient sound of the mob instead.',
    }),
  ],
});
