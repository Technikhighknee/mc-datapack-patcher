import { type DataObject, type DataValue, isObject, orderProperties, type Usage } from '#patch-api';
import { normalizeText } from './components.ts';

/** The order in which the game writes the properties of a text component. */
const ORDER =
  'text translate fallback with keybind score selector nbt interpret separator block entity storage extra hoverEvent insertion font obfuscated clickEvent italic underlined strikethrough color bold'.split(
    ' ',
  );

/** The order that it used before. */
const OLD_ORDER =
  'bold italic underlined strikethrough obfuscated color insertion clickEvent hoverEvent font extra text translate fallback with score selector keybind nbt interpret separator block entity storage'.split(
    ' ',
  );
/** The lines of signs are sorted. */
const SIGN_ORDER = [...ORDER].sort();

/** Corrects JSON in strings and arguments. Text that is no JSON, such as macros, stays the same. */
export function normalizeJson(json: string): string {
  const component = parseJson(json);
  if (component === undefined) return json;
  const normalized = JSON.stringify(normalizeText(component));
  return normalized === JSON.stringify(component) ? json : normalized;
}

/** Corrects text in data. Names that clear the old one are handled by {@link convertName}. */
export function normalizeTextInData(text: string, { parents }: Usage): string {
  const owner = parents.at(-1)?.value;
  const mayBeName = owner === undefined || owner.CustomName === text;
  return mayBeName && clearsName(text) ? text : normalizeJson(text);
}

function clearsName(name: DataValue | undefined): boolean {
  return typeof name === 'string' && /^\s*(?:null|\[\s*\])?\s*$/.test(name);
}

/** A new entity or block without a name does not need an empty one. */
export function removeEmptyName(object: DataObject, { isPattern, isPartial }: Usage): void {
  if (!isPattern && !isPartial && clearsName(object.CustomName)) delete object.CustomName;
}

/** Converts the value of `CustomName`. */
export function convertName(name: DataValue, usage: Usage): DataValue {
  if (usage.isPattern) return convertComparedText(name, ORDER, usage);
  if (!clearsName(name)) return name;
  usage.report.warning(
    'An empty text no longer removes a custom name. The entity now gets an empty name instead.',
  );
  return '""';
}

/**
 * The game compares the names of entities and the lines of signs as text, and now writes
 * `{"text":"Bob"}` as `"Bob"`.
 */
function convertComparedText(text: DataValue, order: string[], { report }: Usage): DataValue {
  const component = typeof text === 'string' ? parseJson(text) : undefined;
  if (component === undefined) return text;
  const stored = storedText(component, order);
  if (stored !== undefined) {
    if (!wasStored(component)) {
      report.warning(
        'This comparison never matched, because the game stored the text in another form. It matches now.',
      );
    }
    return JSON.stringify(stored);
  }
  report.unsupported(
    'The game now stores text components in a different form, so this comparison fails. Look up the new form with `/data get`, or use a tag or the selector argument `name` instead.',
  );
  return text;
}

export function convertComparedSign(side: DataObject, usage: Usage): void {
  if (!usage.isPattern || !Array.isArray(side.messages)) return;
  side.messages = side.messages.map((text) => convertComparedText(text, SIGN_ORDER, usage));
}

/** Whether the game could write a text component like this, judging by its outermost object. */
function wasStored(component: DataValue): boolean {
  if (!isObject(component)) return false;
  const ordered = orderProperties(component, OLD_ORDER);
  return Object.keys(ordered).join() === Object.keys(component).join();
}

/** Returns undefined for components whose stored form is not obvious. */
function storedText(component: DataValue, order: string[]): DataValue | undefined {
  if (typeof component === 'string') return component;
  if (Array.isArray(component)) {
    const [first, ...siblings] = component;
    const parent = first === undefined ? undefined : storedText(first, order);
    if (parent === undefined || siblings.length === 0) return parent;
    const object: DataObject = isObject(parent) ? parent : { text: parent };
    const own = Array.isArray(object.extra) ? object.extra : [];
    return storedText({ ...object, extra: [...own, ...siblings] }, order);
  }
  if (!isObject(component)) return undefined;
  const stored: DataObject = {};
  for (const [key, value] of Object.entries(component)) {
    if (!ORDER.includes(key) || value === undefined) return undefined;
    const converted = storedProperty(key, value, order);
    if (converted === undefined) return undefined;
    stored[key] = converted;
  }
  // The default is not stored.
  if (stored.interpret === false) delete stored.interpret;
  const isPlain = Object.keys(stored).length === 1 && typeof stored.text === 'string';
  return isPlain ? stored.text : orderProperties(stored, order);
}

function storedProperty(key: string, value: DataValue, order: string[]): DataValue | undefined {
  if (key === 'extra' || key === 'with') {
    if (!Array.isArray(value)) return undefined;
    const children = value.map((child) => storedText(child, order));
    return children.includes(undefined) ? undefined : (children as DataValue[]);
  }
  if (key === 'separator') return storedText(value, order);
  if (key === 'color') return String(value).replace(/^#.*/, (color) => color.toUpperCase());
  if (!isObject(value)) return value;
  if (key === 'clickEvent') return orderProperties(value, ['action', 'value']);
  if (key === 'score') return orderProperties(value, ['name', 'objective']);
  const text = value.action === 'show_text' ? (value.contents ?? value.value) : undefined;
  const contents = text === undefined ? undefined : storedText(text, order);
  return contents === undefined
    ? undefined
    : orderProperties({ contents, action: 'show_text' }, order);
}

function parseJson(text: string): DataValue | undefined {
  try {
    return JSON.parse(text) as DataValue;
  } catch {
    return undefined;
  }
}
