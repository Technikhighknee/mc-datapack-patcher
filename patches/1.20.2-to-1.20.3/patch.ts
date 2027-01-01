import {
  applyChanges,
  argument,
  customOperation,
  definePatch,
  embedded,
  entity,
  reference,
  reportCommands,
  tolerated,
  type,
} from '#patch-api';
import { normalizeComponent } from './components.ts';
import { returnStoredResults } from './function-results.ts';
import {
  convertComparedSign,
  convertName,
  normalizeJson,
  normalizeTextInData,
  removeEmptyName,
} from './names.ts';

export default definePatch({
  summary:
    'Renames `grass` to `short_grass`, corrects text components that are now rejected, and returns the results of functions that are stored.',
  packFormat: { from: 18, to: 26 },
  compatibility: 'partial',
  sources: [
    {
      title: 'Minecraft: Java Edition 1.20.3 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/25SH7jXrnaRzCmtgIK6y5p.json',
    },
    {
      title: 'Technical changes in 1.20.3 (misode)',
      url: 'https://github.com/misode/technical-changes/tree/main/1.20.3',
    },
  ],
  limitations: [
    'Text components that are assembled in a data storage or inserted by a function macro are not checked for mistakes that the game now rejects.',
    'Invalid item data in the `show_item` hover event now makes the whole text invalid. This is not detected.',
    'Item predicates that compare names set by the loot function `set_name` can fail, because the game writes these names in a different form.',
    'Entities such as boats, minecarts and TNT now show their `CustomName` when players look at them. This is not reported.',
    'The limit of the game rule `maxCommandChainLength` is reached earlier, and `maxCommandForkCount` is a new limit. This is only reported if your datapack sets the first one.',
    'While a function runs whose result is stored, the target keeps its old value. Before, every command of the function changed it.',
  ],
  operations: [
    customOperation(
      'Return the result of the last command from functions whose result is stored',
      returnStoredResults,
    ),
    applyChanges([
      {
        title: 'The block and item `grass` is called `short_grass`',
        at: [reference('block'), reference('item')],
        rename: { grass: 'short_grass' },
      },
      {
        title: 'The loot table of `short_grass` moved',
        at: reference('loot_table'),
        rename: { 'blocks/grass': 'blocks/short_grass' },
      },
      {
        title: 'Primed TNT stores its `fuse` in lower case',
        at: entity('tnt'),
        rename: { Fuse: 'fuse' },
      },
      {
        title: 'Thrown tridents store their item in `item`',
        at: entity('trident'),
        rename: { Trident: 'item' },
      },
      {
        title: 'Mistakes in text components are no longer tolerated',
        at: type('TextObject'),
        update: normalizeComponent,
      },
      {
        title: 'Text has to be a string, an object or a list that is not empty',
        at: [embedded('text-component'), argument('component')],
        unwrap: normalizeTextInData,
        rewrite: normalizeJson,
      },
      {
        title: 'Names of entities and blocks are compared in a new form and cannot be cleared',
        at: [type('EntityBase'), type('Nameable')],
        update: removeEmptyName,
        values: { CustomName: { convert: convertName } },
        mentions: ['CustomName'],
      },
      {
        title: 'Lines of signs are compared in a new form',
        at: type('SignText'),
        update: convertComparedSign,
        mentions: ['messages'],
      },
      {
        title: 'Advancements without `requirements` need all criteria, like empty ones before',
        at: type('Advancement'),
        update: (advancement) => {
          const { requirements } = advancement;
          if (Array.isArray(requirements) && requirements.length === 0) {
            delete advancement.requirements;
          }
        },
        mentions: ['requirements'],
      },
      {
        title: 'Booleans such as `"true"` and text such as `5` are no longer accepted in files',
        at: [tolerated('boolean'), tolerated('string')],
      },
    ]),
    reportCommands({
      pattern: /\bgamerule maxCommandChainLength \d/,
      severity: 'warning',
      message:
        'The game rule `maxCommandChainLength` now also counts every part of `/execute` and every function call. Increase the value if long functions stop early.',
    }),
  ],
});
