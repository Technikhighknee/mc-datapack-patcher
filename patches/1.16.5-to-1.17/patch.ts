import { applyChanges, definePatch, reportCommands, updateCommands } from '#patch-api';
import { blockChanges } from './blocks.ts';
import { convertReplaceItem, limitBorder, splitLargeGive } from './commands.ts';
import { identifierChanges } from './identifiers.ts';
import { limitChanges } from './limits.ts';
import { lootNumberChanges } from './loot-numbers.ts';
import { predicateChanges } from './predicates.ts';
import { decoratorChanges } from './worldgen/decorators.ts';
import { featureChanges } from './worldgen/features.ts';
import { terrainChanges } from './worldgen/terrain.ts';

export default definePatch({
  summary:
    'Replaces `/replaceitem`, converts item and block predicates, splits cauldrons, renames grass paths, recipes and statistics, and adapts custom world generation.',
  packFormat: { from: 6, to: 7 },
  compatibility: 'partial',
  sources: [
    {
      title: 'Minecraft: Java Edition 1.17 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/4mbISosAztOlKteu4w8QVG.json',
    },
    {
      title: 'Technical changes in 1.17 (misode)',
      url: 'https://github.com/misode/technical-changes/tree/main/1.17',
    },
    {
      title: 'Vanilla world generation files (misode)',
      url: 'https://github.com/misode/vanilla-worldgen',
    },
  ],
  limitations: [
    'The tag `#minecraft:cauldrons`, which commands use for any cauldron, also contains cauldrons with lava and powder snow. They are new in 1.17.',
    'Vanilla ores have deepslate variants and vanilla recipes for ores have a second version. Datapacks that change ores do not cover them automatically.',
    'The number of fires that the removed decorator `fire` creates and the rarity of `lava_lake` above the sea level are approximated.',
  ],
  operations: [
    applyChanges([
      ...blockChanges,
      ...predicateChanges,
      ...lootNumberChanges,
      ...identifierChanges,
      ...limitChanges,
      ...decoratorChanges,
      ...featureChanges,
      ...terrainChanges,
    ]),
    updateCommands({
      title: 'Replace `/replaceitem` with `/item replace`',
      commands: 'replaceitem',
      update: convertReplaceItem,
    }),
    updateCommands({
      title: 'Split `/give` with more than 100 stacks',
      commands: 'give',
      update: splitLargeGive,
    }),
    updateCommands({
      title: 'Limit the size of the world border',
      commands: 'worldborder',
      update: limitBorder,
    }),
    reportCommands({
      pattern: /\bdebug report\b/,
      message: 'The command `debug report` was removed. Use `perf start` and `perf stop` instead.',
    }),
  ],
});
