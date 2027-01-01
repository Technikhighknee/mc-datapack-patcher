import {
  type Change,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  reference,
  renameKey,
  type,
  withNamespace,
  withoutDefaultNamespace,
} from '#patch-api';
import { toFloatProvider, toIntProvider, toIntRange } from './number-providers.ts';

const HAS_MAP_ID = { predicates: { 'minecraft:map_id': {} } };

export const lootChanges: Change[] = [
  {
    title: 'Number providers were split into integer and float providers',
    at: [type('IntNumberProviderRef'), type('IntNumberProvider')],
    replace: toIntProvider,
  },
  {
    title: 'Number providers for decimal numbers have types of their own',
    at: [type('FloatNumberProviderRef'), type('FloatNumberProvider')],
    replace: toFloatProvider,
  },
  {
    title: 'Ranges of numbers contain integer providers',
    at: type('IntRange'),
    replace: toIntRange,
  },
  {
    title: 'The limit of `limit_count` is always written as a range',
    at: type('LimitCount'),
    update: (limitCount) => {
      const { limit } = limitCount;
      if (limit === undefined) return;
      const isRange = isObject(limit) && limit.type === undefined;
      if (!isRange) limitCount.limit = { min: limit, max: structuredClone(limit) };
    },
  },
  {
    title: 'Numbers and colors of `set_custom_model_data` are number providers',
    at: type('SetCustomModelData'),
    update: ({ floats, colors }) => {
      convertListOperation(floats, toFloatProvider);
      convertListOperation(colors, toColorProvider);
    },
  },

  {
    title: 'Predicates have a `type` instead of a `condition`, and references are only identifiers',
    at: type('LootCondition'),
    replace: convertCondition,
  },
  {
    title: 'Predicates are a single condition instead of a list',
    at: type('Predicate'),
    replace: (predicate, { isFile, parents }) => {
      if (Array.isArray(predicate)) return toSingleCondition(predicate);
      // Files cannot only consist of a reference.
      const isWholeFile = isFile && parents.length === 0;
      return isWholeFile && typeof predicate === 'string' ? allOf([predicate]) : predicate;
    },
  },
  {
    title: 'Loot tables and item modifiers have a single `condition`',
    at: [type('Conditions'), type('LootPool'), type('LootPoolEntryBase')],
    update: (owner) => {
      const { conditions } = owner;
      if (!Array.isArray(conditions)) return;
      renameKey(owner, 'conditions', 'condition');
      if (conditions.length === 0) delete owner.condition;
      else owner.condition = toSingleCondition(conditions);
    },
  },
  {
    title: 'The `functions` of loot tables are called `modifier`',
    at: [type('LootTable'), type('LootPool'), type('SingletonPoolEntry')],
    rename: { functions: 'modifier' },
  },
  {
    title: 'Loot table entries mark item tags with `#`',
    at: type('TagPoolEntry'),
    update: (entry) => {
      if (typeof entry.name !== 'string') return;
      renameKey(entry, 'name', 'items');
      entry.items = `#${entry.items}`;
    },
  },
  {
    title: 'Item modifiers have a `type` instead of a `function`, and references are identifiers',
    at: type('LootFunction'),
    replace: convertFunction,
  },
  {
    title: 'Files of item modifiers contain a single item modifier',
    at: type('ItemModifier'),
    replace: (modifier, { isFile, parents }) =>
      isFile && parents.length === 0 && !isObject(modifier)
        ? { type: 'minecraft:sequence', functions: modifier }
        : modifier,
  },
  {
    title: 'Damage predicates mark tags with `#`',
    at: type('DamageTagPredicate'),
    update: (test) => {
      if (typeof test.id === 'string' && !test.id.startsWith('#')) test.id = `#${test.id}`;
    },
  },
  {
    title: 'Villager trades have a single item modifier',
    at: type('VillagerTrade'),
    rename: { given_item_modifiers: 'given_item_modifier' },
  },
  {
    title: 'Two trades of cartographers were renamed',
    at: reference('villager_trade'),
    rename: {
      'cartographer/3/emerald_and_compass_ocean_explorer_map':
        'cartographer/3/emerald_and_compass_ocean_monument_map',
      'cartographer/3/emerald_and_compass_trial_chamber_map':
        'cartographer/3/emerald_and_compass_buried_trial_chambers_map',
    },
  },
];

function allOf(terms: DataValue[]): DataObject {
  return { type: 'minecraft:all_of', terms };
}

/** Lists of conditions used to require all of them. */
export function toSingleCondition(conditions: DataValue[]): DataValue {
  return conditions.length === 1 ? conditions[0]! : allOf(conditions);
}

function convertCondition(condition: DataValue): DataValue {
  if (!isObject(condition) || typeof condition.condition !== 'string') return condition;
  if (isSameId(condition.condition, 'reference')) return referencedId(condition);
  renameKey(condition, 'condition', 'type');
  switch (withoutDefaultNamespace(String(condition.type))) {
    case 'value_check':
      condition.type = 'minecraft:int_value_check';
      renameKey(condition, 'range', 'test');
      if (condition.value !== undefined) condition.value = toIntProvider(condition.value);
      break;
    case 'block_state_property':
      condition.type = 'minecraft:match_block';
      renameKey(condition, 'block', 'blocks');
      renameKey(condition, 'properties', 'state');
      break;
  }
  return condition;
}

function convertFunction(lootFunction: DataValue): DataValue {
  if (!isObject(lootFunction) || typeof lootFunction.function !== 'string') return lootFunction;
  if (isSameId(lootFunction.function, 'reference')) {
    const id = referencedId(lootFunction);
    const { condition } = lootFunction;
    return condition === undefined ? id : { type: 'minecraft:sequence', functions: id, condition };
  }
  // The unused block entity type of `set_loot_table` would collide with the new name.
  delete lootFunction.type;
  renameKey(lootFunction, 'function', 'type');
  switch (withoutDefaultNamespace(String(lootFunction.type))) {
    case 'set_loot_table':
      renameKey(lootFunction, 'name', 'loot_table_id');
      break;
    case 'exploration_map':
      return convertExplorationMap(lootFunction);
  }
  return lootFunction;
}

function referencedId(reference: DataObject): DataValue {
  return typeof reference.name === 'string' ? withNamespace(reference.name) : reference;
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
  settings.destination = `#${withNamespace(destination)}`;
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
