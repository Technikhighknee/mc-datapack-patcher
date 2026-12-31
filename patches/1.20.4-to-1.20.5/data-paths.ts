import { type DataValue, isObject, type Reporter } from '#patch-api';
import { type Conversion, convertCompletely, SILENT_REPORTER } from './conversion.ts';
import { convertEntity, convertGameData, convertItemStack } from './game-data.ts';
import {
  ITEM_FIELDS,
  POSITION_FIELDS,
  REMOVED_POTION_MESSAGE,
  RENAMED_FIELDS,
} from './game-fields.ts';
import { fullId } from './identifiers.ts';
import { convertItemTag, HIDE_FLAGS, ITEM_SPECIFIC_KEYS } from './item-tag.ts';
import { type PathNode, parsePath, renderPath } from './path-syntax.ts';
import { parseData, stringifySnbt } from './snbt.ts';

export type PathKind = 'entity' | 'block' | 'storage';

export interface ConvertedPath {
  path: string;
  /** The steps after `tag` in the original path, if the path leads into item data. */
  tagPath?: PathNode[];
  /** The path of the item that contains `tag`. */
  itemPath?: string;
  /** Whether the data at this path now has another structure. */
  hasNewStructure: boolean;
  isUnsupported: boolean;
  /** The original name of the entity or block entity field. */
  field?: string;
}

/** Item properties that moved without a change of their value. */
const MOVED_PATHS: Record<string, string[]> = {
  BlockStateTag: ['block_state'],
  CustomModelData: ['custom_model_data'],
  CustomPotionColor: ['potion_contents', 'custom_color'],
  Damage: ['damage'],
  DebugProperty: ['debug_stick_state'],
  EntityTag: ['entity_data'],
  Potion: ['potion_contents', 'potion'],
  RepairCost: ['repair_cost'],
  Trim: ['trim'],
  custom_potion_effects: ['potion_contents', 'custom_effects'],
};

const MOVED_DISPLAY_PATHS: Record<string, string[]> = {
  Lore: ['lore'],
  MapColor: ['map_color'],
  Name: ['custom_name'],
  color: ['dyed_color', 'rgb'],
};

/** Item properties whose value also has a new structure. */
const RESTRUCTURED_PATHS: Record<string, string[]> = {
  AttributeModifiers: ['attribute_modifiers', 'modifiers'],
  CanDestroy: ['can_break', 'predicates'],
  CanPlaceOn: ['can_place_on', 'predicates'],
  ChargedProjectiles: ['charged_projectiles'],
  Decorations: ['map_decorations'],
  Enchantments: ['enchantments', 'levels'],
  Explosion: ['firework_explosion'],
  Fireworks: ['fireworks'],
  SkullOwner: ['profile'],
  StoredEnchantments: ['stored_enchantments', 'levels'],
  Unbreakable: ['unbreakable'],
};

const RENAMED_CHILDREN: Record<string, Record<string, string>> = {
  AttributeModifiers: {
    Amount: 'amount',
    AttributeName: 'type',
    Name: 'name',
    Slot: 'slot',
    UUID: 'uuid',
  },
  Explosion: {
    Colors: 'colors',
    FadeColors: 'fade_colors',
    Flicker: 'has_twinkle',
    Trail: 'has_trail',
  },
  Fireworks: { Flight: 'flight_duration' },
  SkullOwner: { Id: 'id', Name: 'name' },
};

const BLOCK_ENTITY_PATHS: Record<string, string[]> = {
  Lock: ['lock'],
  LootTable: ['container_loot', 'loot_table'],
  LootTableSeed: ['container_loot', 'seed'],
  note_block_sound: ['note_block_sound'],
  sherds: ['pot_decorations'],
};

const KNOWN_TAG_KEYS = new Set([
  ...Object.keys(MOVED_PATHS),
  ...Object.keys(RESTRUCTURED_PATHS),
  'BlockEntityTag',
  'HideFlags',
  'display',
]);

