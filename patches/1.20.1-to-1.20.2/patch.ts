import {
  applyChanges,
  customOperation,
  definePatch,
  reference,
  tolerated,
  updateCommands,
} from '#patch-api';
import { EFFECT_CHANGES } from './effects.ts';
import { protectTrailingBackslashes } from './line-continuations.ts';

export default definePatch({
  summary:
    'Converts the stored format of status effects, block states in predicates, and the `belowName` display slot.',
  packFormat: { from: 15, to: 18 },
  compatibility: 'partial',
  sources: [
    {
      title: 'Minecraft: Java Edition 1.20.2 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/5rqIH31bIEbGTlZqkQ7Jnw.json',
    },
    {
      title: 'Technical changes in 1.20.2 (misode)',
      url: 'https://github.com/misode/technical-changes/tree/main/1.20.2',
    },
  ],
  limitations: [
    'Loot tables, predicates and advancements are validated more strictly. Only block states and booleans written as text are corrected. Look for errors in the log of the game.',
    'The game rule `randomTickSpeed` now also affects how fast snow and ice accumulate. This is not reported.',
    'Display entities now start to follow position changes one tick later. This is not reported.',
  ],
  operations: [
    customOperation(
      'Protect comments that end with a backslash from being joined with the next line',
      protectTrailingBackslashes,
    ),

    applyChanges([
      ...EFFECT_CHANGES,
      {
        title: 'Booleans in JSON files can no longer be written as text',
        at: tolerated('boolean'),
      },
      {
        title: 'Block and fluid states in JSON files must be written as text',
        at: tolerated('string'),
      },
      {
        title: 'The game event `entity_action` replaces `entity_roar` and `entity_shake`',
        at: reference('game_event'),
        rename: { entity_roar: 'entity_action', entity_shake: 'entity_action' },
      },
    ]),

    updateCommands({
      title: 'Rename the display slot `belowName` to `below_name`',
      commands: 'scoreboard',
      update: ({ args }) => {
        if (args[1] === 'setdisplay' && args[2] === 'belowName') args[2] = 'below_name';
      },
    }),
    customOperation('Keep explosion damage types from causing knockback', (context) => {
      const source = 'data/minecraft/tags/damage_type/is_explosion.json';
      const target = 'data/minecraft/tags/damage_type/no_knockback.json';
      if (!context.exists(source) || context.exists(target)) return;
      const tag = context.readJson(source);
      if (tag !== undefined) context.writeJson(target, tag);
    }),
  ],
});
