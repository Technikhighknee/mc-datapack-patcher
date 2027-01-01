import { type DataObject, type DataValue, isObject, Literal, type Usage } from '#patch-api';

/** Converts the data that the game does not know to the content of `custom_data`. */
export function convertCustomData(data: DataObject, usage: Usage): DataValue {
  return usage.isPattern ? withStoredArrays(data, usage) : data;
}

/**
 * The game now stores lists of bytes, integers and longs in custom data as arrays. A list in a
 * filter never matches an array.
 */
function withStoredArrays(value: DataValue, usage: Usage): DataValue {
  if (isObject(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, child]) => [key, withStoredArrays(child!, usage)]),
    );
  }
  if (!Array.isArray(value)) return value;
  const array = toArray(value);
  if (!array) return value.map((item) => withStoredArrays(item, usage));
  usage.report.warning(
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
