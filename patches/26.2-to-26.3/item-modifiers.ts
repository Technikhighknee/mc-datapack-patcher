import {
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  renameKey,
  withNamespace,
} from '#patch-api';
import { convertConditionList, referencedId } from './loot-conditions.ts';
import { convertFields, toFloatProvider, toIntProvider, toIntRange } from './number-providers.ts';
import { renameStructureTag } from './tags.ts';

const HAS_MAP_ID = { predicates: { 'minecraft:map_id': {} } };

/** Converts an item modifier, or a list of them, for a field inside another resource. */
export function convertModifier(value: DataValue): DataValue {
  if (Array.isArray(value)) return value.map(convertModifier);
  if (!isObject(value) || typeof value.function !== 'string') return value;
  convertConditionList(value);
  if (isSameId(value.function, 'reference')) {
    const id = referencedId(value);
    if (value.condition === undefined) return id;
    return { type: 'minecraft:sequence', functions: id, condition: value.condition };
  }

  // The unused block entity type of `set_loot_table` would collide with the new name.
  delete value.type;
  renameKey(value, 'function', 'type');
  switch (withNamespace(String(value.type))) {
    case 'minecraft:sequence':
      convertFields(value, ['functions'], convertModifier);
      break;
    case 'minecraft:filtered':
      convertFields(value, ['on_pass', 'on_fail'], convertModifier);
      break;
    case 'minecraft:modify_contents':
      convertFields(value, ['modifier'], convertModifier);
      break;
    case 'minecraft:set_contents':
      if (Array.isArray(value.entries)) value.entries.forEach(convertLootEntry);
      break;
    case 'minecraft:set_count':
      convertFields(value, ['count'], toIntProvider);
      break;
    case 'minecraft:limit_count':
      convertFields(value, ['limit'], toExplicitRange);
      break;
    case 'minecraft:enchant_with_levels':
      convertFields(value, ['levels'], toIntProvider);
      break;
    case 'minecraft:set_enchantments':
      if (isObject(value.enchantments)) {
        convertFields(value.enchantments, Object.keys(value.enchantments), toIntProvider);
      }
      break;
    case 'minecraft:set_ominous_bottle_amplifier':
      convertFields(value, ['amplifier'], toIntProvider);
      break;
    case 'minecraft:set_random_dyes':
      convertFields(value, ['number_of_dyes'], toIntProvider);
      break;
    case 'minecraft:set_stew_effect':
      convertEach(value.effects, 'duration', toIntProvider);
      break;
    case 'minecraft:set_attributes':
      convertEach(value.modifiers, 'amount', toFloatProvider);
      break;
    case 'minecraft:enchanted_count_increase':
      convertFields(value, ['count'], toFloatProvider);
      break;
    case 'minecraft:set_damage':
      convertFields(value, ['damage'], toFloatProvider);
      break;
    case 'minecraft:set_custom_model_data':
      convertListOperation(value.floats, toFloatProvider);
      convertListOperation(value.colors, toColorProvider);
      break;
    case 'minecraft:set_loot_table':
      renameKey(value, 'name', 'loot_table_id');
      break;
    case 'minecraft:exploration_map':
      return convertExplorationMap(value);
  }
  return value;
}

/** Files cannot consist of a list or a reference, so these are wrapped. */
export function convertModifierFile(file: DataValue): DataValue {
  const modifier = convertModifier(file);
  return isObject(modifier) ? modifier : { type: 'minecraft:sequence', functions: modifier };
}

export function convertLootTable(table: DataValue): void {
  if (!isObject(table)) return;
  convertModifierList(table);
  if (!Array.isArray(table.pools)) return;
  for (const pool of table.pools) {
    if (!isObject(pool)) continue;
    convertFields(pool, ['rolls'], toIntProvider);
    convertFields(pool, ['bonus_rolls'], toFloatProvider);
    convertConditionList(pool);
    convertModifierList(pool);
    if (Array.isArray(pool.entries)) pool.entries.forEach(convertLootEntry);
  }
}

function convertLootEntry(entry: DataValue): void {
  if (!isObject(entry)) return;
  convertConditionList(entry);
  convertModifierList(entry);
  if (Array.isArray(entry.children)) entry.children.forEach(convertLootEntry);
  if (isSameId(entry.type, 'loot_table') && isObject(entry.value)) convertLootTable(entry.value);
  if (isSameId(entry.type, 'tag') && typeof entry.name === 'string') {
    const tag = `#${entry.name}`;
    renameKey(entry, 'name', 'items');
    entry.items = tag;
  }
}

function convertModifierList(owner: DataObject): void {
  if (owner.functions === undefined) return;
  renameKey(owner, 'functions', 'modifier');
  convertFields(owner, ['modifier'], convertModifier);
}

function convertEach(
  list: DataValue | undefined,
  field: string,
  convert: (value: DataValue) => DataValue,
): void {
  if (!Array.isArray(list)) return;
  for (const item of list) if (isObject(item)) convertFields(item, [field], convert);
}

/** Converts the `values` of a list operation such as `{values: [...], mode: "append"}`. */
function convertListOperation(
  operation: DataValue | undefined,
  convert: (value: DataValue) => DataValue,
): void {
  if (isObject(operation) && Array.isArray(operation.values)) {
    operation.values = operation.values.map(convert);
  }
}

function toExplicitRange(limit: DataValue): DataValue {
  const range = toIntRange(limit);
  return isObject(limit) && limit.type === undefined ? range : { min: range, max: range };
}

/** Colors may be written as `[red, green, blue]`, which is not a number provider. */
function toColorProvider(color: DataValue): DataValue {
  return Array.isArray(color) ? color : toIntProvider(color);
}

/**
 * The function used to turn an empty map into a filled map and to leave it unchanged when no
 * structure was found. Now it only adds data to whatever item it receives.
 */
function convertExplorationMap(explorationMap: DataObject): DataValue {
  const { condition, map_color: _, ...settings } = explorationMap;
  const destination = String(settings.destination ?? 'minecraft:on_treasure_maps');
  settings.destination = `#${renameStructureTag(destination)}`;
  return {
    type: 'minecraft:filtered',
    item_filter: { items: 'minecraft:map' },
    on_pass: [
      { type: 'minecraft:set_item', item: 'minecraft:filled_map' },
      settings,
      {
        type: 'minecraft:filtered',
        item_filter: structuredClone(HAS_MAP_ID),
        on_fail: { type: 'minecraft:set_item', item: 'minecraft:map' },
      },
    ],
    condition,
  };
}
