import {
  applyChanges,
  components,
  customOperation,
  definePatch,
  reference,
  reportCommands,
  reportObjects,
  type,
  updateCommands,
} from '#patch-api';
import { convertInitialDensity } from './noise-settings.ts';
import { addPitch } from './spawn-rotation.ts';
import { removeUnknownTypes } from './unknown-types.ts';
import { changeAllBorders, findDimensions } from './world-border.ts';

const REMOVED_GAME_RULE = 'spawnChunkRadius';
const REMOVED_GAME_RULE_MESSAGE = `The game rule \`${REMOVED_GAME_RULE}\` was removed together with the spawn chunks. Remove this reference and use \`/forceload\` for chunks that must stay loaded.`;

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
    'The world border is changed in all dimensions of the game and of your datapack, but not in dimensions of other datapacks.',
    'If `/worldborder center` uses relative coordinates, it is assumed that the command runs in the Overworld.',
    'Overrides of vanilla resources do not receive the changed content, such as the skylight of the End.',
  ],
  operations: [
    applyChanges([
      {
        title: 'The block and item `chain` is called `iron_chain`',
        at: [
          reference('block'),
          reference('item'),
          reference('item_definition'),
          reference('recipe'),
        ],
        rename: { chain: 'iron_chain' },
      },
      {
        title: 'The loot table of `iron_chain` moved',
        at: reference('loot_table'),
        rename: { 'blocks/chain': 'blocks/iron_chain' },
      },
      {
        title: 'The advancement for the recipe of `iron_chain` moved',
        at: reference('advancement'),
        rename: { 'recipes/decorations/chain': 'recipes/decorations/iron_chain' },
      },
      {
        title:
          'Noise settings have a `preliminary_surface_level` instead of `initial_density_without_jaggedness`',
        at: type('NoiseGeneratorSettings'),
        update: convertInitialDensity,
        mentions: ['initial_density_without_jaggedness'],
      },
      {
        title: 'The particle `flash` needs a `color`, which used to be white',
        at: type('FlashParticle'),
        update: (particle, { isPattern }) => {
          if (!isPattern) particle.color ??= [1, 1, 1, 1];
        },
        mentions: ['flash'],
      },
      {
        title: 'The spawn point of players has a `yaw` instead of an `angle`',
        at: type('Respawn'),
        rename: { angle: 'yaw' },
      },
      {
        title: 'Unknown types in `block_entity_data` and `entity_data` are no longer ignored',
        at: components(),
        updateComponents: removeUnknownTypes,
        mentions: ['block_entity_data', 'entity_data'],
      },
    ]),
    updateCommands({
      title: 'Add the pitch to the rotation in `/spawnpoint` and `/setworldspawn`',
      commands: ['spawnpoint', 'setworldspawn'],
      update: addPitch,
    }),
    updateCommands({
      title: 'Replace the removed game rule `spawnChunkRadius`',
      commands: 'gamerule',
      update: (command, { report, createFunction }) => {
        const [rule, radius = '0'] = command.args;
        if (rule !== REMOVED_GAME_RULE) return;
        if (radius !== '0') {
          report.unsupported(REMOVED_GAME_RULE_MESSAGE);
          return;
        }
        command.name = 'function';
        command.args = [
          createFunction([
            '# The spawn chunks no longer exist, so their radius is always 0.',
            'return 0',
          ]),
        ];
        report.info(
          `The game rule \`${REMOVED_GAME_RULE}\` was removed together with the spawn chunks. The game now behaves as if it was 0, so this command returns 0 and does nothing else.`,
        );
      },
    }),
    reportObjects({
      in: 'test_environment',
      where: (object) => object.rule === REMOVED_GAME_RULE,
      message: REMOVED_GAME_RULE_MESSAGE,
    }),
    customOperation(
      'Change the world border in every dimension, because each has its own',
      (context) => {
        const dimensions = findDimensions(context);
        updateCommands({
          title: '',
          commands: 'worldborder',
          update: (command, location) => changeAllBorders(command, location, dimensions),
        }).apply(context);
      },
    ),
    reportCommands({
      pattern: /\brespawn\.dimension\b/,
      message:
        'The field `respawn.dimension` of players used to be missing if the spawn point was in the Overworld. Now it is always present. Check this command.',
      severity: 'warning',
    }),
    reportCommands({
      pattern: /\bprofile"?\.(?:id|properties)\b/,
      message:
        'Player profiles are no longer completed with downloaded data, so the `id` and `properties` only exist if they were set explicitly. Check this command.',
      severity: 'warning',
    }),
  ],
});
