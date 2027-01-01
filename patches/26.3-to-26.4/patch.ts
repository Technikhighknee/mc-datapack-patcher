import { applyChanges, definePatch } from '#patch-api';
import { copyImmunityToPoison, entityTagChange } from './entity-tags.ts';
import { convertFluidTags, fluidChanges } from './fluids.ts';
import { lootTableTypeChange, reportMissingContexts } from './loot-contexts.ts';
import { particleChange } from './particles.ts';
import { placementChanges, reportDistantPlacements } from './placements.ts';
import { soundChanges } from './sounds.ts';
import { completeVanillaRules, terrainChanges } from './terrain.ts';
import { timeArgumentChange } from './time-arguments.ts';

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
    copyImmunityToPoison,
    applyChanges([
      ...terrainChanges,
      ...placementChanges,
      ...fluidChanges,
      ...soundChanges,
      particleChange,
      entityTagChange,
      lootTableTypeChange,
      timeArgumentChange,
    ]),
    completeVanillaRules,
    reportDistantPlacements,
    convertFluidTags,
    ...reportMissingContexts,
  ],
});
