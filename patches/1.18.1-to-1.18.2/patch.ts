import {
  applyChanges,
  customOperation,
  definePatch,
  isObject,
  moveInlineContent,
  updateJson,
} from '#patch-api';
import { convertConfiguredStructure } from './configured-structures.ts';
import { convertNoiseSettings, surfaceRuleChanges } from './noise-settings.ts';
import { locateCommands, locationChanges, mapChanges, triggerChanges } from './structure-ids.ts';
import { convertStructurePlacements, superflatChanges } from './structure-sets.ts';
import { tagReferenceChanges } from './tag-references.ts';

export default definePatch({
  summary:
    'Replaces structure types with configured structures, moves structure placement to structure sets, and makes cave generation explicit in noise settings.',
  packFormat: { from: 8, to: 9 },
  compatibility: 'verified',
  sources: [
    {
      title: 'Minecraft: Java Edition 1.18.2 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/39m7WEAgS3iYVmXlgKUxry.json',
    },
    {
      title: 'Technical changes in the snapshots of 1.18.2 (misode)',
      url: 'https://github.com/misode/technical-changes',
    },
  ],
  limitations: [
    'Structure sets apply to all dimensions. Placements in custom noise settings that differ from vanilla are reported, not migrated.',
    'The noise router reproduces the vanilla terrain of the enabled flags. The generated terrain was not compared block by block.',
    'Maps of `exploration_map` are also named when no structure was found. Random conditions of the function are evaluated separately for the name.',
  ],
  operations: [
    locateCommands,
    // Only files can be converted together with the structure sets that replace their placements.
    moveInlineContent({
      title: 'Move inline noise settings to separate files',
      in: 'dimension',
      at: ['generator', 'settings'],
      to: 'worldgen/noise_settings',
      where: ({ noise }) => isObject(noise),
    }),
    applyChanges(triggerChanges),
    applyChanges([
      ...locationChanges,
      ...mapChanges,
      ...tagReferenceChanges,
      ...surfaceRuleChanges,
      ...superflatChanges,
    ]),
    customOperation(
      'Move structure placement from noise settings to structure sets',
      convertStructurePlacements,
    ),
    updateJson({
      title: 'Replace the cave flags of noise settings with a `noise_router`',
      in: 'worldgen/noise_settings',
      update: (settings) => {
        if (isObject(settings)) convertNoiseSettings(settings);
      },
    }),
    updateJson({
      title: 'Add `biomes`, `adapt_noise` and `spawn_overrides` to configured structures',
      in: 'worldgen/configured_structure_feature',
      update: (structure, { file, report }) => {
        if (isObject(structure)) convertConfiguredStructure(structure, file.id, report);
      },
    }),
  ],
});
