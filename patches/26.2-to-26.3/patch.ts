import { applyChanges, definePatch, renameDirectories, reportCommands } from '#patch-api';
import { advancementChanges } from './advancements.ts';
import { environmentChanges } from './biomes.ts';
import { blockStateChanges } from './block-states.ts';
import { carverChange } from './carvers.ts';
import { featureChanges } from './features.ts';
import { itemAndBlockChanges } from './items-and-blocks.ts';
import { lootChanges } from './loot.ts';
import { reportRecursiveReferences } from './loot-references.ts';
import { convertNoiseSettingsAndDensityFunctions } from './noise-settings.ts';
import { noiseChange } from './noises.ts';
import { moveTagDirectories, reportTagsWithoutEffect, tagChanges } from './tags.ts';

export default definePatch({
  summary:
    'Converts world generation, loot tables, predicates, number providers and advancements to the formats of 26.3.',
  packFormat: { from: [107, 1], to: [121, 0] },
  compatibility: 'partial',
  sources: [
    {
      title: 'Minecraft: Java Edition 26.3 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/26-3.json',
    },
  ],
  limitations: [
    'Density functions and noises are now calculated with single precision, so terrain can differ slightly from the terrain of 26.2.',
    'Features that no longer have a built-in placement, such as kelp and basalt pillars, are rebuilt with the vanilla components of 26.3. They place the same blocks in the same areas, but not at the same positions for the same seed.',
    'Packs that replace the vanilla features for bone meal on nylium (such as `crimson_forest_vegetation_bonemeal`) no longer change anything, because the game uses `nylium_bonemeal` now.',
    'Template pool elements of the type `feature_pool_element` can now connect to jigsaw blocks with any target name instead of only `minecraft:bottom`. Template pools that depend on this are not detected.',
    'The game now resolves text components and click events of signs only with `allow_op_features`. Signs in structure files are not adapted.',
    'Commands that swing arms no longer reset the attack strength, and the animation of `/swing` no longer depends on the held item.',
    'The slot source `contents` now includes empty slots, which matters if it is limited with `limit_slots`.',
    '`/give` with too many items now fails. Before, it gave nothing either, but counted as successful.',
    'Numbers with type suffixes in `nbt` strings of JSON files are not adapted to the new types of furnace and brewing stand data.',
    'The palettes of custom trim materials must be moved to `textures/palettes/trim` in the resource pack.',
    'Straw beds use the default rules in custom dimensions and biomes, because 26.2 has no setting for them.',
  ],
  operations: [
    reportTagsWithoutEffect,
    // Carvers no longer refer to tags that the datapack would otherwise have to define.
    applyChanges([carverChange]),
    applyChanges([
      ...tagChanges,
      ...blockStateChanges,
      noiseChange,
      ...featureChanges,
      ...environmentChanges,
      ...lootChanges,
      ...advancementChanges,
      ...itemAndBlockChanges,
    ]),
    convertNoiseSettingsAndDensityFunctions,
    renameDirectories({
      'worldgen/configured_feature': 'worldgen/feature',
      'worldgen/configured_carver': 'worldgen/carver',
    }),
    moveTagDirectories,
    reportRecursiveReferences,
    reportCommands({
      severity: 'warning',
      pattern: /\b(?:store (?:result|success) .*|return )run team leave\b/,
      message:
        'The result of `team leave` no longer counts entities that were in no team, and the command fails if there are no others. Check what the datapack does with the result.',
    }),
    reportCommands({
      severity: 'warning',
      pattern: /\b(?:store (?:result|success) .*|return )run gamerule \S+ \S/,
      message:
        'Setting a game rule to the value that it already has now fails and returns 0. Check what the datapack does with the result.',
    }),
    reportCommands({
      pattern: /\bschedule clear \S*#/,
      message:
        'The command `schedule clear` no longer accepts function tags. Clear the scheduled functions individually.',
    }),
    reportCommands({
      pattern: /\bpublish (?:true|false) (?:survival|creative|adventure|spectator)\b/,
      message:
        'The command `publish` no longer accepts a game mode. Remove it and use `defaultgamemode` instead.',
    }),
    reportCommands({
      pattern: /\bAssignProfessionWhenSpawned\b/,
      message: 'The villager field `AssignProfessionWhenSpawned` was removed. Remove it.',
    }),
  ],
});
