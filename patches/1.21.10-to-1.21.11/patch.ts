import { definePatch, moveResources, renameIdentifiers, reportRemovedTags } from '#patch-api';
import { REMOVED_TAGS } from './biome-tags.ts';
import { migrateBiomes } from './biomes.ts';
import { migrateDimensionTypes } from './dimension-types.ts';
import { migrateEntityAnger } from './entity-anger.ts';
import { migrateGameRuleCommands, migrateGameRuleEnvironments } from './game-rules.ts';
import {
  convertWorldBorderTimes,
  moveItemSprites,
  renameFilteredModifier,
  renameSpearAnimation,
  renameSwordTag,
} from './item-changes.ts';

const MOVED_ADVANCEMENTS = Object.fromEntries(
  ['', 'exposed_', 'weathered_', 'oxidized_'].flatMap((oxidation) =>
    ['bulb', 'door', 'trapdoor'].map((block) => {
      const name = `waxed_${oxidation}copper_${block}_from_honeycomb`;
      return [
        `minecraft:recipes/building_blocks/${name}`,
        `minecraft:recipes/redstone/${name}`,
      ] as const;
    }),
  ),
);

export default definePatch({
  summary:
    'Renames all game rules, moves biome effects and dimension settings to environment attributes, and updates world border times.',
  packFormat: { from: [88, 0], to: [94, 1] },
  compatibility: 'partial',
  sources: [
    {
      title: 'Minecraft: Java Edition 1.21.11 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/3c26594cfd60698ea120e64efd1ea9d6fdea35a96328b7236626f058d34de885.json',
    },
    {
      title: 'Technical changes of the 1.21.11 snapshots (misode)',
      url: 'https://github.com/misode/technical-changes/tree/main/1.21.11',
    },
  ],
  limitations: [
    'Mobs no longer spawn during chunk generation if the game rule `spawn_mobs` is disabled.',
    'Creaking hearts and eyeblossoms follow the time of day in dimensions that were not `natural`, and ignore it in dimensions with a fixed time.',
    'Vanilla biomes that were removed from a biome tag such as `snow_golem_melts` can only be updated if the datapack contains them. Otherwise they are reported.',
    'World borders that move at the same time as `/tick` changes the tick rate now move at a different speed.',
    'Game rules, `AngryAt` and `AngerTime` in values that a macro inserts are not detected.',
  ],
  operations: [
    migrateGameRuleCommands,
    migrateGameRuleEnvironments,
    convertWorldBorderTimes,

    migrateBiomes,
    reportRemovedTags({ registry: 'tags/worldgen/biome', tags: REMOVED_TAGS }),
    migrateDimensionTypes,

    ...renameFilteredModifier,
    ...renameSpearAnimation,
    ...moveItemSprites,
    ...renameSwordTag,
    ...migrateEntityAnger,

    moveResources('advancement', MOVED_ADVANCEMENTS),
    renameIdentifiers({
      registry: 'advancement',
      ids: MOVED_ADVANCEMENTS,
      properties: ['parent'],
      commandArguments: { advancement: 3 },
    }),
  ],
});
