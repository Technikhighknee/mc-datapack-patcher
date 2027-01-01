import { applyChanges, definePatch, isSameId, reference, type } from '#patch-api';
import { blockTriggerChange } from './advancement-triggers.ts';
import { copySplitDamageTypes, extendDamageTypeTags } from './damage-types.ts';
import { experimentChanges, removeExperimentFlag } from './experiments.ts';
import { itemDisplayChange } from './item-displays.ts';
import { keepRemovedLines, signChange } from './signs.ts';
import { extendBlocksReplacedByTrees, tagChanges } from './tags.ts';
import { recipeNameChanges } from './vanilla-recipes.ts';
import { replaceMusicOfVanillaBiomes, worldgenChanges } from './worldgen.ts';

export default definePatch({
  summary:
    'Moves sign text to `front_text`, replaces the `smithing` recipe type and the `alternative` condition, and adapts item displays and advancement triggers.',
  packFormat: { from: 12, to: 15 },
  compatibility: 'partial',
  sources: [
    {
      title: 'Minecraft: Java Edition 1.20 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/5H9cyCzH4WBnbGxXljfxwY.json',
    },
    {
      title: 'Technical changes in 1.20 (misode)',
      url: 'https://github.com/misode/technical-changes/tree/main/1.20',
    },
  ],
  limitations: [
    'Players can now edit signs that were placed without text, unless they are waxed.',
    'Display entities apply changes of `transformation` at a slightly different time, and drop the previous values if `interpolation_duration` is 0. This is not reported.',
  ],
  operations: [
    removeExperimentFlag,
    extendBlocksReplacedByTrees,
    replaceMusicOfVanillaBiomes,
    applyChanges([
      signChange,
      itemDisplayChange,
      {
        title: 'The recipe type `smithing_transform` replaces `smithing`',
        at: type('Recipe'),
        update: (recipe) => {
          if (!isSameId(recipe.type, 'smithing')) return;
          recipe.type = 'minecraft:smithing_transform';
          // An empty list requires the slot for the smithing template to be empty.
          recipe.template = [];
        },
        mentions: ['smithing'],
      },
      ...recipeNameChanges,
      {
        title: 'The loot condition `alternative` is called `any_of`',
        at: reference('loot_condition_type'),
        rename: { alternative: 'any_of' },
      },
      blockTriggerChange,
      ...worldgenChanges,
      ...tagChanges,
      ...experimentChanges,
    ]),
    keepRemovedLines,
    extendDamageTypeTags,
    copySplitDamageTypes,
  ],
});
