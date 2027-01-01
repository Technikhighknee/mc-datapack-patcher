import { applyChanges, definePatch, updateCommands } from '#patch-api';
import { attributeChanges } from './attributes.ts';
import { blockChanges, splitWallConditions } from './blocks.ts';
import { convertDimensionReads, dimensionChanges } from './dimensions.ts';
import { entityChanges } from './entities.ts';
import { honeyChanges } from './honey.ts';
import { identifierChanges, keepRemovedAdvancement, lowerStructure } from './identifiers.ts';
import { convertHalves, uuidChanges } from './uuids.ts';

export default definePatch({
  summary:
    'Renames attributes, zombie pigmen and structures, stores UUIDs as integer arrays, and adapts walls, jigsaw blocks and the honey trigger.',
  packFormat: { from: 5, to: 5 },
  compatibility: 'partial',
  sources: [
    {
      title: 'Minecraft: Java Edition 1.16 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/4UZdgNnwdGbkCYEHChQmzh.json',
    },
    {
      title: 'Technical changes in 1.16 (misode)',
      url: 'https://github.com/misode/technical-changes/tree/main/1.16',
    },
  ],
  limitations: [
    'Storages that receive a UUID contain an array of four integers instead of text or two numbers.',
    'Names of custom attributes are kept, but the game removes attributes that it does not know.',
    'Walls that a datapack places connect with `low` sides, even if the game would choose `tall` ones.',
  ],
  operations: [
    updateCommands({
      title: 'Find the number of a dimension with predicates',
      commands: ['data', 'execute'],
      update: convertDimensionReads,
    }),
    updateCommands({
      title: 'Read the halves of UUIDs from the array',
      commands: ['data', 'execute'],
      update: convertHalves,
    }),
    updateCommands({
      title: 'Check both kinds of connections of walls',
      commands: 'execute',
      update: splitWallConditions,
    }),
    applyChanges([
      ...identifierChanges,
      ...attributeChanges,
      ...blockChanges,
      ...dimensionChanges,
      ...entityChanges,
      ...uuidChanges,
      ...honeyChanges,
    ]),
    updateCommands({
      title: 'Write the names of structures in lower case',
      commands: 'locate',
      update: lowerStructure,
    }),
    keepRemovedAdvancement,
  ],
});