/** Converts a path to data of an entity, a block entity or a command storage. */
export function convertPath(path: string, kind: PathKind, report: Reporter): ConvertedPath {
  const unchanged = { path, hasNewStructure: false, isUnsupported: false };
  const nodes = parsePath(path);
  if (!nodes) return unchanged;

  const tagIndex = nodes.findIndex((_node, index) => isItemTag(nodes, index, kind));
  if (tagIndex >= 0) {
    const item = convertFieldNodes(nodes.slice(0, tagIndex), kind, report);
    const tagPath = nodes.slice(tagIndex + 1);
    const converted = convertTagPath(tagPath, report);
    const common = { tagPath, itemPath: renderPath(item) };
    if (!converted) return { ...unchanged, ...common, isUnsupported: true };
    const nested = convertNestedItem(converted.nodes, kind, report);
    return {
      ...common,
      path: renderPath([...item, ...nested]),
      hasNewStructure: converted.hasNewStructure,
      isUnsupported: false,
    };
  }
  if (kind === 'storage') reportPossibleItem(nodes, report);
  const last = keyAt(nodes, nodes.length - 1);
  return {
    ...unchanged,
    path: renderChanged(path, nodes, convertFieldNodes(nodes, kind, report)),
    hasNewStructure: !isCustomPath(nodes, kind) && RESTRUCTURED_FIELDS.has(last ?? ''),
    field: parentKey(nodes, nodes.length),
  };
}

/** Fields of entities and block entities whose value has a new structure. */
const RESTRUCTURED_FIELDS = new Set([...Object.keys(POSITION_FIELDS), 'Patterns', 'SkullOwner']);

/** Storages and the field `data` of markers contain whatever the datapack stores. */
function isCustomPath(nodes: PathNode[], kind: PathKind): boolean {
  return kind === 'storage' || keyAt(nodes, 0) === 'data';
}

/** Keeps the original spelling of paths that do not need to change. */
function renderChanged(path: string, before: PathNode[], after: PathNode[]): string {
  return renderPath(before) === renderPath(after) ? path : renderPath(after);
}

function keyAt(nodes: PathNode[], index: number): string | undefined {
  const node = nodes[index];
  return node && 'key' in node ? node.key : undefined;
}

/** The last key before a step, skipping indexes and filters. */
function parentKey(nodes: PathNode[], index: number): string | undefined {
  return nodes
    .slice(0, index)
    .map((node) => ('key' in node ? node.key : undefined))
    .findLast((key) => key !== undefined);
}

function isItemTag(nodes: PathNode[], index: number, kind: PathKind): boolean {
  if (keyAt(nodes, index) !== 'tag') return false;
  const parent = parentKey(nodes, index);
  if (parent === undefined) return false;
  if (kind !== 'storage' || ITEM_FIELDS.has(parent)) return true;
  return KNOWN_TAG_KEYS.has(keyAt(nodes, index + 1) ?? '');
}

/** A storage has no fixed structure, so only the author knows whether it contains an item. */
function reportPossibleItem(nodes: PathNode[], report: Reporter): void {
  const index = nodes.findIndex((node) => 'key' in node && ['tag', 'Count'].includes(node.key));
  if (index < 0 || (keyAt(nodes, index) === 'Count' && isItemCount(nodes, index, 'storage')))
    return;
  report.warning(
    keyAt(nodes, index) === 'tag'
      ? 'If this storage contains an item, replace `tag` with `components` and custom data with `components."minecraft:custom_data"`.'
      : 'If this storage contains an item, replace `Count` with `count`.',
  );
}

function isItemCount(nodes: PathNode[], index: number, kind: PathKind): boolean {
  if (keyAt(nodes, index) !== 'Count') return false;
  const parent = parentKey(nodes, index);
  return parent !== undefined && (kind !== 'storage' || ITEM_FIELDS.has(parent));
}

/** Converts renamed fields and the filters in a path outside of item data. */
function convertFieldNodes(nodes: PathNode[], kind: PathKind, report: Reporter): PathNode[] {
  const isCustom = isCustomPath(nodes, kind);
  const conversion: Conversion = { report, isFilter: true, isCustom };
  let positionField = false;
  return nodes.flatMap((node, index): PathNode[] => {
    const parent = parentKey(nodes, index);
    if ('index' in node) return [{ index: convertFilter(node.index, parent, conversion) }];
    if ('filter' in node) return [{ filter: convertFilter(node.filter, parent, conversion) }];
    if (isItemCount(nodes, index, kind)) return [{ key: 'count' }];
    if (isCustom) return [node];
    const axis = ['X', 'Y', 'Z'].indexOf(node.key);
    if (positionField && axis >= 0) return [{ index: String(axis) }];
    positionField = Object.hasOwn(POSITION_FIELDS, node.key);
    if (kind === 'entity' && index === 0) {
      if (node.key === 'effects') return [{ key: 'potion_contents' }, { key: 'custom_effects' }];
      if (REMOVED_POTION_FIELDS.has(node.key)) report.unsupported(REMOVED_POTION_MESSAGE);
    }
    return [
      { key: convertFieldName(node.key, { parent, isLast: index === nodes.length - 1 }, report) },
    ];
  });
}

