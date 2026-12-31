import { definePatch } from '#patch-api';
import { convertEntityTags } from './entity-tags.ts';
import { convertFluids } from './fluids.ts';
import { convertLootContexts } from './loot-contexts.ts';
import { convertParticles } from './particles.ts';
import { convertPlacements } from './placements.ts';
import { convertSounds } from './sounds.ts';
import { convertTerrain } from './terrain.ts';
import { reportLongTimes } from './time-arguments.ts';

export default definePatch({
  summary:
    'Converts density functions, noise settings, placements, fluids, sounds and particles to the formats of 26.4.',
  packFormat: { from: [121, 0], to: [129, 0] },
  compatibility: 'partial',
  sources: [
    {
      title: 'Minecraft: Java Edition 26.4 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/26-4.json',
    },
  ],
  limitations: [
    'Ores that are discarded because they touch air no longer try the next target. Ore features that depend on this are not detected.',
    'Item modifiers with a `condition` are not checked for information that commands do not provide.',
    'Numbers that commands convert from decimals to integers are now rounded down and limited to the valid range. Commands that depend on the old conversion are not detected.',
    '`/fillbiome` now changes single blocks instead of cells of four blocks.',
    'Equipment with `replace_disk` effects such as Frost Walker no longer changes blocks when worn by mobs if the game rule `mob_griefing` is off.',
    'Placed features with horizontal offsets from unknown int providers are not checked for positions outside of the neighboring chunks.',
  ],
  operations: [
    ...convertTerrain,
    ...convertPlacements,
    ...convertFluids,
    ...convertSounds,
    ...convertParticles,
    ...convertEntityTags,
    ...convertLootContexts,
    reportLongTimes,
  ],
});
