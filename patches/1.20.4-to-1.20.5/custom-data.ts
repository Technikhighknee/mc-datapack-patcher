import { type DataObject, type DataValue, isObject, Literal } from '#patch-api';
import type { Conversion } from './conversion.ts';
import { convertGameData } from './game-data.ts';

/** Converts the data that the game does not know to the content of `custom_data`. */
export function convertCustomData(data: DataObject, conversion: Conversion): DataValue {
  const converted = convertGameData(data, { ...conversion, isCustom: true });
  return conversion.isFilter ? withStoredArrays(converted, conversion) : converted;
}

/**
 * The game now stores lists of bytes, integers and longs in custom data as arrays. A list in a
 * filter never matches an array.
 */
function withStoredArrays(value: DataValue, conversion: Conversion): DataValue {
  if (isObject(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, child]) => [key, withStoredArrays(child!, conversion)]),
    );
  }
  if (!Array.isArray(value)) return value;
  const array = toArray(value);
  if (!array) return value.map((item) => withStoredArrays(item, conversion));
  conversion.report.warning(
    'The game now stores lists of whole numbers in custom data as arrays. This check used to accept additional numbers and now requires exactly these.',
  );
  return array;
}

const ARRAY_TYPES: [prefix: string, element: RegExp][] = [
  ['B', /^[+-]?\d+b$/i],
  ['I', /^[+-]?\d+$/],
  ['L', /^[+-]?\d+l$/i],
];

function toArray(list: DataValue[]): Literal | undefined {
  if (list.length === 0) return undefined;
  const texts = list.map((item) => {
    if (item instanceof Literal) return item.text;
    return typeof item === 'number' ? String(item) : '';
  });
  const type = ARRAY_TYPES.find(([_prefix, element]) => texts.every((text) => element.test(text)));
  return type && new Literal(`[${type[0]};${texts.join(',')}]`);
}
