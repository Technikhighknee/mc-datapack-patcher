import { definePatch, moveResources, renameIdentifiers } from '#patch-api';
import { keepDefaultRotation } from './block-rotation.ts';
import { migrateDimensionTypes } from './dimension-types.ts';
import { migrateFeatures } from './features.ts';
import {
  migrateTextComponents,
  renameVillagerSlots,
  reportOtherChanges,
  requireFoodForPiercing,
} from './other-changes.ts';
import { migrateRandomPatches } from './random-patches.ts';
import { migrateRecipes, RENAMED_RECIPE_ADVANCEMENTS, RENAMED_RECIPES } from './recipes.ts';
import {
  keepBlocksOfDirtTag,
  renameBlockTagReferences,
  reportTagsWithoutReplacement,
} from './tags.ts';
import { addClocks, migrateTimeCommands } from './time.ts';
import { migrateVariants } from './variants.ts';

export default definePatch({
  summary:
    'Moves time to world clocks, updates special recipes, block tags, animal variants and world generation features, and keeps the rotation of signs and banners.',
  packFormat: { from: [94, 1], to: [101, 1] },
  compatibility: 'partial',
  sources: [
    {
      title: 'Minecraft: Java Edition 26.1 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/4ace2852c44a19e2849d481ba3d816ca5f0b4c97f13aa91641e41398d2ba03bf.json',
    },
  ],
  limitations: [
    'Text components with `nbt` are only reported, because the type of the shown data is not known.',
    'Recipes of the types `crafting_special_armordye` and `crafting_special_bannerduplicate` are reported, because they now need one recipe per item or color.',
    'Baby animals of custom variants need new textures in the resource pack. The names are reported.',
    'Named times and block tags in values that a macro inserts are not converted.',
    'Structure files (`.nbt`) are not changed.',
  ],
  operations: [
    ...migrateTimeCommands,
    ...addClocks,
    migrateDimensionTypes,

    ...migrateRecipes,
    moveResources('recipe', RENAMED_RECIPES),
    moveResources('advancement', RENAMED_RECIPE_ADVANCEMENTS),
    renameIdentifiers({
      registry: 'recipe',
      ids: RENAMED_RECIPES,
      properties: ['recipe', 'recipes'],
      commandArguments: { recipe: 2 },
    }),
    renameIdentifiers({
      registry: 'advancement',
      ids: RENAMED_RECIPE_ADVANCEMENTS,
      properties: ['parent'],
      commandArguments: { advancement: 3 },
    }),

    ...renameBlockTagReferences,
    ...keepBlocksOfDirtTag,
    ...reportTagsWithoutReplacement,

    ...migrateFeatures,
    ...migrateRandomPatches,
    ...keepDefaultRotation,

    ...migrateVariants,
    ...renameVillagerSlots,
    requireFoodForPiercing,
    ...migrateTextComponents,
    ...reportOtherChanges,
  ],
});
