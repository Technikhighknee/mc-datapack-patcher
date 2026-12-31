import {
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  renameKey,
  withNamespace,
} from '#patch-api';
import { convertFields, toFloatProvider, toIntProvider, toIntRange } from './number-providers.ts';

/** Converts a condition, or a list of conditions, for a field that accepts one condition. */
export function convertCondition(value: DataValue): DataValue {
  if (Array.isArray(value)) return { type: 'minecraft:all_of', terms: value.map(convertCondition) };
  if (!isObject(value) || typeof value.condition !== 'string') return value;
  if (isSameId(value.condition, 'reference')) return referencedId(value);

  renameKey(value, 'condition', 'type');
  switch (withNamespace(String(value.type))) {
    case 'minecraft:all_of':
    case 'minecraft:any_of':
      if (Array.isArray(value.terms)) value.terms = value.terms.map(convertCondition);
      break;
    case 'minecraft:inverted':
      convertFields(value, ['term'], convertCondition);
      break;
    case 'minecraft:random_chance':
      convertFields(value, ['chance'], toFloatProvider);
      break;
    case 'minecraft:time_check':
      convertFields(value, ['value'], toIntRange);
      break;
    case 'minecraft:entity_scores':
      if (isObject(value.scores)) {
        convertFields(value.scores, Object.keys(value.scores), toIntRange);
      }
      break;
    case 'minecraft:value_check':
      value.type = 'minecraft:int_value_check';
      renameKey(value, 'range', 'test');
      convertFields(value, ['value'], toIntProvider);
      convertFields(value, ['test'], toIntRange);
      break;
    case 'minecraft:block_state_property':
      value.type = 'minecraft:match_block';
      renameKey(value, 'block', 'blocks');
      renameKey(value, 'properties', 'state');
      break;
  }
  return value;
}

/** Files cannot consist of a reference, so the reference is wrapped. */
export function convertConditionFile(file: DataValue): DataValue {
  const condition = convertCondition(file);
  return typeof condition === 'string'
    ? { type: 'minecraft:all_of', terms: [condition] }
    : condition;
}

/** Replaces the list `conditions` with the single `condition`. */
export function convertConditionList(owner: DataObject): void {
  if (!Array.isArray(owner.conditions)) return;
  const [first, ...others] = owner.conditions;
  const condition = first !== undefined && others.length === 0 ? first : owner.conditions;
  renameKey(owner, 'conditions', 'condition');
  if (first === undefined) delete owner.condition;
  else owner.condition = convertCondition(condition);
}

export function referencedId(reference: DataObject): DataValue {
  return typeof reference.name === 'string' ? withNamespace(reference.name) : reference;
}
