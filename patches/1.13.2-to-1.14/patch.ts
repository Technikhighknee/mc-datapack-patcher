import { applyChanges, definePatch, updateCommands } from '#patch-api';
import { catChanges } from './cats.ts';
import { identifierChanges, removeBannerRecipes } from './identifiers.ts';
import { itemChanges } from './items.ts';
import { predicateChanges } from './predicates.ts';
import {
  convertProfessionReads,
  showProfession,
  splitProfessions,
  villagerChanges,
} from './villagers.ts';

export default definePatch({
  summary:
    'Renames signs, dyes and the smooth stone slab, converts villager professions, tamed ocelots and item lore, and adapts loot tables.',
  packFormat: { from: 4, to: 4 },
  compatibility: 'partial',
  sources: [
    {
      title: 'Minecraft: Java Edition 1.14 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/1Xbq9ZdSllDNHpAXfplJdu.json',
    },
  ],
  limitations: [
    'Bone meal, ink sacs, cocoa beans and lapis lazuli are no longer dyes, because white, black, brown and blue dye are separate items now. Recipes and commands that use them as dyes keep the old items.',
    'A datapack that replaces the vanilla recipe `stone_slab` keeps its file. The recipe of the smooth stone slab is now `smooth_stone_slab`.',
    'Statistics such as `minecraft.killed:minecraft.ocelot` no longer count tamed cats.',
  ],
  operations: [
    updateCommands({
      title: 'Select villagers with several possible careers',
      update: splitProfessions,
    }),
    updateCommands({
      title: 'Find the number of a profession or career with selectors',
      commands: 'execute',
      update: convertProfessionReads,
    }),
    updateCommands({
      title: 'Show the identifier of a profession instead of its number',
      commands: 'data',
      update: showProfession,
    }),
    applyChanges([
      ...identifierChanges,
      ...villagerChanges,
      ...catChanges,
      ...itemChanges,
      ...predicateChanges,
    ]),
    removeBannerRecipes,
  ],
});
