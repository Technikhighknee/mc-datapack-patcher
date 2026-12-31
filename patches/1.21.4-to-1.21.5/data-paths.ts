import {
  type Command,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  type Operation,
  type Reporter,
  updateCommands,
  updateJson,
} from '#patch-api';
import { findDataAccesses, leadingCompound } from './data-access.ts';
import { ARMOR_SLOTS, equipmentSlotOf, HAND_SLOTS } from './equipment.ts';
import {
  mapDataText,
  type Place,
  parseData,
  updateGameData,
  visitGameObjects,
} from './game-data.ts';

/** Fields of entities whose value did not change, by their old name. */
const RENAMED_FIELDS: Record<string, string> = {
  FallDistance: 'fall_distance',
  HasEgg: 'has_egg',
  LifeTicks: 'life_ticks',
  SaddleItem: 'equipment.saddle',
  body_armor_item: 'equipment.body',
  body_armor_drop_chance: 'drop_chances.body',
  SpawnAngle: 'respawn.angle',
  SpawnDimension: 'respawn.dimension',
  SpawnForced: 'respawn.forced',
  SpawnX: 'respawn.pos[0]',
  SpawnY: 'respawn.pos[1]',
  SpawnZ: 'respawn.pos[2]',
  'enteredNetherPosition.x': 'entered_nether_pos[0]',
  'enteredNetherPosition.y': 'entered_nether_pos[1]',
  'enteredNetherPosition.z': 'entered_nether_pos[2]',
  enteredNetherPosition: 'entered_nether_pos',
  ...axes('Tile', 'block_pos'),
  ...axes('Sleeping', 'sleeping_pos'),
  ...axes('HomePos', 'home_pos'),
  ...axes('Bound', 'bound_pos'),
  ...axes('A', 'anchor_pos'),
  ...listEntries('HandItems', 'equipment', HAND_SLOTS),
  ...listEntries('ArmorItems', 'equipment', ARMOR_SLOTS),
  ...listEntries('HandDropChances', 'drop_chances', HAND_SLOTS),
  ...listEntries('ArmorDropChances', 'drop_chances', ARMOR_SLOTS),
};

/** Fields that cannot be converted without knowing the intention, with what to do instead. */
const UNSUPPORTED_FIELDS: Record<string, string> = {
  HandItems: 'It was split into `equipment.mainhand` and `equipment.offhand`.',
  ArmorItems:
    'It was split into `equipment.head`, `equipment.chest`, `equipment.legs` and `equipment.feet`.',
  HandDropChances: 'Use `drop_chances.mainhand` and `drop_chances.offhand`.',
  ArmorDropChances:
    'Use `drop_chances.head`, `drop_chances.chest`, `drop_chances.legs` and `drop_chances.feet`.',
  Saddle: 'The saddle is an item in `equipment.saddle` now.',
  CustomDisplayTile: 'It was removed. The block is displayed if `DisplayState` exists.',
  CanDuplicate: 'It was removed. Use `DuplicationCooldown`.',
  TravelPosX: 'It was removed.',
  TravelPosY: 'It was removed.',
  TravelPosZ: 'It was removed.',
  TreasurePosX: 'It was removed.',
  TreasurePosY: 'It was removed.',
  TreasurePosZ: 'It was removed.',
};

/** The part of a path that selects an entity stored in other data. */
const NESTED_ENTITY = /^(?:(?:RootVehicle\.)?Entity\.|Passengers\[[^\]]*\]\.|SpawnData\.entity\.)*/;
const COMPONENT_PATH =
  /(components\.)("(?:minecraft:)?[a-z_]+"|[a-z_]+)(?:\.(levels|modifiers|rgb|song|predicates|show_in_tooltip)(?![a-z_]))?/;

function axes(prefix: string, name: string): Record<string, string> {
  return Object.fromEntries(
    ['X', 'Y', 'Z'].map((axis, index) => [prefix + axis, `${name}[${index}]`]),
  );
}

function listEntries(field: string, name: string, slots: string[]): Record<string, string> {
  return Object.fromEntries(slots.map((slot, index) => [`${field}[${index}]`, `${name}.${slot}`]));
}

/** Converts data paths in commands, text components and loot functions. */
export function convertDataPaths(): Operation {
  const title = 'Convert data paths to renamed fields of entities and items';
  const inCommands = updateCommands({
    title,
    commands: ['data', 'execute', 'function'],
    update: (command, { report }) => convertCommand(command, report),
  });
  const inText = updateGameData({
    title,
    update: (value, _place, report) =>
      visitGameObjects(value, false, (o) => convertText(o, report)),
  });
  const inLootFunctions = updateJson({
    title,
    in: ['loot_table', 'item_modifier'],
    update: (json, { report }) =>
      visitGameObjects(json, false, (object) => {
        if (isSameId(object.function, 'copy_custom_data')) convertCopyFunction(object, report);
      }),
  });
  return {
    title,
    apply(context) {
      for (const operation of [inCommands, inText, inLootFunctions]) operation.apply(context);
    },
  };
}

