import {
  customOperation,
  type DataObject,
  type DataValue,
  definePatch,
  isObject,
  isSameId,
  mapEmbeddedData,
  moveResources,
  reportCommands,
  updateCommands,
  updateJson,
  updateObjects,
  visitObjects,
} from '#patch-api';
import { convertLenientAdvancement } from './advancements.ts';
import { normalizeComponent } from './components.ts';
import { reportStoredFunctionResults } from './function-results.ts';
import { convertNameCheckInPredicate, convertNameChecks } from './name-checks.ts';
import { convertProjectileData } from './projectiles.ts';
import { renameGrass, renameGrassInCommand, renameGrassInTag } from './short-grass.ts';
import { normalizeTextInCommand, normalizeTextInData } from './text-locations.ts';

const LOOT_REGISTRIES = ['advancements', 'loot_tables', 'predicates', 'item_modifiers'];

export default definePatch({
  summary:
    'Renames `grass` to `short_grass`, corrects text components that are now rejected, and reports changed function results.',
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
    'Function results that are stored by command blocks are not reported.',
  ],
  operations: [
    moveResources('loot_tables', { 'minecraft:blocks/grass': 'minecraft:blocks/short_grass' }),
    updateJson({
      title: 'Rename the block and item `grass` to `short_grass` in JSON files',
      in: undefined,
      update: (json) => renameGrass(json),
    }),
    updateJson({
      title: 'Rename the block and item `grass` to `short_grass` in tags',
      in: ['tags/blocks', 'tags/items'],
      update: renameGrassInTag,
    }),
    updateCommands({
      title: 'Rename the block and item `grass` to `short_grass` in commands',
      update: renameGrassInCommand,
    }),

    updateCommands({
      title: 'Correct text components in commands',
      update: (command, { report }) => normalizeTextInCommand(command, report),
    }),
    updateObjects({
      title: 'Correct text components in JSON files',
      in: [...LOOT_REGISTRIES, 'trim_material', 'trim_pattern'],
      update: normalizeTextInJson,
    }),
    updateObjects({
      title: 'Correct empty `requirements` and booleans that were written as text in advancements',
      in: 'advancements',
      update: convertLenientAdvancement,
    }),
    updateCommands({
      title: 'Compare names of entities and lines of signs in the new form',
      update: (command, { report }) => convertNameChecks(command, report),
    }),
    updateObjects({
      title: 'Compare names of entities in predicates in the new form',
      in: LOOT_REGISTRIES,
      update: (object, { report }) => convertNameCheckInPredicate(object, report),
    }),

    updateCommands({
      title: 'Rename the entity data `Fuse` of TNT to `fuse` and `Trident` to `item`',
      update: (command, { report }) => convertProjectileData(command, report),
    }),

    customOperation(
      'Report stored results of functions that do not use `return`',
      reportStoredFunctionResults,
    ),
    reportCommands({
      pattern: /\bgamerule maxCommandChainLength \d/,
      severity: 'warning',
      message:
        'The game rule `maxCommandChainLength` now also counts every part of `/execute` and every function call. Increase the value if long functions stop early.',
    }),
  ],
});

function normalizeTextInJson(object: DataObject): void {
  if (isObject(object.display)) normalizeProperties(object.display, ['title', 'description']);
  if (isSameId(object.function, 'set_name')) normalizeProperties(object, ['name']);
  if (isSameId(object.function, 'set_lore') && Array.isArray(object.lore)) {
    object.lore = object.lore.map(normalizeComponent);
  }
  if ('asset_name' in object || 'asset_id' in object) normalizeProperties(object, ['description']);
  if (isSameId(object.function, 'set_nbt') && typeof object.tag === 'string') {
    object.tag = mapEmbeddedData(object.tag, (value) =>
      visitObjects(value, (data) => normalizeTextInData(data)),
    );
  }
}

function normalizeProperties(object: DataObject, properties: string[]): void {
  for (const property of properties) {
    const component: DataValue | undefined = object[property];
    if (component !== undefined) object[property] = normalizeComponent(component);
  }
}