const REMOVED_POTION_FIELDS = new Set(['CustomPotionColor', 'Potion', 'custom_potion_effects']);

function convertFieldName(
  key: string,
  { parent, isLast }: { parent: string | undefined; isLast: boolean },
  report: Reporter,
): string {
  if (key === 'Patterns' || key === 'SkullOwner') {
    if (isLast) return key === 'Patterns' ? 'patterns' : 'profile';
    report.unsupported(
      key === 'Patterns'
        ? 'Banners now store `patterns` with a `pattern` such as `minecraft:rhombus` and a `color` such as `light_blue`.'
        : 'Player heads now store `profile` with `name`, `id` and `properties` instead of `SkullOwner`.',
    );
    return key;
  }
  const beeFields: Record<string, string> = {
    EntityData: 'entity_data',
    MinOccupationTicks: 'min_ticks_in_hive',
    TicksInHive: 'ticks_in_hive',
  };
  if (key === 'Bees') return 'bees';
  if (parent === 'Bees') return beeFields[key] ?? key;
  return Object.hasOwn(RENAMED_FIELDS, key) ? RENAMED_FIELDS[key]! : key;
}

function convertFilter(text: string, field: string | undefined, conversion: Conversion): string {
  const data = parseData(text);
  if (!isObject(data)) return text;
  const before = stringifySnbt(data);
  const isItem = field !== undefined && ITEM_FIELDS.has(field);
  const after = convertCompletely(conversion.report, (report) =>
    stringifySnbt(
      isItem
        ? convertItemStack(data, { ...conversion, report })
        : convertGameData(data, { ...conversion, report }),
    ),
  );
  return after === undefined || before === after ? text : after;
}

interface ConvertedTagPath {
  nodes: PathNode[];
  hasNewStructure: boolean;
}

const COMPONENTS: PathNode = { key: 'components' };

function componentPath([component, ...rest]: string[], after: PathNode[]): PathNode[] {
  const keys = [`minecraft:${component}`, ...rest].map((key) => ({ key }));
  return [COMPONENTS, ...keys, ...after];
}

/** Converts the steps after `tag`. Reports and returns undefined if there is no equivalent. */
export function convertTagPath(nodes: PathNode[], report: Reporter): ConvertedTagPath | undefined {
  const unsupported = (message: string) => {
    report.unsupported(message);
    return undefined;
  };
  const [first, ...rest] = nodes;
  if (first === undefined) return { nodes: [COMPONENTS], hasNewStructure: true };
  if ('filter' in first) {
    const tag = parseData(first.filter);
    if (!isObject(tag)) return { nodes: [COMPONENTS, ...nodes], hasNewStructure: true };
    const components = convertItemTag(tag, undefined, { report, isFilter: true });
    const filter: PathNode = { filter: stringifySnbt(components) };
    if (rest.length === 0) return { nodes: [COMPONENTS, filter], hasNewStructure: true };
    const continued = convertTagPath(rest, report);
    return continued && { ...continued, nodes: [COMPONENTS, filter, ...continued.nodes.slice(1)] };
  }
  if (!('key' in first)) return undefined;
  const { key } = first;

  if (Object.hasOwn(MOVED_PATHS, key)) {
    return { nodes: componentPath(MOVED_PATHS[key]!, rest), hasNewStructure: false };
  }
  if (key === 'display') return convertDisplayPath(rest, unsupported);
  if (key === 'BlockEntityTag') return convertBlockEntityPath(rest, unsupported);
  if (key === 'Enchantments' || key === 'StoredEnchantments') {
    return convertEnchantmentPath(key, rest, unsupported);
  }
  if (Object.hasOwn(RESTRUCTURED_PATHS, key)) {
    return convertRestructuredPath(key, rest, unsupported);
  }
  if (key === 'HideFlags') {
    const components = Object.keys(HIDE_FLAGS).join('`, `');
    return unsupported(
      `\`HideFlags\` was replaced by \`show_in_tooltip\` in the components \`${components}\`, and by \`hide_additional_tooltip\`.`,
    );
  }
  if (['Charged', 'LodestonePos', 'LodestoneDimension', 'LodestoneTracked'].includes(key)) {
    const component = key === 'Charged' ? 'charged_projectiles' : 'lodestone_tracker';
    return unsupported(
      `The item property \`${key}\` became part of the component \`minecraft:${component}\`, which has another structure.`,
    );
  }
  if (Object.hasOwn(ITEM_SPECIFIC_KEYS, key)) {
    return unsupported(
      `If \`${key}\` is the item property, use \`components."minecraft:${ITEM_SPECIFIC_KEYS[key]}"\`. If it is custom data, use \`components."minecraft:custom_data".${key}\`.`,
    );
  }
  return { nodes: componentPath(['custom_data'], nodes), hasNewStructure: false };
}