function convertCommand(command: Command, report: Reporter): void {
  for (const { kind, pathIndex, isMerge, isText, target } of findDataAccesses(command)) {
    if (isMerge) continue;
    const path = command.args[pathIndex]!;
    command.args[pathIndex] = convertPath(path, kind, report);
    const isPhantom = kind === 'entity' && /[[,]type=(?:minecraft:)?phantom[\],]/.test(target);
    if (isPhantom && path === 'Size') command.args[pathIndex] = 'size';
    if (isText && /(?:CustomName|custom_name"?|item_name"?|\btext)$/.test(path)) {
      report.unsupported(
        'Text components are stored as data now, so they can no longer be read with `string`. Copy the value with `set from` instead.',
      );
    }
  }
}

function convertText(text: DataObject, report: Reporter): void {
  if (typeof text.nbt !== 'string') return;
  if (typeof text.entity === 'string') text.nbt = convertPath(text.nbt, 'entity', report);
  else if (text.block ?? text.storage) text.nbt = convertPath(text.nbt, 'block', report);
}

function convertCopyFunction(copy: DataObject, report: Reporter): void {
  const { source, ops } = copy;
  if (!Array.isArray(ops)) return;
  const target = isObject(source) ? (source.target ?? source.type) : source;
  const isEntity = !['block_entity', 'storage', 'minecraft:storage'].includes(String(target));
  for (const operation of ops) {
    if (!isObject(operation) || typeof operation.source !== 'string') continue;
    operation.source = convertPath(operation.source, isEntity ? 'entity' : 'block', report);
  }
}

function convertPath(path: string, kind: Place['kind'], report: Reporter): string {
  const withFields = kind === 'storage' ? path : convertEntityPath(path, kind, report);
  return convertComponentPath(withFields, report);
}

function convertEntityPath(path: string, kind: Place['kind'], report: Reporter): string {
  const [prefix] = NESTED_ENTITY.exec(path)!;
  // Blocks only contain entities in spawners.
  if (kind === 'block' && prefix === '') return path;
  const field = path.slice(prefix.length);
  const fromInventory = convertInventoryPath(field);
  if (fromInventory !== undefined) return prefix + fromInventory;

  const startsWith = (name: string) =>
    field.startsWith(name) && /^(?:$|[.[{])/.test(field.slice(name.length));
  const renamed = Object.keys(RENAMED_FIELDS).find(startsWith);
  if (renamed) return prefix + RENAMED_FIELDS[renamed] + field.slice(renamed.length);
  const unsupported = Object.keys(UNSUPPORTED_FIELDS).find(startsWith);
  if (unsupported) {
    report.unsupported(
      `The data path \`${field}\` no longer exists. ${UNSUPPORTED_FIELDS[unsupported]}`,
    );
  }
  return path;
}

/** `Inventory[{Slot:103b,id:"a"}].count` becomes `equipment.head{id:"a"}.count`. */
function convertInventoryPath(path: string): string | undefined {
  const start = 'Inventory[';
  if (!path.startsWith(start)) return undefined;
  const filter = leadingCompound(path.slice(start.length));
  const item = parseData(filter);
  const slot = isObject(item) ? equipmentSlotOf(item) : undefined;
  if (slot === undefined) return undefined;
  const remainingFilter = mapDataText(filter, (value) => withoutSlot(value));
  const rest = path.slice(start.length + filter.length + 1);
  return `equipment.${slot}${remainingFilter === '{}' ? '' : remainingFilter}${rest}`;
}

function withoutSlot(item: DataValue): DataValue {
  if (isObject(item)) delete item.Slot;
  return item;
}

function convertComponentPath(path: string, report: Reporter): string {
  const match = COMPONENT_PATH.exec(path);
  if (!match) return path;
  const [text, start, quotedId, property] = match;
  const id = quotedId!.replace(/^"|"$/g, '').replace(/^minecraft:/, '');
  if (property === 'show_in_tooltip' || /^hide_(?:additional_)?tooltip$/.test(id)) {
    report.unsupported(
      `The path \`${text}\` no longer exists. Tooltips are hidden with the component \`tooltip_display\` now.`,
    );
    return path;
  }
  if (property === 'predicates') {
    report.unsupported(
      `The path \`${text}\` no longer exists. The predicates are stored directly in \`${id}\`, without a list if there is only one.`,
    );
    return path;
  }
  return property ? path.replace(text, `${start}${quotedId}`) : path;
}
