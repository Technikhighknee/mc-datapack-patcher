import { applyChanges, definePatch, reference, type, updateCommands } from '#patch-api';
import { addBiomeNoise, convertCoordinateScale, moveToOwnNamespace } from './dimensions.ts';
import { keepPositionInDimensions } from './positions.ts';

export default definePatch({
  summary:
    'Moves custom dimensions to their own namespace, adapts dimension types, renames an item tag, and keeps the position of commands in another dimension.',
  packFormat: { from: 5, to: 6 },
  compatibility: 'partial',
  sources: [
    {
      title: 'Minecraft: Java Edition 1.16.2 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/2kUDppRktuByuhFs9q9OPq.json',
    },
    {
      title: 'Technical changes in 1.16.2 (misode)',
      url: 'https://github.com/misode/technical-changes/tree/main/1.16.2',
    },
  ],
  limitations: [
    'Functions that are called in another dimension get a scaled position, unless the calling command tells the position.',
  ],
  operations: [
    moveToOwnNamespace('dimension'),
    moveToOwnNamespace('dimension_type'),
    applyChanges([
      {
        title: 'Dimension types have a `coordinate_scale` instead of `shrunk`',
        at: type('DimensionType'),
        update: convertCoordinateScale,
      },
      {
        title: 'The noise settings of `multi_noise` biome sources are configurable',
        at: type('DirectMultiNoise'),
        update: addBiomeNoise,
      },
      {
        title: 'The item tag `furnace_materials` is called `stone_crafting_materials`',
        at: reference('tags/item'),
        rename: { furnace_materials: 'stone_crafting_materials' },
      },
    ]),
    updateCommands({
      title: 'Keep the position after `execute in`, which scales it between dimensions',
      commands: 'execute',
      update: keepPositionInDimensions,
    }),
  ],
});
