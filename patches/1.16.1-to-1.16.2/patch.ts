import { definePatch, reportCommands, updateCommands, updateObjects } from '#patch-api';
import { addBiomeNoise, convertCoordinateScale, moveToOwnNamespace } from './dimensions.ts';
import { moveOverrides } from './resources.ts';
import { ITEM_TAGS, renameItemTag, renameItemTagArgument } from './tags.ts';

/** `execute in <dimension>` followed by relative coordinates, unless the position is set again. */
const RELATIVE_POSITION_AFTER_IN =
  /\bexecute\b(?: \S+)* in \S+(?: (?!at |positioned (?:as |[-.\d]))\S+)*? (?:[~^]|@[a-z]\[\S*\b(?:distance|d[xyz])=)/;

export default definePatch({
  summary:
    'Moves custom dimensions to their own namespace, adapts dimension types, renames an item tag, and reports commands that depend on the position in another dimension.',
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
    'Commands that depend on the position after `execute in` are detected by their text, so unusual ones may not be reported.',
  ],
  operations: [
    moveToOwnNamespace('dimension'),
    moveToOwnNamespace('dimension_type'),
    updateObjects({
      title: 'Replace `shrunk` in dimension types with `coordinate_scale`',
      in: ['dimension', 'dimension_type'],
      update: convertCoordinateScale,
    }),
    updateObjects({
      title: 'Write out the noise settings of `multi_noise` biome sources',
      in: 'dimension',
      update: addBiomeNoise,
    }),
    reportCommands({
      pattern: RELATIVE_POSITION_AFTER_IN,
      severity: 'warning',
      message:
        '`execute in` now scales the position between dimensions, so relative coordinates in the Nether are divided by 8. Add `positioned` after it if this command needs a certain position.',
    }),
    updateObjects({
      title: 'Rename the item tag `furnace_materials` to `stone_crafting_materials`',
      in: ['recipes', 'loot_tables', 'predicates', 'advancements', 'tags/items'],
      update: renameItemTag,
    }),
    updateCommands({
      title: 'Rename the item tag `furnace_materials` in commands',
      commands: 'clear',
      update: renameItemTagArgument,
    }),
    moveOverrides('tags/items', ITEM_TAGS),
  ],
});
