import {
  definePatch,
  moveResources,
  reportCommands,
  reportObjects,
  updateCommandData,
  updateCommands,
  updateJson,
  updateObjects,
} from '#patch-api';
import { checkComponents, checkItemArguments } from './block-entity-data.ts';
import { renameChainInCommand } from './chain-commands.ts';
import { renameChain, renameChainInTag } from './chain-data.ts';
import { colorFlashIn, colorFlashInCommand } from './flash.ts';
import { convertInitialDensity } from './noise-settings.ts';
import { convertPlayerData, convertPlayerPattern, convertTextComponent } from './respawn.ts';
import { addPitch } from './spawn-rotation.ts';

const REMOVED_GAME_RULE = 'spawnChunkRadius';
const REMOVED_GAME_RULE_MESSAGE = `The game rule \`${REMOVED_GAME_RULE}\` was removed together with the spawn chunks. Remove this reference and use \`/forceload\` for chunks that must stay loaded.`;

const PREDICATE_REGISTRIES = [
  'advancement',
  'predicate',
  'loot_table',
  'item_modifier',
  'enchantment',
];

export default definePatch({
  summary:
    'Renames the chain to iron chain, converts the preliminary surface of noise settings, and adapts spawn point, particle and world border commands.',
  packFormat: { from: 81, to: [88, 0] },
  compatibility: 'partial',
  sources: [
    {
      title: 'Minecraft: Java Edition 1.21.9 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/2454ff75c4e370865d4dbc5dbfe5d4e06f838caaa85e459ad8e61f9825ce2666.json',
    },
    {
      title: 'Technical changes in 1.21.9 (misode)',
      url: 'https://github.com/misode/technical-changes/tree/main/1.21.9',
    },
  ],
  limitations: [
    'Chunks around the world spawn no longer stay loaded. Datapacks that rely on it without mentioning the game rule `spawnChunkRadius` are not detected. Use `/forceload` for these chunks.',
    '`/summon` now fails for monsters if the difficulty is Peaceful.',
    'Items with an unknown entity type in the `entity_data` component are now rejected and are not reported.',
    'The word `chain` without `minecraft:` is only renamed where it certainly refers to a block, an item or a recipe.',
    'Overrides of vanilla resources do not receive the changed content, such as the skylight of the End.',
  ],
  operations: [
    moveResources('recipe', { 'minecraft:chain': 'minecraft:iron_chain' }),
    moveResources('loot_table', { 'minecraft:blocks/chain': 'minecraft:blocks/iron_chain' }),
    moveResources('advancement', {
      'minecraft:recipes/decorations/chain': 'minecraft:recipes/decorations/iron_chain',
    }),
    updateJson({
      title: 'Rename `chain` to `iron_chain` in tags',
      in: ['tags/block', 'tags/item'],
      update: renameChainInTag,
    }),
    updateJson({
      title: 'Rename `chain` to `iron_chain` in JSON files',
      in: undefined,
      update: (json, { file, report }) =>
        file.registry.startsWith('tags/') ? json : renameChain(json, report),
    }),
    updateCommands({
      title: 'Rename `chain` to `iron_chain` in commands',
      update: renameChainInCommand,
    }),

    updateObjects({
      title:
        'Replace `initial_density_without_jaggedness` of noise settings with `preliminary_surface_level`',
      in: ['worldgen/noise_settings', 'dimension', 'worldgen/world_preset'],
      update: convertInitialDensity,
    }),

    updateCommands({
      title: 'Add the pitch to the rotation in `/spawnpoint` and `/setworldspawn`',
      commands: ['spawnpoint', 'setworldspawn'],
      update: addPitch,
    }),
    updateCommands({
      title: 'Report the removed game rule `spawnChunkRadius`',
      commands: 'gamerule',
      update: (command, { report }) => {
        if (command.args[0] === REMOVED_GAME_RULE) report.unsupported(REMOVED_GAME_RULE_MESSAGE);
      },
    }),
    reportObjects({
      in: 'test_environment',
      where: (object) => object.rule === REMOVED_GAME_RULE,
      message: REMOVED_GAME_RULE_MESSAGE,
    }),
    updateCommands({
      title: 'Report `/worldborder`, which now affects a single dimension',
      commands: 'worldborder',
      update: (_command, { report }) =>
        report.warning(
          'Every dimension now has its own world border. This command only affects the dimension in which it runs. Repeat it with `execute in <dimension> run worldborder ...` for every dimension that needs it.',
        ),
    }),

    updateCommands({
      title: 'Add the required `color` to the `flash` particle in `/particle`',
      commands: 'particle',
      update: colorFlashInCommand,
    }),
    updateCommandData({
      title: 'Add the required `color` to the `flash` particle in command data',
      update: colorFlashIn,
    }),
    updateObjects({
      title: 'Add the required `color` to the `flash` particle in JSON files',
      in: undefined,
      update: colorFlashIn,
    }),

    updateCommands({
      title: 'Rename `respawn.angle` of players to `respawn.yaw`',
      update: convertPlayerData,
    }),
    updateCommandData({
      title: 'Rename `respawn.angle` of players in text components',
      update: convertTextComponent,
    }),
    updateObjects({
      title: 'Rename `respawn.angle` of players in JSON files',
      in: undefined,
      update: convertTextComponent,
    }),
    updateObjects({
      title: 'Rename `respawn.angle` of players in entity predicates',
      in: PREDICATE_REGISTRIES,
      update: (predicate) => {
        if (typeof predicate.nbt === 'string') predicate.nbt = convertPlayerPattern(predicate.nbt);
      },
    }),

    updateObjects({
      title: 'Report unknown types in the `block_entity_data` component in JSON files',
      in: undefined,
      update: checkComponents,
    }),
    updateCommandData({
      title: 'Report unknown types in the `block_entity_data` component in command data',
      update: checkComponents,
    }),
    updateCommands({
      title: 'Report unknown types in the `block_entity_data` component of item arguments',
      update: checkItemArguments,
    }),
    reportCommands({
      pattern: /\bprofile"?\.(?:id|properties)\b/,
      message:
        'Player profiles are no longer completed with downloaded data, so the `id` and `properties` only exist if they were set explicitly. Check this command.',
      severity: 'warning',
    }),
  ],
});
