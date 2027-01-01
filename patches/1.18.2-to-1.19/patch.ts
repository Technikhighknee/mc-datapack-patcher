import {
  applyChanges,
  customOperation,
  definePatch,
  isObject,
  renameDirectories,
  updateJson,
} from '#patch-api';
import { replaceBiomeCategories } from './biomes.ts';
import { commandChanges } from './commands.ts';
import { dimensionChanges, extractDimensionTypes, extractNoiseSettings } from './dimensions.ts';
import { entityDataChanges } from './entity-data.ts';
import { addDiskPlacements, featureChanges } from './features.ts';
import { convertNoiseSettings } from './noise-settings.ts';
import { predicateChanges, triggerChanges } from './predicates.ts';
import { convertStructure, convertStructureSets } from './structures.ts';
import { identifierChanges } from './tags.ts';

export default definePatch({
  summary:
    'Moves `/locate` and `/placefeature` to their new syntax and converts predicates, cat and painting data, structures, noise settings and other world generation files.',
  packFormat: { from: 9, to: 10 },
  compatibility: 'partial',
  sources: [
    {
      title: 'Minecraft: Java Edition 1.19 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/5vQ489dqQwvW27RqQ4IDiQ.json',
    },
    {
      title: 'Technical changes in the snapshots of 1.19 (misode)',
      url: 'https://github.com/misode/technical-changes',
    },
  ],
  limitations: [
    'Structure files (`.nbt`) are not converted. The game updates cats, paintings and effects in them when it loads them.',
    'Noise settings get their own copies of the density functions they use. The generated terrain was not compared block by block.',
    'Density functions of the overworld that a datapack replaces no longer change amplified worlds, because these use their own ones.',
    'Biomes of the game that lost their category, such as an ocean that became a plain, keep the behavior of the old category.',
  ],
  operations: [
    ...commandChanges,
    extractDimensionTypes,
    extractNoiseSettings,
    addDiskPlacements,
    customOperation('Move the probability of structures to structure sets', convertStructureSets),
    applyChanges(triggerChanges),
    applyChanges([
      ...entityDataChanges,
      ...predicateChanges,
      ...identifierChanges,
      ...dimensionChanges,
      ...featureChanges,
    ]),
    updateJson({
      title: 'Convert configured structures to structures',
      in: 'worldgen/configured_structure_feature',
      update: (structure) => (isObject(structure) ? convertStructure(structure) : undefined),
    }),
    renameDirectories({
      'worldgen/configured_structure_feature': 'worldgen/structure',
      'tags/worldgen/configured_structure_feature': 'tags/worldgen/structure',
      'tags/motive': 'tags/painting_variant',
    }),
    customOperation(
      'Move slides, sampling and terrain shapers from noise settings to density functions',
      convertNoiseSettings,
    ),
    replaceBiomeCategories,
  ],
});
