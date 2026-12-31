import {
  customOperation,
  type DataValue,
  definePatch,
  isObject,
  isSameId,
  updateCommands,
  updateJson,
  updateObjects,
} from '#patch-api';
import { convertEffects, convertEffectsInCommand, convertEffectTextComponent } from './effects.ts';
import { convertTextBooleans } from './lenient-booleans.ts';
import { protectTrailingBackslashes } from './line-continuations.ts';
import { visitCommandObjects, visitNestedObjects } from './nested-data.ts';
import { convertStateMatchers } from './state-matchers.ts';

const LOOT_REGISTRIES = ['advancements', 'loot_tables', 'predicates', 'item_modifiers'];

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

    updateCommands({
      title: 'Convert status effects in commands from numbers to identifiers',
      update: (command, { report }) => convertEffectsInCommand(command, report),
    }),
    updateObjects({
      title: 'Convert status effects in item and entity data of JSON files',
      in: LOOT_REGISTRIES,
      update: (object, { report }) => {
        for (const property of ['nbt', 'tag']) {
          const data = object[property];
          if (typeof data === 'string') object[property] = convertEffects(data, report);
        }
      },
    }),
    updateJson({
      title: 'Update text components in JSON files that show status effects',
      in: undefined,
      update: (json, { report }) =>
        visitNestedObjects(json, (object) => convertEffectTextComponent(object, report)),
    }),
    updateCommands({
      title: 'Update text components in commands that show status effects',
      update: (command, { report }) =>
        visitCommandObjects(command, (object) => convertEffectTextComponent(object, report)),
    }),

    updateObjects({
      title: 'Write block and fluid states in predicates as text',
      in: LOOT_REGISTRIES,
      update: convertStateMatchers,
    }),
    updateObjects({
      title: 'Convert booleans that were written as text',
      in: [...LOOT_REGISTRIES, 'recipes'],
      update: convertTextBooleans,
    }),

    updateCommands({
      title: 'Rename the display slot `belowName` to `below_name`',
      commands: 'scoreboard',
      update: ({ args }) => {
        if (args[1] === 'setdisplay' && args[2] === 'belowName') args[2] = 'below_name';
      },
    }),
    updateJson({
      title: 'Replace the game events `entity_roar` and `entity_shake` with `entity_action`',
      in: 'tags/game_events',
      update: replaceRemovedGameEvents,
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

/** A tag with an unknown game event would not be loaded at all. */
function replaceRemovedGameEvents(tag: DataValue): void {
  if (!isObject(tag) || !Array.isArray(tag.values)) return;
  const isRemoved = (entry: DataValue) => {
    const id = isObject(entry) ? entry.id : entry;
    return isSameId(id, 'entity_roar') || isSameId(id, 'entity_shake');
  };
  const remaining = tag.values.filter((entry) => !isRemoved(entry));
  if (remaining.length === tag.values.length) return;
  tag.values = [...remaining, 'minecraft:entity_action'];
}