type Unsupported = (message: string) => undefined;

function convertDisplayPath(
  nodes: PathNode[],
  unsupported: Unsupported,
): ConvertedTagPath | undefined {
  const key = keyAt(nodes, 0);
  if (key === undefined) {
    return unsupported(
      '`display` was split into the components `custom_name`, `lore` and `dyed_color`. Access them separately.',
    );
  }
  const moved = Object.hasOwn(MOVED_DISPLAY_PATHS, key) ? MOVED_DISPLAY_PATHS[key] : undefined;
  if (moved) return { nodes: componentPath(moved, nodes.slice(1)), hasNewStructure: false };
  return {
    nodes: componentPath(['custom_data', 'display'], nodes),
    hasNewStructure: false,
  };
}

function convertBlockEntityPath(
  nodes: PathNode[],
  unsupported: Unsupported,
): ConvertedTagPath | undefined {
  const key = keyAt(nodes, 0);
  const moved = key && Object.hasOwn(BLOCK_ENTITY_PATHS, key) ? BLOCK_ENTITY_PATHS[key] : undefined;
  if (moved) return { nodes: componentPath(moved, nodes.slice(1)), hasNewStructure: false };
  if (key === undefined || ['Base', 'Bees', 'Items', 'Patterns', 'SkullOwner'].includes(key)) {
    return unsupported(
      '`BlockEntityTag` was split into components such as `container`, `banner_patterns`, `base_color`, `bees` and `block_entity_data`, which have another structure.',
    );
  }
  return { nodes: componentPath(['block_entity_data'], nodes), hasNewStructure: false };
}

/** Enchantments became a map, so `[{id:"minecraft:mending"}]` is a key now. */
function convertEnchantmentPath(
  key: string,
  nodes: PathNode[],
  unsupported: Unsupported,
): ConvertedTagPath | undefined {
  const levels = RESTRUCTURED_PATHS[key]!;
  const [selection, property, ...rest] = nodes;
  if (selection === undefined) return { nodes: componentPath(levels, []), hasNewStructure: true };
  const entry = 'index' in selection ? parseData(selection.index) : undefined;
  const isLevel = property === undefined || ('key' in property && property.key === 'lvl');
  if (isObject(entry) && typeof entry.id === 'string' && rest.length === 0 && isLevel) {
    const converted = convertItemTag({ [key]: [{ lvl: 1, ...entry }] }, undefined, {
      report: SILENT_REPORTER,
      isFilter: true,
    })[`minecraft:${levels[0]}`];
    const filter = isObject(converted) && isObject(converted.levels) ? converted.levels : {};
    const [id] = Object.keys(filter);
    if (id !== undefined && entry.lvl === undefined) {
      return { nodes: componentPath([...levels, id], []), hasNewStructure: property === undefined };
    }
    if (id !== undefined && property === undefined) {
      const levelFilter = { filter: stringifySnbt(filter) };
      return { nodes: componentPath(levels, [levelFilter]), hasNewStructure: true };
    }
  }
  return unsupported(
    'Enchantments are now a map without an order. Access a level with `components."minecraft:enchantments".levels."minecraft:sharpness"`.',
  );
}

