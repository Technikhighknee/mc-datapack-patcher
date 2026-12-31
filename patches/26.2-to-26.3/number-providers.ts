import {
  asNumber,
  type DataObject,
  type DataValue,
  isObject,
  replaceProperties,
  withNamespace,
} from '#patch-api';

/**
 * Number providers were split into integer and float providers. Which kind is needed depends on
 * the field, so the callers choose the function that matches the field.
 */
export function toIntProvider(value: DataValue): DataValue {
  const number = asNumber(value);
  if (number !== undefined) return Math.round(number);
  if (!isObject(value)) return value;
  const provider = copyWithType(value);
  switch (provider.type) {
    case 'minecraft:constant':
      if (provider.value !== undefined) provider.value = toIntProvider(provider.value);
      return provider;
    case 'minecraft:uniform':
      convertFields(provider, ['min', 'max'], toIntProvider);
      return provider;
    case 'minecraft:binomial':
      convertBinomial(provider);
      return provider;
    case 'minecraft:sum':
      if (isIntegerSum(provider)) return convertSum(provider, toIntProvider);
      return fromFloat('minecraft:floor', convertSum(provider, toFloatProvider));
    case 'minecraft:score':
      if (hasNoScale(provider)) return withoutScale(provider);
      return fromFloat('minecraft:round', toFloatProvider(value));
    case 'minecraft:enchantment_level':
    case 'minecraft:environment_attribute':
      return fromFloat('minecraft:round', provider);
    default:
      return provider;
  }
}

export function toFloatProvider(value: DataValue): DataValue {
  if (!isObject(value)) return value;
  const provider = copyWithType(value);
  switch (provider.type) {
    case 'minecraft:uniform':
      convertFields(provider, ['min', 'max'], toFloatProvider);
      return provider;
    case 'minecraft:binomial':
      convertBinomial(provider);
      return { type: 'minecraft:from_int', input: provider };
    case 'minecraft:sum':
      return convertSum(provider, toFloatProvider);
    case 'minecraft:score': {
      const score = { type: 'minecraft:from_int', input: withoutScale(provider) };
      if (hasNoScale(provider)) return score;
      return { type: 'minecraft:mul', inputs: [score, toFloatProvider(provider.scale!)] };
    }
    default:
      return provider;
  }
}

/** Converts `{min, max}` or a single value, as used by limits and score or time checks. */
export function toIntRange(value: DataValue): DataValue {
  const isRange = isObject(value) && value.type === undefined;
  if (!isRange) return toIntProvider(value);
  convertFields(value, ['min', 'max'], toIntProvider);
  return value;
}

export function convertFields(
  object: DataObject,
  fields: string[],
  convert: (value: DataValue) => DataValue,
): void {
  for (const field of fields) {
    const value = object[field];
    if (value !== undefined) object[field] = convert(value);
  }
}

/** The type used to be optional and defaulted to `uniform`. */
function copyWithType(value: DataObject): DataObject {
  const type = typeof value.type === 'string' ? withNamespace(value.type) : 'minecraft:uniform';
  const provider: DataObject = {};
  replaceProperties(provider, [['type', type], ...Object.entries({ ...value, type })]);
  return provider;
}

function convertBinomial(provider: DataObject): void {
  convertFields(provider, ['n'], toIntProvider);
  convertFields(provider, ['p'], toFloatProvider);
}

function convertSum(sum: DataObject, convert: (value: DataValue) => DataValue): DataObject {
  const summands = Array.isArray(sum.summands) ? sum.summands : [];
  return { type: 'minecraft:add', inputs: summands.map(convert) };
}

/** Whether adding integers gives the same result as rounding down the sum of the floats. */
function isIntegerSum(sum: DataObject): boolean {
  return Array.isArray(sum.summands) && sum.summands.every(isAlwaysInteger);
}

function isAlwaysInteger(value: DataValue): boolean {
  const number = asNumber(value);
  if (number !== undefined) return Number.isInteger(number);
  if (!isObject(value) || typeof value.type !== 'string') return false;
  switch (withNamespace(value.type)) {
    case 'minecraft:constant':
      return Number.isInteger(asNumber(value.value));
    case 'minecraft:binomial':
      return true;
    case 'minecraft:score':
      return hasNoScale(value);
    case 'minecraft:sum':
      return isIntegerSum(value);
    default:
      return false;
  }
}

function hasNoScale(score: DataObject): boolean {
  return score.scale === undefined || asNumber(score.scale) === 1;
}

function withoutScale({ scale: _, ...score }: DataObject): DataObject {
  return score;
}

function fromFloat(rounding: string, input: DataValue): DataObject {
  return { type: 'minecraft:from_float', input: { type: rounding, input } };
}
