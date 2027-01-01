/**
 * The in-memory representation shared by JSON files, SNBT and command arguments.
 *
 * Values are ordinary JavaScript values so patches can read and modify them naturally. Anything
 * JavaScript cannot represent without losing information is kept verbatim as a {@link Literal}.
 */
export type DataValue = null | boolean | number | string | Literal | DataValue[] | DataObject;

export interface DataObject {
  [key: string]: DataValue | undefined;
}

/**
 * Source text that must be preserved exactly: typed SNBT numbers (`1b`, `2.5f`), typed arrays
 * (`[I;1,2]`), 64-bit integers, and macro placeholders (`$(name)`).
 */
export class Literal {
  readonly text: string;

  constructor(text: string) {
    this.text = text;
  }
}

export function isObject(value: unknown): value is DataObject {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    !(value instanceof Literal)
  );
}

const SNBT_NUMBER = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)[bslfd]?$/i;

/** Whether the game reads a value as true: any number except 0. */
export function isTrue(value: DataValue | undefined): boolean {
  return value === true || (asNumber(value) ?? 0) !== 0;
}

/** Reads a number regardless of whether it is a plain number or a typed literal such as `5.0f`. */
export function asNumber(value: DataValue | undefined): number | undefined {
  if (typeof value === 'number') return value;
  if (!(value instanceof Literal)) return undefined;
  const match = SNBT_NUMBER.exec(value.text);
  return match ? Number(match[1]) : undefined;
}

/** Reads the integers of a list (`[1,2]`) or typed array (`[I;1,2]`). */
export function asIntegerList(value: DataValue | undefined): number[] | undefined {
  if (value instanceof Literal) {
    const match = /^\[[BIL];([^\]]*)\]$/.exec(value.text.replace(/\s/g, ''));
    if (!match) return undefined;
    const items =
      match[1] === '' ? [] : match[1]!.split(',').map((item) => asNumber(new Literal(item)));
    return items.every((item) => Number.isInteger(item)) ? (items as number[]) : undefined;
  }
  if (!Array.isArray(value)) return undefined;
  const items = value.map(asNumber);
  return items.every((item) => Number.isInteger(item)) ? (items as number[]) : undefined;
}

/** Assigns a property without triggering setters such as `__proto__`. */
export function setProperty(target: DataObject, key: string, value: DataValue): void {
  if (key !== '__proto__') {
    target[key] = value;
    return;
  }
  Object.defineProperty(target, key, {
    value,
    writable: true,
    enumerable: true,
    configurable: true,
  });
}

/** Copies a value so that it can be modified independently. Literals are immutable and shared. */
export function cloneData(value: DataValue): DataValue {
  if (Array.isArray(value)) return value.map(cloneData);
  if (!isObject(value)) return value;
  const copy: DataObject = {};
  for (const key of Object.keys(value)) setProperty(copy, key, cloneData(value[key]!));
  return copy;
}

/**
 * Renames a property in place while keeping its position. Returns false if it does not exist.
 *
 * It replaces a property that already has the new name. The source version ignores such a property:
 * it is a mistake, or the datapack was written for both versions.
 */
export function renameKey(target: DataObject, from: string, to: string): boolean {
  if (!Object.hasOwn(target, from)) return false;
  if (from === to) return true;
  replaceProperties(
    target,
    Object.entries(target)
      .filter(([key]) => key !== to)
      .map(([key, value]) => [key === from ? to : key, value]),
  );
  return true;
}

/** Replaces all properties of an object, preserving the object's identity. */
export function replaceProperties(
  target: DataObject,
  entries: Iterable<readonly [string, DataValue | undefined]>,
): void {
  const next = [...entries];
  for (const key of Object.keys(target)) delete target[key];
  for (const [key, value] of next) if (value !== undefined) setProperty(target, key, value);
}

/**
 * Visits every object in a value, innermost first. When the visitor returns a value, it replaces
 * the visited object.
 */
export function visitObjects(
  value: DataValue,
  // biome-ignore lint/suspicious/noConfusingVoidType: visitors that only mutate return nothing
  visit: (object: DataObject) => DataValue | void,
): DataValue {
  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      value[index] = visitObjects(item, visit);
    });
    return value;
  }
  if (!isObject(value)) return value;
  for (const [key, child] of Object.entries(value)) {
    if (child !== undefined) setProperty(value, key, visitObjects(child, visit));
  }
  return visit(value) ?? value;
}

/** Sorts properties like the game does, for text that is compared. Unknown ones are last. */
export function orderProperties(object: DataObject, order: readonly string[]): DataObject {
  const position = (key: string) => (order.includes(key) ? order.indexOf(key) : order.length);
  return Object.fromEntries(
    Object.entries(object).sort(([left], [right]) => position(left) - position(right)),
  );
}