function convertRestructuredPath(
  key: string,
  nodes: PathNode[],
  unsupported: Unsupported,
): ConvertedTagPath | undefined {
  const base = RESTRUCTURED_PATHS[key]!;
  if (nodes.every((node) => 'index' in node && /^-?\d*$/.test(node.index))) {
    return { nodes: componentPath(base, nodes), hasNewStructure: true };
  }
  const last = nodes.at(-1)!;
  const areIndexes = nodes
    .slice(0, -1)
    .every((node) => 'index' in node && !node.index.includes('{'));
  const renamed = 'key' in last && areIndexes ? RENAMED_CHILDREN[key]?.[last.key] : undefined;
  if (renamed !== undefined) {
    const path = [...nodes.slice(0, -1), { key: renamed }];
    return { nodes: componentPath(base, path), hasNewStructure: false };
  }
  return unsupported(
    `The item property \`${key}\` became the component \`minecraft:${base[0]}\`, which has another structure.`,
  );
}

/** Custom data and entity data can contain items again. */
function convertNestedItem(nodes: PathNode[], kind: PathKind, report: Reporter): PathNode[] {
  const nested = nodes.findIndex((_node, index) => index > 0 && isItemTag(nodes, index, kind));
  if (nested < 0) return nodes;
  const converted = convertTagPath(nodes.slice(nested + 1), report);
  return converted ? [...nodes.slice(0, nested), ...converted.nodes] : nodes;
}

export interface ConvertedAssignment {
  path: string;
  operation: string[];
  value: DataValue;
}

/**
 * Converts `data modify ... <path> <operation> value <value>` where the value has another
 * structure than before.
 */
export function convertAssignment(
  converted: ConvertedPath,
  operation: string[],
  value: DataValue,
  conversion: Conversion,
): ConvertedAssignment | undefined {
  const { tagPath, itemPath } = converted;
  if (!tagPath || itemPath === undefined) return undefined;
  if (tagPath.length === 0) {
    if (!isObject(value) || !['set', 'merge'].includes(operation[0]!)) return undefined;
    return {
      path: `${itemPath}.components`,
      operation,
      value: convertItemTag(value, undefined, conversion),
    };
  }
  const [key, ...others] = tagPath;
  if (others.length > 0 || !key || !('key' in key)) return undefined;
  const isAddition = ['append', 'prepend', 'insert'].includes(operation[0]!);
  const components = convertItemTag(
    { [key.key]: isAddition ? [value] : value },
    undefined,
    conversion,
  );
  const [[component, componentValue] = [], ...more] = Object.entries(components);
  if (component === undefined || componentValue === undefined || more.length > 0) return undefined;
  const path = renderPath([...parsePath(`${itemPath}.components`)!, { key: component }]);
  if (!isAddition) return { path, operation, value: componentValue };
  if (!isObject(componentValue)) return undefined;
  if (Array.isArray(componentValue.modifiers)) {
    return {
      path: `${path}.modifiers`,
      operation,
      value: componentValue.modifiers[0]!,
    };
  }
  // A map has no order, so the position of the new entry does not matter.
  return { path, operation: ['merge'], value: componentValue };
}

/** Converts the value that a command assigns to a field, or adds to a list. */
export function convertFieldValue(
  { path, field }: ConvertedPath,
  isAddition: boolean,
  value: DataValue,
  conversion: Conversion,
): DataValue {
  if (field === undefined || conversion.isCustom) return convertGameData(value, conversion);
  const entity = convertEntity({ [field]: isAddition ? [value] : value }, undefined, conversion);
  const nodes = parsePath(path) ?? [];
  const converted = entity[parentKey(nodes, nodes.length) ?? ''] ?? value;
  return isAddition && Array.isArray(converted) ? (converted[0] ?? value) : converted;
}

/** The part of a converted path inside `custom_data`, or undefined if it leads elsewhere. */
export function customDataPath(nodes: PathNode[]): string | undefined {
  const [root, component, ...rest] = nodes;
  const isCustomData =
    root === COMPONENTS &&
    component &&
    'key' in component &&
    component.key === fullId('custom_data');
  return isCustomData && rest.length > 0 ? renderPath(rest) : undefined;
}
