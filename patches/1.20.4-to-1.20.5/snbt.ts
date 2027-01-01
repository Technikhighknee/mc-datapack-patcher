import {
  asIntegerList,
  asNumber,
  type DataValue,
  isObject,
  isTrue,
  Literal,
  mapEmbeddedData,
} from '#patch-api';

/** Parses a compound or list written as SNBT or JSON. Returns undefined for anything else. */
export function parseData(text: string): DataValue | undefined {
  if (!/^\s*[{[]/.test(text)) return undefined;
  let parsed: DataValue | undefined;
  mapEmbeddedData(text.trim(), (value) => {
    parsed = value;
    return value;
  });
  return parsed;
}

export function stringifySnbt(value: DataValue): string {
  // The placeholder is not valid JSON, so the result is written as SNBT.
  return mapEmbeddedData('{placeholder:0b}', () => value);
}

/** Text that depends on a macro argument, such as `$(name)`. */
export function isMacro(value: DataValue | undefined): value is Literal {
  return value instanceof Literal && value.text.includes('$(');
}

/** Removes the type of a number: `5s` becomes `5`. Macros and other values are kept. */
export function toPlainNumber(value: DataValue): DataValue {
  if (isMacro(value)) return new Literal(value.text.replace(/\)[bslfd]$/i, ')'));
  return asNumber(value) ?? value;
}

export function toInteger(value: DataValue): DataValue {
  const number = toPlainNumber(value);
  return typeof number === 'number' ? Math.trunc(number) : number;
}

export function toBoolean(value: DataValue): DataValue {
  return typeof value === 'boolean' || asNumber(value) !== undefined ? isTrue(value) : value;
}

/** Properties of components that only accept `true` or `false` in JSON. */
const BOOLEANS = new Set(['ambient', 'show_particles', 'show_icon', 'has_trail', 'has_twinkle']);
/** Components with data of the author, where any name can occur. */
const CUSTOM_DATA = /^minecraft:(?:custom|entity|block_entity|bucket_entity)_data$/;

/** Converts SNBT values to JSON, which has no typed numbers and arrays. */
export function toJson(value: DataValue, isCustom = false): DataValue {
  if (Array.isArray(value)) return value.map((item) => toJson(item, isCustom));
  if (isObject(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, child]) => {
        if (child === undefined) return [key, undefined];
        if (!isCustom && BOOLEANS.has(key)) return [key, toBoolean(child)];
        return [key, toJson(child, isCustom || CUSTOM_DATA.test(key))];
      }),
    );
  }
  if (!(value instanceof Literal) || isMacro(value)) return value;
  return asNumber(value) ?? asIntegerList(value) ?? value;
}

/**
 * Whether data changes its meaning when the types of its numbers are lost. The game reads single
 * numbers of any type, but lists and arrays only with the type it expects.
 */
export function dependsOnNumberTypes(value: DataValue | undefined): boolean {
  if (value instanceof Literal) return value.text.startsWith('[');
  if (Array.isArray(value)) {
    return value.some((item) => item instanceof Literal || dependsOnNumberTypes(item));
  }
  return isObject(value) && Object.values(value).some(dependsOnNumberTypes);
}

/** Reads the number of a bit field, or 0 if there is none. */
export function toFlags(value: DataValue | undefined): number {
  return Math.trunc(asNumber(value) ?? 0);
}
