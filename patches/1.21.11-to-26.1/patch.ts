import { applyChanges, definePatch } from '#patch-api';
import { keepRotationInCommands, keepRotationInData } from './block-rotation.ts';
import { migrateDimensionTypes } from './dimension-types.ts';
import { featureChanges } from './features.ts';
import {
  fallDamageChange,
  loomChange,
  requireFoodForPiercing,
  slotChanges,
  textChanges,
} from './other-changes.ts';
import { migrateRandomPatches } from './random-patches.ts';
import { recipeChanges, removeGeneralRecipes } from './recipes.ts';
import { reportTagsWithoutReplacement, tagChanges } from './tags.ts';
import { addClocks, clockChanges, migrateTimeCommands } from './time.ts';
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
    'Text components with `nbt` show text with quotation marks if nothing in the datapack tells that it is text. These cases are reported.',
    'Baby animals of custom variants need new textures in the resource pack. The names are reported.',
    'Named times and block tags in values that a macro inserts are not converted.',
    'Structure files (`.nbt`) are not changed.',
  ],
  operations: [
    ...migrateTimeCommands,
    ...addClocks,
    migrateDimensionTypes,
    ...reportTagsWithoutReplacement,
    removeGeneralRecipes,
    applyChanges([
      ...clockChanges,
      ...recipeChanges,
      ...tagChanges,
      ...featureChanges,
      keepRotationInData,
      ...slotChanges,
      requireFoodForPiercing,
      textChanges,
      loomChange,
      fallDamageChange,
    ]),
    keepRotationInCommands,
    ...migrateRandomPatches,
    ...migrateVariants,
  ],
});
